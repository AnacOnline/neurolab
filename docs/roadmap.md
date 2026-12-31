# Roadmap

Development is incremental: base layout first, then one working feature at a time, always documented, committed and pushed.

## Phase 1 — Base layout and architecture (`main`)

- [x] Import React + TypeScript + Vite frontend scaffold
- [x] Root README and repository map
- [x] `computer-vision/` overview + face-detection, hand-tracking, object-detection, pose-estimation docs
- [x] `machine-learning/` overview + classification, regression, clustering docs
- [x] `deep-learning/` overview + neural-networks, transformers docs
- [x] `reinforcement-learning/` overview + q-learning, deep-q-learning docs
- [x] `experiments/` guide
- [x] `docs/` architecture, conventions, roadmap, models & credits
- [x] Branch `feature/developement` created for development

## Phase 2 — AI Vision foundation (`feature/developement`)

- [x] Local model assets and pinned runtimes vendored (`public/models/`, `public/vendor/`)
- [x] Design system: tokens, dark/light themes, base/layout/component styles, responsive rules
- [x] Reusable UI primitives and application shell (sidebar, topbar, routing for all 8 views)
- [x] Camera controller: permissions, device selection, error and disconnect handling
- [x] Vision engine core: loop, scheduler, settings store, performance meter
- [x] Renderer: boxes, labels, landmarks, skeletons, mirroring

## Phase 3 — Detection modules (v1, `feature/developement`)

- [x] Hand detection (21 landmarks, handedness, finger count) + gesture recognition (7 gestures)
- [x] Face detection (multi-face, 478 landmarks, orientation, tracking)
- [x] Object detection (YOLOX-Tiny in a Web Worker via ONNX Runtime Web, WebGPU → WASM fallback)
- [x] Pose detection (33 landmarks, skeleton, posture, multi-person)
- [x] Real-time tracking with stable IDs across frames

## Phase 4 — Unified workspace and views (`feature/developement`)

- [x] Independent module toggles without restarting the camera
- [x] Live Vision workspace: stage, overlay, camera controls, fullscreen, FPS/latency
- [x] Dashboard, Face, Hand, Object and Pose views with live detection information panel
- [x] Settings: themes, colors, overlays, thresholds, detection frequency, reset
- [x] About page with privacy statement, model credits and tech stack

## Phase 5 — Quality and deployment (v1, `feature/developement`)

- [x] Performance pass: per-module scheduling, 416 letterbox, GPU/WebGPU → CPU/WASM fallbacks, measured FPS/latency
- [x] End-to-end smoke test of the production build (`npm run preview`): all 8 routes, dark/light theme,
      camera gate states, face/hand/gesture/object/pose inference on a synthetic MediaStream, object WebGPU and
      forced WASM paths, live module toggles, settings persistence and reset
- [x] GitHub Pages workflow (`.github/workflows/deploy.yml`) added
- [x] Final documentation pass
- [ ] Cross-browser checks (Chrome, Edge, Firefox, Safari)
- [ ] Real webcam check on physical devices (permission prompt, device switch, disconnect)
- [ ] First GitHub Pages deployment verified on `main` after merge (Source = GitHub Actions)

## Phase 6 — AI Vision v2: Python vision core in the browser (`feature/developement-v2`)

- [x] Move all ML / recognition logic to Python: `python/neurolab/` (OpenCV DNN inference, tracking, gestures, posture)
- [x] Run Python in a module Web Worker with Pyodide 314.0.8 (CPython 3.14.2) + OpenCV 4.11 + NumPy 2.4
- [x] Vendor the pinned Pyodide runtime and wheels locally (`scripts/vendor-pyodide.mjs`, `public/vendor/pyodide/`)
- [x] Pack `python/neurolab/*.py` into `public/python/neurolab.zip` (`scripts/export-python.mjs`, run by `predev`/`prebuild`)
- [x] OpenCV Zoo ONNX models: YuNet (face), MediaPipe Palm + Hand Pose (hands), MediaPipe Person + Pose (pose), NanoDet (objects)
- [x] JS bridge: `pyodide-worker.ts`, `pyodide-client.ts`, refactored `vision-engine.ts` (single job in flight, module batching, per-module reset/errors, real Python timings)
- [x] Overlay renderer with TS-local skeleton connections (no MediaPipe JS imports)
- [x] UI copy, docs and READMEs updated for the Python/Pyodide pipeline
- [x] `npx tsc -b`, `npm run lint`, `npm run build` pass
- [x] Production build smoke test with a synthetic MediaStream: Pyodide + OpenCV boot, real detections on all 4 pipelines, all 8 routes, live toggles without camera restart
- [x] Python package validated in a Node Pyodide probe against OpenCV Zoo reference outputs and sample images
- [ ] Real webcam check and other browsers (Firefox/Safari) on v2
- [ ] Merge `feature/developement-v2` into `main` after explicit approval and verify the Pages deployment

## Phase 7 — NeuroLab labs (later iterations)

- [ ] `computer-vision/` standalone labs built on the Python vision core
- [ ] `machine-learning/`: regression → classification → clustering
- [ ] `deep-learning/`: neural-networks → transformers
- [ ] `reinforcement-learning/`: q-learning → deep-q-learning
- [ ] Promote useful `experiments/` into labs

## Optional / future

- [ ] Consent-based local face profiles (opt-in, IndexedDB only)
- [ ] Additional / selectable models in Settings (e.g. YOLO-family via OpenCV DNN, int8 quantized variants)
- [ ] Standalone lab pages built with the shared vision core
- [ ] Automated tests (unit tests for the Python tracker/gesture/posture rules and NanoDet decode; Playwright smoke test)
