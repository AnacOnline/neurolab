# Models and Credits

All AI models and runtime libraries are hosted locally and version-pinned. Nothing is fetched from third-party servers at runtime.

## AI models

| Model | Used for | File | Source | Version | License |
|---|---|---|---|---|---|
| MediaPipe Hand Landmarker (float16) | Hand landmarks, handedness | `public/models/hand_landmarker.task` | `storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/` | 1 | Apache-2.0 |
| MediaPipe Face Landmarker (float16) | Face detection, 478 landmarks | `public/models/face_landmarker.task` | `storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/` | 1 | Apache-2.0 |
| MediaPipe Pose Landmarker Lite (float16) | Body pose, 33 landmarks | `public/models/pose_landmarker_lite.task` | `storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/` | 1 | Apache-2.0 |
| YOLOX-Tiny (ONNX) | 80-class COCO object detection | `public/models/yolox_tiny.onnx` | `github.com/Megvii-BaseDetection/YOLOX/releases/tag/0.1.1rc0` | 0.1.1rc0 | Apache-2.0 |

Notes:

- MediaPipe models: © Google LLC, licensed under the Apache License 2.0.
- YOLOX: © Megvii Technology, licensed under the Apache License 2.0. YOLOX is used instead of Ultralytics YOLO (AGPL-3.0) to keep the project license-friendly.
- Gesture recognition is a geometric rule-based classifier implemented in this repository on top of hand landmarks; it uses no additional model.

## Runtime libraries (vendored assets in `public/vendor/`)

| Library | Role | License |
|---|---|---|
| MediaPipe Tasks Vision (`@mediapipe/tasks-vision`) | Face, hand and pose landmarkers (WASM + JS) | Apache-2.0 |
| ONNX Runtime Web (`onnxruntime-web`) | YOLOX inference in a Web Worker (WebGPU / WASM) | MIT |

Exact pinned versions are recorded in `package.json`, `package-lock.json` and `public/models/README.md`.

## Application dependencies

| Library | Role | License |
|---|---|---|
| React / React DOM | UI | MIT |
| react-router-dom | Hash-based navigation | MIT |
| Vite, TypeScript, ESLint and plugins | Build and tooling (dev only) | MIT / BSD-2-Clause |

## How assets are refreshed

1. Pin the npm package versions (`npm install @mediapipe/tasks-vision onnxruntime-web`).
2. Copy the WASM runtime files from the installed packages into `public/vendor/` (see `public/vendor/README.md`).
3. Download the pinned model files into `public/models/` from the URLs above and record their SHA-256 hashes in `public/models/README.md`.
4. Verify every model's license and update this file.
