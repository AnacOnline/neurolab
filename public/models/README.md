# Local AI models

These files are served as static assets by the AI Vision app and loaded into
Pyodide's virtual filesystem from the same origin at runtime, then executed by
the Python package `python/neurolab` with OpenCV DNN. No model is fetched from a
third-party server while the app is running. All files are version-pinned;
verify a download with `Get-FileHash <file> -Algorithm SHA256` (PowerShell) or
`sha256sum <file>`.

| File | Model | Source | Size (bytes) | SHA-256 | License |
| --- | --- | --- | ---: | --- | --- |
| `face_detection_yunet_2023mar.onnx` | YuNet face detector (2023mar) | `https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx` | 232,589 | `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` | MIT |
| `palm_detection_mediapipe_2023feb.onnx` | MediaPipe Palm Detection (2023feb) | `https://github.com/opencv/opencv_zoo/raw/main/models/palm_detection_mediapipe/palm_detection_mediapipe_2023feb.onnx` | 3,905,734 | `78ff51c38496b7fc8b8ebdb6cc8c1abb02fa6c38427c6848254cdaba57fcce7c` | Apache-2.0 |
| `handpose_estimation_mediapipe_2023feb.onnx` | MediaPipe Hand Pose (2023feb) | `https://github.com/opencv/opencv_zoo/raw/main/models/handpose_estimation_mediapipe/handpose_estimation_mediapipe_2023feb.onnx` | 4,099,621 | `db0898ae717b76b075d9bf563af315b29562e11f8df5027a1ef07b02bef6d81c` | Apache-2.0 |
| `person_detection_mediapipe_2023mar.onnx` | MediaPipe Person Detection (2023mar) | `https://github.com/opencv/opencv_zoo/raw/main/models/person_detection_mediapipe/person_detection_mediapipe_2023mar.onnx` | 11,990,159 | `47fd5599d6fa17608f03e0eb0ae230baa6e597d7e8a2c8199fe00abea55a701f` | Apache-2.0 |
| `pose_estimation_mediapipe_2023mar.onnx` | MediaPipe Pose Estimation (2023mar) | `https://github.com/opencv/opencv_zoo/raw/main/models/pose_estimation_mediapipe/pose_estimation_mediapipe_2023mar.onnx` | 5,557,238 | `9d89c599319a18fb7d2e28451a883476164543182bafca5f09eb2cf767ed2f3f` | Apache-2.0 |
| `object_detection_nanodet_2022nov.onnx` | NanoDet-m-plus 1.5× 416 (COCO 80 classes, 2022nov) | `https://github.com/opencv/opencv_zoo/raw/main/models/object_detection_nanodet/object_detection_nanodet_2022nov.onnx` | 3,800,954 | `4b82da9944b88577175ee23a459dce2e26e6e4be573def65b1055dc2d9720186` | Apache-2.0 |

All six files come from the [OpenCV Zoo](https://github.com/opencv/opencv_zoo)
model zoo (fp32 variants; int8 variants were tested and rejected as slower and
less accurate under WebAssembly). Total size: about 28 MB.

## How each model is used (Python, `python/neurolab/`)

| Module | Files | Pipeline |
| --- | --- | --- |
| Face | `face_detection_yunet_2023mar.onnx` | `cv2.FaceDetectorYN` on a frame downscaled to at most 480 px; returns box, score, 5 key points (eyes, nose, mouth corners) and a heuristic orientation. `face.py` |
| Hand | `palm_detection_mediapipe_2023feb.onnx` → `handpose_estimation_mediapipe_2023feb.onnx` | Palm detector proposes hand boxes (threshold − 0.1), hand pose model returns 21 landmarks, handedness and confidence. `palm.py`, `handpose.py`, `pipeline.py` |
| Gesture | no model file | Geometric rules on the 21 hand landmarks, majority-smoothed over 5 samples per tracked hand. `gestures.py` |
| Pose | `person_detection_mediapipe_2023mar.onnx` → `pose_estimation_mediapipe_2023mar.onnx` | Person detector proposes up to 4 boxes, pose model returns 33 landmarks with visibility; posture heuristics in `posture.py`. `persondet.py`, `pose.py` |
| Object | `object_detection_nanodet_2022nov.onnx` | Letterbox RGB 416×416, zero padding, ImageNet mean/std, 3 stride heads (8/16/32) decoded in `objects.py`, class-wise NMS. |

## Model I/O contracts

- **YuNet** — dynamic input `(H, W)` with `FaceDetectorYN.create(model, "", (w, h), 0.05, 0.3, 5000)` and
  `setInputSize` when the frame size changes. Output rows: `[x, y, w, h, 5 × (x, y), score]`.
- **MediaPipe palm** — fixed 192×192 input; output rows: `[x1, y1, x2, y2, 7 × (x, y), score]`.
  Anchor centres come from `anchors_palm.py` (2016 anchors).
- **MediaPipe hand pose** — 224×224 hand crop; returns 21 landmarks `(x, y, z)`, world landmarks,
  handedness and confidence.
- **MediaPipe person** — fixed 224×224 input; output rows: `[x1, y1, x2, y2, 4 × (x, y), score]`
  with 2254 anchors from `anchors_person.py`.
- **MediaPipe pose** — 256×256 person crop; returns 33 landmarks `(x, y, z, visibility, presence)`
  and a pose confidence score.
- **NanoDet** — input `images` `float32[1, 3, 416, 416]`, RGB, `(x/255 − mean) / std`, letterboxed
  at the top-left with zero padding. Six output tensors alternate class scores and box predictions
  for strides 8, 16 and 32 (52×52 + 26×26 + 13×13 = 3549 anchors × 80 classes). Decode and NMS:
  `python/neurolab/objects.py`.

## Refreshing a model

1. Pick a specific upstream version and download it from the OpenCV Zoo.
2. Compute its SHA-256 hash and size.
3. Update this table, `src/vision/models.ts`, `python/neurolab/pipeline.py` (`MODEL_FILES`) and
   `docs/models-and-credits.md`.
4. Re-run `npm run build` and confirm the module loads in the browser.
