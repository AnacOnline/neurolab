# Architecture

## 1. Repository layout

NeuroLab is a single repository with two concerns:

1. **AI Vision** — the flagship application, built with React + TypeScript + Vite at the repository root (`src/`, `public/`), with all ML logic in Python (`python/`, `scripts/`). It is what GitHub Pages serves.
2. **NeuroLab labs** — `computer-vision/`, `machine-learning/`, `deep-learning/`, `reinforcement-learning/` and `experiments/`. Each folder is documented and developed independently; browser labs reuse the same conventions and, where relevant, the shared vision core.

```text
neurolab/
├── src/                      # AI Vision UI + bridge (React, TypeScript)
├── python/neurolab/          # Python vision core (inference, tracking, gestures, posture)
├── scripts/                  # export-python.mjs, vendor-pyodide.mjs
├── public/
│   ├── models/               # six OpenCV Zoo ONNX models
│   ├── python/neurolab.zip   # generated archive of python/neurolab
│   └── vendor/pyodide/       # pinned Pyodide 314.0.8 runtime + OpenCV/NumPy wheels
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
──────────────────────────────────────────────────────────────────────────────────────────────────────────
vision/                      framework-agnostic bridge (no React imports, no ML logic)
  vision-engine.ts           rAF loop, per-module scheduler (max rate), Pyodide client lifecycle, snapshots
  camera.ts                  CameraController: getUserMedia, device list, friendly errors, disconnect handling
  pyodide-client.ts          main-thread facade over the Python module worker
  workers/pyodide-worker.ts  boots Pyodide, loads OpenCV + models + neurolab.zip, runs process_frame()
  workers/pyodideProtocol.ts typed messages between engine and worker
  renderer.ts                Canvas 2D overlay: boxes, landmarks, skeletons, labels, mirroring
  models.ts                  asset paths, model file map, pinned runtime versions, frame encoding constants
  performance.ts             FPS meter, RateMeter, latency helpers, clamping
  storage.ts                 typed localStorage + IndexedDB helpers
  assets.ts                  base-path-safe URL resolution for models and vendor files
  settings.ts                VisionSettings shape, defaults, sanitising and clamping
  types.ts, moduleMeta.ts    shared result types and UI metadata
──────────────────────────────────────────────────────────────────────────────────────────────────────────
python/neurolab/             ALL ML / recognition logic (executed by Pyodide in the worker)
  api.py                     initialize(), process_frame(), reset() → JSON strings
  pipeline.py                VisionPipeline: JPEG decode, per-module runs, coordinate scaling, trackers
  face.py                    YuNet: boxes, scores, 5 key points, yaw/pitch/roll + orientation
  palm.py, handpose.py       MediaPipe palm + hand pose (OpenCV DNN), 21 landmarks, handedness
  gestures.py                finger states, 7 gesture rules, GestureSmoother (window 5 per track ID)
  persondet.py, pose.py      MediaPipe person + pose (OpenCV DNN), 33 landmarks with visibility
  posture.py                 posture heuristics (standing, sitting, lying, crouching, raised arms…)
  objects.py                 NanoDet-m-plus 1.5× decode (strides 8/16/32), class-wise NMS, 80 COCO classes
  tracker.py                 greedy IoU + center-distance tracker, box blend, velocity EMA, misses
  anchors_palm.py, anchors_person.py   SSD anchor tables from OpenCV Zoo references
```

**Rule:** React code never talks to a model directly and TypeScript never implements detection, tracking, gesture or posture logic. Views read immutable snapshots through hooks and call engine methods; the `vision/` folder stays portable to any other lab or framework. Python is the single source of truth for recognition.

**React binding:** a single `VisionEngine` instance lives in `VisionProvider` (created lazily, disposed on HMR unmount). It exposes an immutable snapshot `{ camera, frameSize, fps, results, stats, modules, runtime }` emitted at ~10 Hz; `useVision()` subscribes with `useSyncExternalStore` so components only re-render when a new snapshot arrives. `SettingsProvider` sanitises settings loaded from `localStorage` and writes every change back immediately. `HashRouter` keeps every route on the same static `index.html`.

### 2.2 Data flow

```text
<camera> getUserMedia
    │
    ▼
shared MediaStream ──► <video> preview (CSS-mirrored when settings.mirror)
    │                         │
    │ raw frames              └─► <canvas> overlay (renderOverlay, every rAF)
    ▼
VisionEngine loop (requestAnimationFrame)
    │  1. reconcile modules with settings (enable/disable, threshold changes → pending reset)
    │  2. ensure Python runtime is loading/ready
    │  3. collect due modules (now ≥ nextDue, interval = 1000 / frequencyHz)
    │  4. if worker idle: createImageBitmap(video) → postMessage({ type:'detect', modules, config })
    ▼
Pyodide Web Worker (module worker, stays warm across camera stop/start and toggles)
    │  OffscreenCanvas: scale frame to ≤ 640 px max side → JPEG q 0.85
    │  Python: neurolab.api.process_frame(jpeg_bytes, meta_json)
    │     ├── imdecode → BGR frame
    │     ├── face    FaceAnalyzer → YuNet → heuristic orientation → Tracker('face')
    │     ├── hand    PalmDetector → HandPoseEstimator → analyzeHand()
    │     │              → GestureSmoother(window 5) → Tracker('hand')
    │     ├── object  ObjectDetector (NanoDet letterbox 416 RGB, mean/std, 3 heads, NMS) → Tracker('object')
    │     └── pose    PersonDetector → PoseEstimator → classify_posture() → Tracker('pose')
    │  scale coordinates to original video pixels → JSON { results, errors, timings }
    ▼
main thread handleResult()
    ├── per-module state ready/error, real Python timings → latency EMA, inference rate
    ├── renderOverlay() on overlay <canvas>
    └── immutable snapshot (~10 Hz) → useVision() → React UI (stats, lists, runtime)
```

Gesture recognition is not a separate model: it reads the hand landmarks produced for the hand pipeline, so enabling gestures keeps the hand pipeline running even when hand drawing is hidden. Disabling a pipeline clears its React results immediately and marks it for a Python tracker reset on its next run (or on re-enable). Disabled modules publish `state: 'disabled'` and leave the overlay immediately. A failure inside one Python pipeline is returned in `errors[module]` while the other modules keep running; a global runtime failure puts every active module in `error` state and exposes a **Retry** button (`engine.retryModule(id)`) that restarts the Pyodide worker without touching the camera.

### 2.3 Scheduling and performance

- Each module has its own maximum rate (`frequencyHz`). One job can be in flight at a time; the loop batches every module that is due into that job (`modules: [...]`). A module never runs faster than its interval; when Python takes longer than the interval, the effective rate is bounded by the worker's real throughput (visible in the *Inference* metric).
- Threshold, NMS IoU and gesture-enabled changes are forwarded to Python on every frame and set a pending reset for the affected pipeline, so trackers/smoothers restart exactly like a fresh pipeline.
- The frame travels from main thread to worker as an `ImageBitmap` (transferred, zero-copy). The worker draws it scaled to at most 640 px on its longest side on an `OffscreenCanvas`, encodes JPEG q 0.85, and passes the `Uint8Array` to Python, which copies it via `.to_py()` and decodes it with `cv2.imdecode`.
- All models run in Python with OpenCV DNN on single-threaded WebAssembly (Pyodide has no threads/SIMD JIT here; GitHub Pages sends no COOP/COEP headers). The worker and Pyodide runtime stay warm when the camera stops and starts, or when modules are toggled.
- Input preprocessing lives in Python: YuNet downscales to ≤ 480 px; palm/person/hand/pose models use their fixed square inputs; NanoDet letterboxes RGB to 416×416 with zero padding and ImageNet mean/std, decodes the three heads (strides 8/16/32, 3549 anchors) and applies class-wise NMS.
- Rendering stays on `requestAnimationFrame`; UI statistics update at a lower frequency to avoid useless React re-renders.
- Every number shown is measured: render FPS, per-pipeline Python latency (EMA 0.8/0.2 of `timings[module]`), inference rate, frame size, tracker counts. With the camera off or errored, stats show real zeros and empty states.

### 2.4 Assets and base paths

- ONNX models live in `public/models/`, the Pyodide runtime/wheels in `public/vendor/pyodide/`, and the packed Python package in `public/python/neurolab.zip`. Everything is version-pinned and hosted locally so the app works offline after the first load.
- `npm run export:python` writes `public/python/neurolab.zip` (deterministic zip, fixed timestamps, sorted entries, deflate via Node `zlib`). `predev` and `prebuild` run it automatically; commit the refreshed archive with Python changes.
- `npm run vendor:pyodide` rebuilds `public/vendor/pyodide/` from `node_modules/pyodide` (core files) and verified wheels. Run it after bumping the `pyodide` devDependency.
- `vite.config.ts` uses `base: './'`, and the app uses `HashRouter`, so it works from the project sub-path `https://<user>.github.io/neurolab/`.
- Model, runtime and archive URLs are resolved at runtime relative to `document.baseURI` (`vision/assets.ts`), never hard-coded with a leading `/`. The worker imports `pyodide.mjs` through a dynamic `import(/* @vite-ignore */ url)` so Vite does not try to bundle the runtime.

### 2.5 Privacy

- No network request ever contains camera frames, landmarks or results. Frames move only from the main thread to the app's own same-origin worker.
- The first load fetches Pyodide, OpenCV/NumPy wheels, the Python archive and the ONNX models from the same static site; nothing comes from a CDN or cloud AI API.
- Settings are stored in `localStorage`; optional biometric profiles (future, consent-based) will live only in IndexedDB.

### 2.6 Adding a new detector (Python-first)

1. Add the ONNX model to `public/models/` and register its file in `python/neurolab/pipeline.py` (`MODEL_FILES`) and `src/vision/models.ts` (`MODEL_FILES`), plus `pyodide-worker.ts` fetches every entry automatically.
2. Implement the detector in `python/neurolab/<name>.py` returning plain dicts with pixel coordinates in the frame space and real scores; add a runner `_run_<name>` in `pipeline.py` that scales coordinates (`sx`, `sy`) and passes detections through `self._track(...)`.
3. Add the pipeline id to `PIPELINE_NAMES` in Python and to the `PipelineId` union/engine mapping in `src/vision/` (`types.ts`, `vision-engine.ts` results store, `pyodideProtocol.ts` config).
4. Add settings in `vision/settings.ts` (enabled, frequency, threshold, color), metadata in `vision/moduleMeta.ts`, overlay drawing in `renderer.ts`, and React results/presentation in `components/vision/` plus the matching feature folder.
5. Pack the Python archive (`npm run export:python`), document the model source/license in `docs/models-and-credits.md`, `public/models/README.md` and the folder README, then test in the browser.

## 3. NeuroLab labs

Each lab folder contains a README describing purpose, concepts, planned structure and experiments. Labs are built incrementally after the AI Vision core is stable and reuse shared helpers (charts, metrics, datasets, UI primitives) rather than duplicating them.

## 4. Deployment

GitHub Pages hosts the static build of the root app. `.github/workflows/deploy.yml` runs on pushes to `main` (and manual dispatches): `npm ci` → `npm run build` → upload `dist/` with `actions/upload-pages-artifact` → deploy with `actions/deploy-pages` in a `github-pages` environment. Repository **Settings → Pages → Source** must be **GitHub Actions**. Feature branches are developed on `feature/<name>` and merged into `main` only when verified and approved.

Build output notes: Vite emits relative asset URLs (`base: './'`), hashed JS/CSS/fonts under `dist/assets/`, and copies `public/models/`, `public/python/` and `public/vendor/` verbatim. The application bundle contains only the React UI, the worker bridge and the *proxied* Pyodide module import — Pyodide, OpenCV, the Python archive and the ONNX models are served from `dist/vendor/pyodide/`, `dist/python/neurolab.zip` and `dist/models/`, keeping the JS bundle small.
