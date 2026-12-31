# Computer Vision

Browser-based computer-vision labs built on the same runtime as AI Vision. Every piece of vision logic lives in Python (`python/neurolab/`) and runs locally in a Web Worker through Pyodide + OpenCV DNN (WebAssembly) — no frame ever leaves the browser.

## Labs

| Lab | Folder | Focus | Model / method (Python) |
|---|---|---|---|
| Face detection | [`face-detection/`](face-detection/README.md) | boxes, 5 key points, head orientation, tracking | YuNet (`cv2.FaceDetectorYN`) |
| Hand tracking | [`hand-tracking/`](hand-tracking/README.md) | 21 landmarks, handedness, finger count, 7 gestures | MediaPipe Palm + Hand Pose (OpenCV DNN) + Python gesture rules |
| Object detection | [`object-detection/`](object-detection/README.md) | 80 COCO classes, confidence, NMS, tracking | NanoDet-m-plus 1.5× (OpenCV DNN) |
| Pose estimation | [`pose-estimation/`](pose-estimation/README.md) | 33 landmarks, skeleton, posture, multi-person | MediaPipe Person + Pose (OpenCV DNN) + Python posture rules |

## How the labs relate to AI Vision

The unified application lives at the repository root (`src/` for the React UI and JS bridge, `python/neurolab/` for the vision core). Every lab maps to the matching AI Vision view:

| Lab | AI Vision route |
|---|---|
| `face-detection/` | `#/face` |
| `hand-tracking/` | `#/hand` |
| `object-detection/` | `#/object` |
| `pose-estimation/` | `#/pose` |

## Shared building blocks

| Module | Role |
|---|---|
| `python/neurolab/pipeline.py` | runs the requested pipelines on a decoded frame, owns trackers and the gesture smoother |
| `python/neurolab/face.py`, `palm.py`, `handpose.py`, `persondet.py`, `pose.py`, `objects.py` | one OpenCV DNN detector per model |
| `python/neurolab/gestures.py`, `posture.py` | finger/gesture rules, posture heuristics |
| `python/neurolab/tracker.py` | greedy IoU + center-distance association, stable IDs, velocity |
| `src/vision/workers/pyodide-worker.ts` | boots Pyodide + OpenCV, loads models and `neurolab.zip`, runs `process_frame()` |
| `src/vision/vision-engine.ts` | frame loop, per-module scheduling, live statistics |
| `src/vision/camera.ts` | getUserMedia, device selection, permission/disconnect errors |
| `src/vision/renderer.ts` | canvas overlay: boxes, landmarks, skeletons, labels, mirroring |

## Learning path

1. **Foundations** — frames, pixels, color spaces, confidence thresholds, IoU and NMS.
2. **Hands first** — 21 landmarks are easy to visualize and lead naturally to finger counting and gestures.
3. **Faces** — key points, orientation, tracking across frames.
4. **Objects** — CNN inference in Python, tensors, post-processing.
5. **Pose** — skeleton topology, joint geometry, posture heuristics.
6. **Unified engine** — scheduling several models in one Python worker without blocking the UI.

See the root [README](../README.md), [python/README.md](../python/README.md) and [docs/architecture.md](../docs/architecture.md) for the full picture.
