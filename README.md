# NeuroLab

**NeuroLab** is an open, local-first AI laboratory that runs entirely in the browser. It gathers focused, documented labs around computer vision, machine learning, deep learning and reinforcement learning — with **AI Vision** as the flagship application: a real-time computer-vision platform for face, hand + gesture, object and body-pose detection.

Everything is static: no backend, no Python at runtime, no cloud AI APIs. Camera frames never leave the device.

- **Live demo:** https://anaconline.github.io/neurolab/
- **Architecture:** [docs/architecture.md](docs/architecture.md)
- **Roadmap:** [docs/roadmap.md](docs/roadmap.md)
- **Models & credits:** [docs/models-and-credits.md](docs/models-and-credits.md)

## Repository map

```text
neurolab/
├── src/                      # AI Vision — React + TypeScript application (flagship)
│   ├── app/                  # routing, providers, application shell
│   ├── components/           # reusable UI (ui/), layout (layout/), vision widgets (vision/)
│   ├── features/             # one folder per view: dashboard, live-vision, face-detection,
│   │                         #   hand-detection, object-detection, pose-detection, settings, about
│   ├── vision/               # framework-agnostic engine: camera, renderer, tracker, detectors, worker
│   ├── hooks/                # React bindings for the engine
│   └── styles/               # design tokens, base styles, layout, components, responsive rules
├── public/
│   ├── models/               # locally hosted AI weights (MediaPipe .task, YOLOX .onnx)
│   └── vendor/               # pinned runtime assets (MediaPipe WASM, ONNX Runtime Web WASM)
├── computer-vision/          # NeuroLab labs: face-detection, hand-tracking, object-detection, pose-estimation
├── machine-learning/         # classification, regression, clustering
├── deep-learning/            # neural-networks, transformers
├── reinforcement-learning/   # q-learning, deep-q-learning
├── experiments/              # scratchpad for prototypes
├── docs/                     # architecture, conventions, roadmap, models & credits
└── .github/workflows/        # GitHub Pages deployment
```

## AI Vision (flagship)

Real-time, multi-model detection in a single live workspace:

| Module | What it does | Model / method |
|---|---|---|
| Face detection | multi-face boxes, 478 landmarks, stable track IDs, head orientation | MediaPipe Face Landmarker |
| Hand detection | multiple hands, 21 landmarks, left/right hand, finger count | MediaPipe Hand Landmarker |
| Gesture recognition | open palm, closed fist, thumbs up, thumbs down, peace, pointing, OK | geometric classifier on hand landmarks |
| Object detection | 80 COCO classes, confidence, bounding boxes, tracking IDs | YOLOX-Tiny (ONNX Runtime Web, Web Worker) |
| Pose detection | 33 body landmarks, skeleton, posture recognition, multi-person | MediaPipe Pose Landmarker |

Modules can be enabled independently during the same camera session (no restart), each with its own detection frequency. Built-in tracking gives stable IDs across frames.

**Stack:** React 19, TypeScript, Vite, react-router-dom (HashRouter), MediaPipe Tasks Vision, ONNX Runtime Web (WebGPU → WASM fallback), Web Workers, Canvas 2D, WebRTC / getUserMedia, localStorage.

## Privacy

- All inference runs locally in the browser.
- Camera frames and biometric data are never uploaded.
- No recording by default.
- Settings stay in localStorage. Optional biometric profiles (future, consent-based) will stay in IndexedDB.

## Getting started

Requirements: Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production bundle in dist/
npm run preview  # serve the production build locally
npm run lint
```

The camera requires a secure context: `https://` or `http://localhost`.

## Deployment

The workflow `.github/workflows/deploy.yml` runs on every push to `main`: it installs dependencies with `npm ci`, builds with `npm run build`, and deploys `dist/` to GitHub Pages with the official Pages actions. Repository **Settings → Pages → Source** must be set to **GitHub Actions**. All asset URLs are relative so the site works from the project sub-path `https://anaconline.github.io/neurolab/`.

## Module status

| Area | Location | Status |
|---|---|---|
| AI Vision (unified app) | `src/`, `public/` | In development (`feature/developement`) |
| Computer vision labs | `computer-vision/` | Planned |
| Machine learning labs | `machine-learning/` | Planned |
| Deep learning labs | `deep-learning/` | Planned |
| Reinforcement learning labs | `reinforcement-learning/` | Planned |
| Experiments | `experiments/` | Open |

## Documentation

- [docs/architecture.md](docs/architecture.md) — repository layout, AI Vision layers, data flow, extension guide
- [docs/conventions.md](docs/conventions.md) — code style, naming, git workflow, documentation rules
- [docs/roadmap.md](docs/roadmap.md) — phased delivery plan
- [docs/models-and-credits.md](docs/models-and-credits.md) — pinned libraries, models, sources, licenses

## License & credits

Third-party models and libraries are credited in [docs/models-and-credits.md](docs/models-and-credits.md) (MediaPipe — Apache-2.0, ONNX Runtime — MIT, YOLOX — Apache-2.0). A project-wide license has not been selected yet.
