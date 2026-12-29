# Models and Credits

All AI models and runtime libraries are hosted locally and version-pinned. Nothing is fetched from third-party servers at runtime.

## AI models

| Model | Used for | File | Source | Version | Size (bytes) | SHA-256 | License |
| --- | --- | --- | --- | --- | ---: | --- | --- |
| MediaPipe Hand Landmarker (float16) | Hand landmarks, handedness | `public/models/hand_landmarker.task` | `storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/` | 1 | 7,819,105 | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` | Apache-2.0 |
| MediaPipe Face Landmarker (float16) | 478 landmarks, head geometry | `public/models/face_landmarker.task` | `storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/` | 1 | 3,758,596 | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` | Apache-2.0 |
| MediaPipe BlazeFace short-range (float16) | Face boxes + confidence scores | `public/models/blaze_face_short_range.tflite` | `storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/` | 1 | 229,746 | `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f` | Apache-2.0 |
| MediaPipe Pose Landmarker Lite (float16) | Body pose, 33 landmarks | `public/models/pose_landmarker_lite.task` | `storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/` | 1 | 5,777,746 | `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a` | Apache-2.0 |
| YOLOX-Tiny (ONNX) | 80-class COCO object detection | `public/models/yolox_tiny.onnx` | `github.com/Megvii-BaseDetection/YOLOX/releases/tag/0.1.1rc0` | 0.1.1rc0 | 20,219,662 | `427cc366d34e27ff7a03e2899b5e3671425c262ea2291f88bb942bc1cc70b0f7` | Apache-2.0 |

Notes:

- MediaPipe models: © Google LLC, licensed under the Apache License 2.0.
- YOLOX: © Megvii Technology, licensed under the Apache License 2.0. YOLOX is used instead of Ultralytics YOLO (AGPL-3.0) to keep the project license-friendly.
- The official `yolox_tiny.onnx` (0.1.1rc0) export outputs raw head tensors (`float32[1, 3549, 85]`: `tx, ty, tw, th` in grid units, then sigmoid-activated objectness and 80 class scores) without decoded boxes. The app decodes them in `src/vision/workers/object-worker.ts` (`center = (t + grid) × stride`, `size = exp(t) × stride`) and applies class-wise NMS.
- Gesture recognition is a geometric rule-based classifier implemented in this repository on top of hand landmarks; it uses no additional model.
- Full model download URLs, the YOLOX tensor contract and refresh instructions live in [`public/models/README.md`](../public/models/README.md).

## Runtime libraries (vendored assets in `public/vendor/`)

| Library | Version | Role | Vendored files | License |
| --- | --- | --- | --- | --- |
| `@mediapipe/tasks-vision` | 1.5.0 | Face, hand and pose landmarkers (WASM + JS) | `vendor/mediapipe/vision_wasm_internal.{js,wasm}`, `LICENSE` | Apache-2.0 |
| `onnxruntime-web` | 1.31.1 | YOLOX inference in a Web Worker (WebGPU → WASM fallback) | `vendor/ort/ort-wasm-simd-threaded.jsep.{mjs,wasm}` | MIT |

Sizes and SHA-256 hashes of the vendored runtime files are recorded in [`public/vendor/README.md`](../public/vendor/README.md). Exact package versions are pinned in `package.json` and `package-lock.json`.

## Application dependencies

| Library | Role | License |
| --- | --- | --- |
| React / React DOM | UI | MIT |
| react-router-dom | Hash-based navigation | MIT |
| lucide-react | Icons (tree-shaken SVG components) | ISC |
| @fontsource-variable/inter, @fontsource-variable/space-grotesk | Locally bundled variable fonts (no CDN) | SIL OFL 1.1 |
| Vite, TypeScript, ESLint and plugins | Build and tooling (dev only) | MIT / BSD-2-Clause |

## How assets are refreshed

1. Pin the npm package versions (`npm install @mediapipe/tasks-vision onnxruntime-web`).
2. Copy the WASM runtime files from the installed packages into `public/vendor/` (see `public/vendor/README.md`).
3. Download the pinned model files into `public/models/` from the URLs above and record their SHA-256 hashes in `public/models/README.md`.
4. Verify every model's license and update this file.
