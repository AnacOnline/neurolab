# NeuroLab

**NeuroLab** is an open, local-first AI laboratory that runs entirely in the browser. It gathers focused, documented labs around computer vision, machine learning, deep learning and reinforcement learning — with **AI Vision** as the flagship application: a real-time computer-vision platform for face, hand + gesture, object and body-pose detection.

Everything is static: no backend, no server-side Python, no cloud AI APIs. The computer-vision logic is written in **Python** and executed inside the page with **Pyodide (WebAssembly)** in a Web Worker. Camera frames never leave the device.

- **Live demo:** https://anaconline.github.io/neurolab/ (published from `main` via GitHub Actions)
- **Architecture:** [docs/architecture.md](docs/architecture.md)
- **Roadmap:** [docs/roadmap.md](docs/roadmap.md)
- **Models & credits:** [docs/models-and-credits.md](docs/models-and-credits.md)

## Repository map

```text
neurolab/
├── src/                      # AI Vision — React + TypeScript UI (flagship)
│   ├── app/                  # providers (settings, vision engine), engine singleton, routes
│   ├── components/           # reusable UI (ui/), layout (layout/), vision widgets (vision/)
│   ├── features/             # one folder per view: dashboard, live-vision, face-detection,
│   │                         #   hand-detection, object-detection, pose-detection, settings, about
│   ├── vision/               # bridge only: camera, Pyodide client/worker, renderer, scheduling, settings
│   ├── hooks/                # React bindings for the engine (useVision, useSettings)
│   └── styles/               # design tokens, base styles, layout, components, responsive rules
├── python/
│   ├── neurolab/             # ALL ML logic in Python: inference (OpenCV DNN), tracking, gestures, posture
│   └── README.md             # frame contract, package layout, export workflow
├── scripts/
│   ├── export-python.mjs     # packs python/neurolab/*.py → public/python/neurolab.zip
│   └── vendor-pyodide.mjs    # copies pinned Pyodide runtime + OpenCV/NumPy wheels
├── public/
│   ├── models/               # six OpenCV Zoo ONNX models (YuNet, MediaPipe, NanoDet)
│   ├── python/neurolab.zip   # generated Python package archive
│   └── vendor/pyodide/       # pinned Pyodide 314.0.8 runtime (Python 3.14.2) + wheels
├── computer-vision/          # NeuroLab labs: face-detection, hand-tracking, object-detection, pose-estimation
├── machine-learning/         # classification, regression, clustering
├── deep-learning/            # neural-networks, transformers
├── reinforcement-learning/   # q-learning, deep-q-learning
├── experiments/              # scratchpad for prototypes
├── docs/                     # architecture, conventions, roadmap, models & credits
└── .github/workflows/        # GitHub Pages deployment (deploy.yml)
```

## AI Vision (flagship)

Real-time, multi-model detection in a single live workspace. **TypeScript/React only handles UI, camera capture, overlay drawing and worker calls; every detection, tracking, gesture and posture computation runs in Python** (Pyodide + OpenCV DNN) in a Web Worker.

| Module | What it does | Model / method (Python) |
|---|---|---|
| Face detection | multi-face boxes, 5 key points, stable track IDs, heuristic head orientation (yaw/pitch/roll, facing direction) | YuNet via `cv2.FaceDetectorYN` (`face_detection_yunet_2023mar.onnx`) |
| Hand detection | up to 2 hands, 21 landmarks, left/right hand, per-finger states, finger count | MediaPipe Palm Detection + Hand Pose, OpenCV DNN (`palm_detection_mediapipe_2023feb.onnx`, `handpose_estimation_mediapipe_2023feb.onnx`) |
| Gesture recognition | open palm, closed fist, thumbs up, thumbs down, peace, pointing, OK | geometric rule classifier in Python on hand landmarks, majority-smoothed over 5 samples per tracked hand |
| Object detection | 80 COCO classes, confidence, bounding boxes, tracking IDs, per-category counts | NanoDet-m-plus 1.5× via OpenCV DNN (`object_detection_nanodet_2022nov.onnx`) |
| Pose detection | 33 body landmarks, skeleton, posture recognition, multi-person (up to 4) | MediaPipe Person Detection + Pose Estimation, OpenCV DNN (`person_detection_mediapipe_2023mar.onnx`, `pose_estimation_mediapipe_2023mar.onnx`) |

How the browser runs Python without a server:

- A module **Web Worker** loads the vendored **Pyodide 314.0.8** runtime (CPython 3.14.2 compiled to WebAssembly), OpenCV 4.11.0 and NumPy 2.4.6 from `public/vendor/pyodide/`, extracts `public/python/neurolab.zip` into `/lib`, copies the six ONNX models into `/models`, then calls `neurolab.api.initialize()` and `process_frame()`.
- The main thread sends an `ImageBitmap` per job; the worker encodes a 640-px JPEG (q 0.85) on an `OffscreenCanvas`, Python decodes it with OpenCV and returns tracked detections as JSON in original video pixel coordinates along with real per-module timings.
- The main-thread `VisionEngine` schedules due modules (each `frequencyHz` is a maximum rate; one job in flight batches all due modules), forwards thresholds, and draws the overlay.

Application features:

- **Workspace:** Dashboard (`/`), Live Vision (`/live`), Face (`/face`), Hand (`/hand`), Object (`/object`), Pose (`/pose`), Settings (`/settings`), About (`/about`) — hash-based routing so every route works on static hosting.
- **Shared camera session:** start/stop once, then navigate and toggle modules independently — no camera restart. Device selector, camera permission/error/off gates, fullscreen stage, double-click fullscreen.
- **Live overlay:** Canvas 2D boxes, labels, confidence, track IDs, 5-point face key lines, 21-point hand skeletons, 33-point pose skeleton, all mirrored consistently with the preview.
- **Real telemetry:** render FPS, frame size, Python-measured latency and inference rate per pipeline, backend actually in use (`Pyodide (WASM)`), tracked object counts, detected gestures and categories. Zeros when the camera is off.
- **Settings:** dark/light theme, overlay toggles (boxes, landmarks, confidence, IDs, mirror), per-module overlay colors, confidence thresholds, detection frequency, object NMS IoU, reset to defaults; sanitised and persisted in `localStorage` (`neurolab.ai-vision.settings.v1`).
- **Design:** premium dark/light dashboard with local variable fonts (Inter, Space Grotesk — no CDN), responsive layout with a drawer sidebar on small screens, reduced-motion support.

**Stack:** React 19, TypeScript, Vite, react-router-dom (HashRouter), **Python 3.14 + Pyodide 314.0.8**, OpenCV 4.11 + NumPy 2.4 (WebAssembly), OpenCV DNN ONNX models, Web Workers, OffscreenCanvas, Canvas 2D, WebRTC / getUserMedia, localStorage.

## Privacy

- All inference runs locally in the browser from same-origin assets; frames pass only from the page to its own Web Worker.
- Camera frames, landmarks and results are never uploaded.
- No recording feature.
- Settings stay in localStorage. Optional biometric profiles (future, consent-based) will stay in IndexedDB.

## Getting started

Requirements: Node.js 20.19+ (or 22.12+; CI uses Node 24) and npm.

```bash
npm install
npm run dev      # http://localhost:5173 (predev exports python/ → public/python/neurolab.zip)
npm run build    # type-check + production bundle in dist/ (prebuild exports Python)
npm run preview  # serve the production build locally
npm run lint
```

Useful maintenance commands:

```bash
npm run export:python    # repack python/neurolab/*.py → public/python/neurolab.zip
npm run vendor:pyodide   # re-copy pinned Pyodide runtime + wheels into public/vendor/pyodide/
```

The camera requires a secure context: `https://` or `http://localhost`. A desktop Chromium, Firefox or Safari browser with module workers and WebAssembly is recommended. The first run downloads about 26 MB of Pyodide/OpenCV WASM assets and 28 MB of ONNX models from the site itself (then served from cache); inference is single-threaded WASM, so expect a few processed frames per second when every module is enabled.

## Deployment

The workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main` (and manual dispatch): it installs dependencies with `npm ci`, builds with `npm run build`, and deploys `dist/` to GitHub Pages with the official Pages actions (`configure-pages`, `upload-pages-artifact`, `deploy-pages`). Repository **Settings → Pages → Source** must be set to **GitHub Actions**. All asset URLs are relative (`base: './'`, `HashRouter`, `assetUrl()` based on `document.baseURI`) so the site works from the project sub-path `https://anaconline.github.io/neurolab/`.

## Module status

| Area | Location | Status |
| --- | --- | --- |
| AI Vision v2 (Python/Pyodide core) | `src/`, `python/`, `public/` | Implemented on `feature/developement-v2`; pending review, merge and Pages deploy |
| AI Vision v1 (TS inference) | `feature/developement` | Complete, pushed |
| Computer vision labs | `computer-vision/` | Planned (documented) |
| Machine learning labs | `machine-learning/` | Planned |
| Deep learning labs | `deep-learning/` | Planned |
| Reinforcement learning labs | `reinforcement-learning/` | Planned |
| Experiments | `experiments/` | Open |

## Verification notes

- `npx tsc -b`, `npm run lint` and `npm run build` pass.
- The production build (`npm run preview`) was smoke-tested in Chromium with a synthetic MediaStream: Pyodide + OpenCV boot and model loading in the worker, real face/hand/gesture/object/pose detections, overlay rendering, all 8 routes, live module toggles without restarting the camera (Python tracker reset on re-enable), Python-measured timings, per-module runtime states and errors. In the Node Pyodide probe the Python package was also validated against OpenCV Zoo reference outputs and sample images.
- Not yet verified: real webcam devices, other browsers (Firefox/Safari) and the first GitHub Pages deployment. TensorFlow/MediaPipe Python cannot run under Pyodide, so v2 uses OpenCV DNN models with 5 face key points (instead of 478) and lower throughput; this is the accepted trade-off of running Python in the page.

## Documentation

- [docs/architecture.md](docs/architecture.md) — repository layout, AI Vision layers, data flow, extension guide
- [docs/conventions.md](docs/conventions.md) — code style, naming, git workflow, documentation rules
- [docs/roadmap.md](docs/roadmap.md) — phased delivery plan
- [docs/models-and-credits.md](docs/models-and-credits.md) — pinned libraries, models, sources, licenses
- [python/README.md](python/README.md) — Python package layout, frame contract, export workflow

## License & credits

Third-party models and libraries are credited in [docs/models-and-credits.md](docs/models-and-credits.md) (OpenCV Zoo models: YuNet — MIT, MediaPipe models © Google LLC — Apache-2.0, NanoDet — Apache-2.0; Pyodide — MPL-2.0; OpenCV — Apache-2.0; NumPy — BSD-3-Clause; fonts — SIL OFL 1.1; icons — ISC). A project-wide license has not been selected yet.
