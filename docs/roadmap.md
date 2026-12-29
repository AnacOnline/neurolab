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
- [x] Vision engine core: loop, detector contract, scheduler, settings store, performance meter
- [x] Renderer: boxes, labels, landmarks, skeletons, mirroring

## Phase 3 — Detection modules

- [x] Hand detection (21 landmarks, handedness, finger count) + gesture recognition (7 gestures)
- [x] Face detection (multi-face, 478 landmarks, orientation, tracking)
- [x] Object detection (YOLOX-Tiny in a Web Worker via ONNX Runtime Web, WebGPU → WASM fallback)
- [x] Pose detection (33 landmarks, skeleton, posture, multi-person)
- [x] Real-time tracking with stable IDs across frames

## Phase 4 — Unified workspace and views

- [x] Independent module toggles without restarting the camera
- [x] Live Vision workspace: stage, overlay, camera controls, fullscreen, FPS/latency
- [x] Dashboard, Face, Hand, Object and Pose views with live detection information panel
- [x] Settings: themes, colors, overlays, thresholds, detection frequency, reset
- [x] About page with privacy statement, model credits and tech stack

## Phase 5 — Quality and deployment

- [x] Performance pass: per-module scheduling, 416 letterbox, GPU/WebGPU → CPU/WASM fallbacks, measured FPS/latency
- [x] End-to-end smoke test of the production build (`npm run preview`): all 8 routes, dark/light theme,
      camera gate states, face/hand/gesture/object/pose inference on a synthetic MediaStream, object WebGPU and
      forced WASM paths, live module toggles, settings persistence and reset
- [x] GitHub Pages workflow (`.github/workflows/deploy.yml`) added
- [x] Final documentation pass
- [ ] Cross-browser checks (Chrome, Edge, Firefox, Safari)
- [ ] Real webcam check on physical devices (permission prompt, device switch, disconnect)
- [ ] First GitHub Pages deployment verified on `main` after merge (Source = GitHub Actions)

## Phase 6 — NeuroLab labs (later iterations)

- [ ] `machine-learning/`: regression → classification → clustering
- [ ] `deep-learning/`: neural-networks → transformers
- [ ] `reinforcement-learning/`: q-learning → deep-q-learning
- [ ] Promote useful `experiments/` into labs

## Optional / future

- [ ] Consent-based local face profiles (opt-in, IndexedDB only)
- [ ] Additional YOLO models selectable in Settings
- [ ] Standalone lab pages built with the shared vision core
- [ ] Automated tests (unit tests for geometry, tracker, gesture rules and YOLOX decode; Playwright smoke test)
