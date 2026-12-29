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
features/*  (views)          React pages: Dashboard, Live Vision, Face, Hand, Object, Pose, Settings, About
components/vision/           reusable vision widgets: CameraStage, CameraControls, StatsPanel, ModulePanel…
components/layout/           AppShell, Sidebar, Topbar
components/ui/               design-system primitives: Button, Card, Badge, Toggle, Slider, Select, StatCard…
hooks/ + context/            React bindings: SettingsProvider, VisionProvider, useVision, useSettings
──────────────────────────────────────────────────────────────────────────────
vision/                      framework-agnostic core (no React imports)
  camera.ts                  CameraController: getUserMedia, device list, errors, disconnect
  vision-engine.ts           rAF loop, per-detector scheduling, tracking, stats snapshots
  detectors/                 face, hand, gesture, object, pose — one class per model
  workers/object-worker.ts   YOLOX inference off the main thread (ONNX Runtime Web)
  tracker.ts                 IoU + centroid association, stable IDs, velocity
  renderer.ts                Canvas 2D overlay: boxes, landmarks, skeletons, labels
  performance.ts             FPS meter, latency EMA, frequency helpers
  storage.ts                 typed localStorage + IndexedDB helpers
  assets.ts                  base-path-safe URL resolution for models and vendor files
```

**Rule:** React code never talks to a model directly. Views read snapshots through hooks and call engine methods; the `vision/` folder stays portable to any other lab or framework.

### 2.2 Data flow

```text
<camera> getUserMedia
    │
    ▼
<video> element ──► VisionEngine loop (requestAnimationFrame)
                         │
        ┌────────────────┼─────────────────┬──────────────────┐
        ▼                ▼                 ▼                  ▼
  FaceDetector    HandDetector      ObjectDetector        PoseDetector
  (MediaPipe)     (MediaPipe +      (Web Worker:          (MediaPipe)
                   gesture rules)    ONNX Runtime Web)
        │                │                 │                  │
        └────────────────┴────────┬────────┴──────────────────┘
                                  ▼
                         Tracker.update()  → stable IDs, velocity
                                  ▼
                     Renderer.draw() on overlay <canvas>
                                  ▼
                throttled snapshot (~10 Hz) → React UI (stats, lists)
```

### 2.3 Scheduling and performance

- Each module has its own target interval (Hz) and can be enabled or disabled live without restarting the camera.
- The engine loop asks each detector only when its interval has elapsed; slow models never block faster ones.
- Frames are resized/letterboxed before inference (YOLOX expects 416×416).
- MediaPipe tries the GPU delegate first and falls back to CPU automatically.
- ONNX Runtime Web requests WebGPU first, then falls back to WASM SIMD. WASM runs single-threaded because GitHub Pages does not send COOP/COEP headers (no `SharedArrayBuffer`).
- Object detection runs inside a Web Worker with `OffscreenCanvas` + `ImageBitmap` so inference never blocks the UI thread.
- Rendering stays on `requestAnimationFrame`; UI statistics update at a lower frequency to avoid useless React re-renders.
- The dashboard shows real numbers: render FPS, per-module inference latency and inference rate.

### 2.4 Assets and base paths

- Models live in `public/models/`, runtime assets in `public/vendor/`. Files are version-pinned and hosted locally so the app works offline after the first load.
- `vite.config.ts` uses `base: './'`, and the app uses `HashRouter`, so it works from the project sub-path `https://<user>.github.io/neurolab/`.
- Model and WASM URLs are resolved at runtime relative to `document.baseURI` (`vision/assets.ts`), never hard-coded with a leading `/`.

### 2.5 Privacy

- No network request ever contains camera frames, landmarks or embeddings.
- Model weights are static assets fetched from the same origin.
- Settings are stored in `localStorage`; optional biometric profiles (future, consent-based) will live only in IndexedDB.

### 2.6 Adding a new detector

1. Create `src/vision/detectors/<name>-detector.ts` implementing the common detector contract:
   `readonly id`, `readonly label`, `init()`, `detect(frame)`, `close()`.
2. Normalize its output to pixel coordinates of the source video with a confidence score and optional class label.
3. Register it in `vision-engine.ts` and add its settings (enabled, frequency, threshold, color).
4. Add drawing support in `renderer.ts` and presentation in the matching feature folder.
5. Document the model, source and license in `docs/models-and-credits.md` and the folder README.

## 3. NeuroLab labs

Each lab folder contains a README describing purpose, concepts, planned structure and experiments. Labs are built incrementally after the AI Vision core is stable and reuse shared helpers (charts, metrics, datasets, UI primitives) rather than duplicating them.

## 4. Deployment

GitHub Pages hosts the static build of the root app. `.github/workflows/deploy.yml` runs on pushes to `main`: `npm ci` → `npm run build` → upload `dist/` → deploy with the official Pages actions. Feature branches are developed on `feature/<name>` and merged into `main` when ready to ship.
