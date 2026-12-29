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

- [ ] Local model assets and pinned runtimes vendored (`public/models/`, `public/vendor/`)
- [ ] Design system: tokens, dark/light themes, base/layout/component styles, responsive rules
- [ ] Reusable UI primitives and application shell (sidebar, topbar, routing for all 8 views)
- [ ] Camera controller: permissions, device selection, error and disconnect handling
- [ ] Vision engine core: loop, detector contract, scheduler, settings store, performance meter
- [ ] Renderer: boxes, labels, landmarks, skeletons, mirroring

## Phase 3 — Detection modules

- [ ] Hand detection (21 landmarks, handedness, finger count) + gesture recognition (7 gestures)
- [ ] Face detection (multi-face, 478 landmarks, orientation, tracking)
- [ ] Object detection (YOLOX-Tiny in a Web Worker via ONNX Runtime Web, WebGPU → WASM fallback)
- [ ] Pose detection (33 landmarks, skeleton, posture, multi-person)
- [ ] Real-time tracking with stable IDs across frames

## Phase 4 — Unified workspace and views

- [ ] Independent module toggles without restarting the camera
- [ ] Live Vision workspace: stage, overlay, camera controls, fullscreen, FPS/latency
- [ ] Dashboard, Face, Hand, Object and Pose views with live detection information panel
- [ ] Settings: themes, colors, overlays, thresholds, detection frequency, reset
- [ ] About page with privacy statement, model credits and tech stack

## Phase 5 — Quality and deployment

- [ ] Performance pass: adaptive throttling, frame downscaling, measured latency
- [ ] Cross-browser checks (Chrome, Edge, Firefox)
- [ ] GitHub Pages workflow (`.github/workflows/deploy.yml`) verified on `main`
- [ ] Final documentation pass

## Phase 6 — NeuroLab labs (later iterations)

- [ ] `machine-learning/`: regression → classification → clustering
- [ ] `deep-learning/`: neural-networks → transformers
- [ ] `reinforcement-learning/`: q-learning → deep-q-learning
- [ ] Promote useful `experiments/` into labs

## Optional / future

- Consent-based local face profiles (opt-in, IndexedDB only)
- Additional YOLO models selectable in Settings
- Standalone lab pages built with the shared vision core
