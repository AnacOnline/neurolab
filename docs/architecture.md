# Architecture

## 1. Repository layout

NeuroLab is a single repository with two concerns:

1. **AI Vision** — the flagship application, built with React + TypeScript + Vite at the repository root (`src/`, `public/`). It is what GitHub Pages serves.
2. **NeuroLab labs** — `computer-vision/`, `machine-learning/`, `deep-learning/`, `reinforcement-learning/` and `experiments/`. Each folder is documented and developed independently; browser labs reuse the same conventions and, where relevant, the shared vision core.

```text
neurolab/
├── src/                      # AI Vision application source
├── public/
│   ├── models/               # locally hosted AI model weights
│   └── vendor/               # pinned WASM/JS runtime assets (MediaPipe, ONNX Runtime)
├── computer-vision/          # face-detection, hand-tracking, object-detection, pose-estimation
├── machine-learning/         # classification, regression, clustering
├── deep-learning/            # neural-networks, transformers
├── reinforcement-learning/   # q-learning, deep-q-learning
├── experiments/              # disposable prototypes
├── docs/                     # these documents
└── .github/workflows/        # GitHub Pages deployment
```

## 2. AI Vision application

### 2.1 Layers

```text
main.tsx + App.tsx           entry point: local fonts, SettingsProvider → VisionProvider → HashRouter → routes
app/                         SettingsProvider, VisionProvider, engine singleton, useSyncExternalStore contexts
features/*  (views)          React pages: Dashboard, Live Vision, Face, Hand, Object, Pose, Settings, About
components/vision/           CameraStage, ModuleToggleChips, OverlayQuickToggles, RuntimeList, LiveStatsGrid,
                             FaceResults, HandResults, ObjectResults, PoseResults, moduleVisuals, format
components/layout/           AppShell, Sidebar, Topbar, PageHeader, BrandMark, navigation
components/ui/               design-system primitives: Button, Card, Badge, Switch/ToggleField, Slider, Select,
                             ColorField, SegmentedControl, StatCard, EmptyState
hooks/                       React bindings: useVision, useSettings (thin wrappers over the providers)
styles/                      tokens, base, layout, components, vision, pages, responsive (imported by index.css)
──────────────────────────────────────────────────────────────────────────────
vision/                      framework-agnostic core (no React imports)
  vision-engine.ts           rAF loop, per-detector scheduling, tracking, gesture smoothing, stats snapshots
  camera.ts                  CameraController: getUserMedia, device list, friendly errors, disconnect handling
  detectors/                 Detector contract + face, hand, gesture, object, pose adapters
  workers/object-worker.ts   YOLOX inference off the main thread (ONNX Runtime Web) + objectProtocol.ts
  tracker.ts                 IoU + centroid association, stable IDs, velocity
  renderer.ts                Canvas 2D overlay: boxes, landmarks, skeletons, labels, mirroring
  performance.ts             FPS meter, latency EMA, frequency helpers, clamping
  storage.ts                 typed localStorage + IndexedDB helpers
  assets.ts                  base-path-safe URL resolution for models and vendor files
  settings.ts                VisionSettings shape, defaults, sanitising and clamping
  mediapipe.ts               shared FilesetResolver + GPU → CPU delegate fallback for MediaPipe tasks
  types.ts, moduleMeta.ts, cocoClasses.ts, objectConfig.ts, geometry.ts   shared types and constants
```

**Rule:** React code never talks to a model directly. Views read immutable snapshots through hooks and call engine methods; the `vision/` folder stays portable to any other lab or framework.

**React binding:** a single `VisionEngine` instance lives in `VisionProvider` (created lazily, disposed on HMR unmount). It exposes an immutable snapshot `{ camera, frameSize, fps, results, stats, modules }` emitted at ~10 Hz; `useVision()` subscribes with `useSyncExternalStore` so components only re-render when a new snapshot arrives. `SettingsProvider` sanitises settings loaded from `localStorage` and writes every change back immediately. `HashRouter` keeps every route on the same static `index.html`.

### 2.2 Data flow

```text
<camera> getUserMedia
    │
    ▼
shared MediaStream ──► <video> preview (CSS-mirrored when settings.mirror)
    │                         │
    │ raw frames              └─► <canvas> overlay (Renderer.draw, every rAF)
    ▼
VisionEngine loop (requestAnimationFrame)
    │
    ├── FaceDetector       MediaPipe Face Landmarker (478 pts, orientation) + BlazeFace (boxes/scores)
    ├── HandDetector       MediaPipe Hand Landmarker (21 pts, handedness, finger count)
    │      └─ analyzeHand() geometric gesture rules + GestureSmoother (7 gestures, majority of 5)
    ├── ObjectDetector     main thread letterboxes 416×416 → ImageBitmap → Web Worker
    │                          └─ ONNX Runtime Web (WebGPU → WASM) → YOLOX decode → class-wise NMS
    └── PoseDetector       MediaPipe Pose Landmarker Lite (33 pts, posture, multi-person)
              │
              ▼
      Tracker.update()  → stable IDs, velocity, motion
              ▼
      Renderer.draw() on overlay <canvas>
              ▼
   immutable snapshot (~10 Hz) → useVision() → React UI (stats, lists, runtime)
```

Gesture recognition is not a separate model: it reads the hand landmarks produced for the hand pipeline, so enabling gestures keeps the hand pipeline loaded even when hand drawing is hidden. Disabled modules publish `state: 'disabled'` and leave the overlay immediately.

### 2.3 Scheduling and performance

- Each module has its own target interval (Hz) and can be enabled or disabled live without restarting the camera. Threshold or frequency changes recreate only the affected detector on its next scheduled frame.
- The engine loop asks each detector only when its interval has elapsed; slow models never block faster ones. An in-flight detector is never asked twice concurrently.
- Frames are resized/letterboxed before inference: YOLOX expects a top-left letterboxed 416×416 input with gray padding (114), BGR channel order and raw 0–255 pixels. The official ONNX export returns raw head outputs (3549 rows × 85 values), so the worker decodes `(tx, ty, tw, th)` per grid cell and applies class-wise NMS.
- MediaPipe uses the GPU delegate when available and falls back to CPU automatically; results report the backend actually in use.
- ONNX Runtime Web requests WebGPU first. If WebGPU is unavailable, fails to create a session, or fails at runtime (unsupported kernel), the worker retries once on WASM SIMD. WASM runs single-threaded because GitHub Pages does not send COOP/COEP headers (no `SharedArrayBuffer`).
- Object detection runs inside a module Web Worker with `OffscreenCanvas` + `ImageBitmap` so inference never blocks the UI thread.
- `onnxruntime-web` is aliased to the single-file `ort.min.mjs` bundle; its WASM/MJS runtime is served from `public/vendor/ort/` via `ort.env.wasm.wasmPaths`, so no duplicate 28 MB binary is emitted into `dist/assets`.
- Rendering stays on `requestAnimationFrame`; UI statistics update at a lower frequency to avoid useless React re-renders.
- Every number shown is measured: render FPS, per-module inference latency (EMA) and inference rate, frame size, tracker counts. With the camera off or errored, stats show real zeros and empty states.

### 2.4 Assets and base paths

- Models live in `public/models/`, runtime assets in `public/vendor/`. Files are version-pinned and hosted locally so the app works offline after the first load.
- `vite.config.ts` uses `base: './'`, and the app uses `HashRouter`, so it works from the project sub-path `https://<user>.github.io/neurolab/`.
- Model and WASM URLs are resolved at runtime relative to `document.baseURI` (`vision/assets.ts`), never hard-coded with a leading `/`.

### 2.5 Privacy

- No network request ever contains camera frames, landmarks or embeddings.
- Model weights are static assets fetched from the same origin.
- Settings are stored in `localStorage`; optional biometric profiles (future, consent-based) will live only in IndexedDB.

### 2.6 Adding a new detector

1. Create `src/vision/detectors/<name>-detector.ts` implementing the common `Detector<TRaw>` contract in `detectors/Detector.ts`:
   `readonly id: PipelineId`, `readonly backend: string`, `init(): Promise<void>`, `detect(video, timestampMs): TRaw[] | Promise<TRaw[]>`, `close(): void`.
2. Normalize its output to pixel coordinates of the source video with a confidence score and optional class label, then add the raw type to `vision/types.ts`.
3. Register it in `vision-engine.ts` (scheduling, tracking, stats) and add its settings in `vision/settings.ts` (enabled, frequency, threshold, color) plus `vision/moduleMeta.ts`.
4. Add drawing support in `renderer.ts`, React results/presentation in `components/vision/` and wire the matching feature folder.
5. Document the model, source and license in `docs/models-and-credits.md`, `public/models/README.md` and the folder README.

## 3. NeuroLab labs

Each lab folder contains a README describing purpose, concepts, planned structure and experiments. Labs are built incrementally after the AI Vision core is stable and reuse shared helpers (charts, metrics, datasets, UI primitives) rather than duplicating them.

## 4. Deployment

GitHub Pages hosts the static build of the root app. `.github/workflows/deploy.yml` runs on pushes to `main` (and manual dispatches): `npm ci` → `npm run build` → upload `dist/` with `actions/upload-pages-artifact` → deploy with `actions/deploy-pages` in a `github-pages` environment. Repository **Settings → Pages → Source** must be **GitHub Actions**. Feature branches are developed on `feature/<name>` and merged into `main` only when verified and approved.

Build output notes: Vite emits relative asset URLs (`base: './'`), hashed JS/CSS/fonts under `dist/assets/`, and copies `public/models/` and `public/vendor/` verbatim. WASM binaries are served only from `dist/vendor/` (MediaPipe `vision_wasm_internal.wasm`, ORT `ort-wasm-simd-threaded.jsep.wasm`), keeping the bundle free of duplicate runtimes.
