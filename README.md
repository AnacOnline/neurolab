# NeuroLab

**NeuroLab** is an open, local-first AI laboratory that runs entirely in the browser. It gathers focused, documented labs around computer vision, machine learning, deep learning and reinforcement learning — with **AI Vision** as the flagship application: a real-time computer-vision platform for face, hand + gesture, object and body-pose detection.

Everything is static: no backend, no Python at runtime, no cloud AI APIs. Camera frames never leave the device.

- **Live demo:** https://anaconline.github.io/neurolab/ (published from `main` via GitHub Actions)
- **Architecture:** [docs/architecture.md](docs/architecture.md)
- **Roadmap:** [docs/roadmap.md](docs/roadmap.md)
- **Models & credits:** [docs/models-and-credits.md](docs/models-and-credits.md)

## Repository map

```text
neurolab/
├── src/                      # AI Vision — React + TypeScript application (flagship)
│   ├── app/                  # providers (settings, vision engine), engine singleton, routes
│   ├── components/           # reusable UI (ui/), layout (layout/), vision widgets (vision/)
│   ├── features/             # one folder per view: dashboard, live-vision, face-detection,
│   │                         #   hand-detection, object-detection, pose-detection, settings, about
│   ├── vision/               # framework-agnostic engine: camera, renderer, tracker, detectors, worker
│   ├── hooks/                # React bindings for the engine (useVision, useSettings)
│   └── styles/               # design tokens, base styles, layout, components, responsive rules
├── public/
│   ├── models/               # locally hosted AI weights (MediaPipe .task/.tflite, YOLOX .onnx)
│   └── vendor/               # pinned runtime assets (MediaPipe WASM, ONNX Runtime Web WASM)
├── computer-vision/          # NeuroLab labs: face-detection, hand-tracking, object-detection, pose-estimation
├── machine-learning/         # classification, regression, clustering
├── deep-learning/            # neural-networks, transformers
├── reinforcement-learning/   # q-learning, deep-q-learning
├── experiments/              # scratchpad for prototypes
├── docs/                     # architecture, conventions, roadmap, models & credits
└── .github/workflows/        # GitHub Pages deployment (deploy.yml)
```

## AI Vision (flagship)

Real-time, multi-model detection in a single live workspace:

| Module | What it does | Model / method |
|---|---|---|
| Face detection | multi-face boxes, 478 landmarks, stable track IDs, head orientation (yaw/pitch/roll, facing direction) | MediaPipe Face Landmarker + BlazeFace short-range for boxes and real confidence scores |
| Hand detection | multiple hands, 21 landmarks, left/right hand, per-finger states, finger count | MediaPipe Hand Landmarker |
| Gesture recognition | open palm, closed fist, thumbs up, thumbs down, peace, pointing, OK | geometric rule classifier on hand landmarks, majority-smoothed over 5 samples |
| Object detection | 80 COCO classes, confidence, bounding boxes, tracking IDs, per-category counts | YOLOX-Tiny (ONNX Runtime Web in a Web Worker, WebGPU → WASM fallback) |
| Pose detection | 33 body landmarks, skeleton, posture recognition, multi-person | MediaPipe Pose Landmarker Lite |

Application features:

- **Workspace:** Dashboard (`/`), Live Vision (`/live`), Face (`/face`), Hand (`/hand`), Object (`/object`), Pose (`/pose`), Settings (`/settings`), About (`/about`) — hash-based routing so every route works on static hosting.
- **Shared camera session:** start/stop once, then navigate and toggle modules independently — no camera restart. Device selector, camera permission/error/off gates, fullscreen stage, double-click fullscreen.
- **Live overlay:** Canvas 2D boxes, labels, confidence, track IDs, 478-point face mesh, 21-point hand skeletons, 33-point pose skeleton, all mirrored consistently with the preview.
- **Real telemetry:** render FPS, frame size, inference latency and rate per model, backend actually in use (GPU/CPU, WebGPU/WASM), tracked object counts, detected gestures and categories. Zeros when the camera is off.
- **Settings:** dark/light theme, overlay toggles (boxes, landmarks, confidence, IDs, mirror), per-module overlay colors, confidence thresholds, detection frequency, object NMS IoU, reset to defaults; sanitised and persisted in `localStorage` (`neurolab.ai-vision.settings.v1`).
- **Design:** premium dark/light dashboard with local variable fonts (Inter, Space Grotesk — no CDN), responsive layout with a drawer sidebar on small screens, reduced-motion support.

**Stack:** React 19, TypeScript, Vite, react-router-dom (HashRouter), MediaPipe Tasks Vision, ONNX Runtime Web (WebGPU → WASM fallback), Web Workers, OffscreenCanvas, Canvas 2D, WebRTC / getUserMedia, localStorage.

## Privacy

- All inference runs locally in the browser from same-origin assets.
- Camera frames and biometric data are never uploaded.
- No recording feature.
- Settings stay in localStorage. Optional biometric profiles (future, consent-based) will stay in IndexedDB.

## Getting started

Requirements: Node.js 20.19+ (or 22.12+; CI uses Node 24) and npm.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production bundle in dist/
npm run preview  # serve the production build locally
npm run lint
```

The camera requires a secure context: `https://` or `http://localhost`. A Chromium-based browser (Chrome or Edge) is recommended for WebGPU acceleration of object detection; browsers without WebGPU automatically run YOLOX on WASM SIMD.

## Deployment

The workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main` (and manual dispatch): it installs dependencies with `npm ci`, builds with `npm run build`, and deploys `dist/` to GitHub Pages with the official Pages actions (`configure-pages`, `upload-pages-artifact`, `deploy-pages`). Repository **Settings → Pages → Source** must be set to **GitHub Actions**. All asset URLs are relative (`base: './'`, `HashRouter`, `assetUrl()` based on `document.baseURI`) so the site works from the project sub-path `https://anaconline.github.io/neurolab/`.

## Module status

| Area | Location | Status |
| --- | --- | --- |
| AI Vision (unified app) | `src/`, `public/` | Implemented on `feature/developement`; pending merge and first Pages deploy |
| Computer vision labs | `computer-vision/` | Planned |
| Machine learning labs | `machine-learning/` | Planned |
| Deep learning labs | `deep-learning/` | Planned |
| Reinforcement learning labs | `reinforcement-learning/` | Planned |
| Experiments | `experiments/` | Open |

## Verification notes

- `npx tsc -b`, `npm run lint` and `npm run build` pass.
- The production build (`npm run preview`) was smoke-tested in Chromium with a synthetic MediaStream: all routes, dark/light theme, camera gates, face (478 landmarks), hand + gesture, object (YOLOX on WebGPU and on a forced WASM fallback) and pose inference, live module toggles without restarting the camera, settings persistence and reset.
- Not yet verified: real webcam devices, other browsers (Firefox/Safari) and the first GitHub Pages deployment.

## Documentation

- [docs/architecture.md](docs/architecture.md) — repository layout, AI Vision layers, data flow, extension guide
- [docs/conventions.md](docs/conventions.md) — code style, naming, git workflow, documentation rules
- [docs/roadmap.md](docs/roadmap.md) — phased delivery plan
- [docs/models-and-credits.md](docs/models-and-credits.md) — pinned libraries, models, sources, licenses

## License & credits

Third-party models and libraries are credited in [docs/models-and-credits.md](docs/models-and-credits.md) (MediaPipe — Apache-2.0, ONNX Runtime — MIT, YOLOX — Apache-2.0, fonts — SIL OFL 1.1, icons — ISC). A project-wide license has not been selected yet.
