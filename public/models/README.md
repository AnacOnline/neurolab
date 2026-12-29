# Local AI models

These files are served as static assets by the AI Vision app and are loaded from
the same origin at runtime. No model is fetched from a third-party server while
the app is running. All files are version-pinned; verify a download with
`Get-FileHash <file> -Algorithm SHA256` (PowerShell) or `sha256sum <file>`.

| File | Model | Source | Size (bytes) | SHA-256 | License |
| --- | --- | --- | ---: | --- | --- |
| `face_landmarker.task` | MediaPipe Face Landmarker (float16, v1) | `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task` | 3,758,596 | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` | Apache-2.0 |
| `blaze_face_short_range.tflite` | MediaPipe BlazeFace short-range (float16, v1) | `https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite` | 229,746 | `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f` | Apache-2.0 |
| `hand_landmarker.task` | MediaPipe Hand Landmarker (float16, v1) | `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` | 7,819,105 | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` | Apache-2.0 |
| `pose_landmarker_lite.task` | MediaPipe Pose Landmarker Lite (float16, v1) | `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task` | 5,777,746 | `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a` | Apache-2.0 |
| `yolox_tiny.onnx` | YOLOX-Tiny (0.1.1rc0, COCO 80 classes) | `https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_tiny.onnx` | 20,219,662 | `427cc366d34e27ff7a03e2899b5e3671425c262ea2291f88bb942bc1cc70b0f7` | Apache-2.0 |

## Why two face models?

`blaze_face_short_range.tflite` is a fast detector used only to obtain real face
detection boxes and confidence scores. `face_landmarker.task` produces the
478-point landmark mesh. Both MediaPipe models are lightweight and Apache-2.0.

## YOLOX-Tiny I/O contract

- Input tensor: `images`, `float32[1, 3, 416, 416]`, BGR channel order, raw 0–255 values
  (no `/255`), letterboxed top-left with gray padding value `114`.
- Output tensor: `output`, `float32[1, 3549, 85]` — the official export returns
  **raw head outputs** (no decoded boxes): `tx, ty, tw, th` in grid units, then an
  already sigmoid-activated objectness score and 80 COCO class scores.
- Rows are concatenated per stride: 52×52 at stride 8, 26×26 at stride 16, 13×13 at
  stride 32 (row-major within each grid).
- Decode per cell (`center = (t + grid) × stride`, `size = exp(t) × stride`), scaling to
  the source frame and class-wise NMS all happen in `src/vision/workers/object-worker.ts`.

## Gesture recognition

No model file: gestures are classified from hand landmarks by the geometric
rules in `src/vision/detectors/gesture-detector.ts`.

## Refreshing a model

1. Pick a specific upstream version and download it.
2. Compute its SHA-256 hash and size.
3. Update this table and `docs/models-and-credits.md`.
4. Run the app and confirm the module loads.
