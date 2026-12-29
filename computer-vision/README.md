# Computer Vision

Browser-based computer-vision labs built on the same runtime as AI Vision. Every model runs locally through WebAssembly/WebGPU — no frame ever leaves the browser.

## Labs

| Lab | Folder | Focus | Model / method |
|---|---|---|---|
| Face detection | [`face-detection/`](face-detection/README.md) | boxes, 478 landmarks, head orientation, tracking | MediaPipe Face Landmarker |
| Hand tracking | [`hand-tracking/`](hand-tracking/README.md) | 21 landmarks, handedness, finger count, 7 gestures | MediaPipe Hand Landmarker + gesture rules |
| Object detection | [`object-detection/`](object-detection/README.md) | 80 COCO classes, confidence, NMS, tracking | YOLOX-Tiny (ONNX Runtime Web) |
| Pose estimation | [`pose-estimation/`](pose-estimation/README.md) | 33 landmarks, skeleton, posture, multi-person | MediaPipe Pose Landmarker |

## How the labs relate to AI Vision

The unified application lives at the repository root (`src/`). Its vision core (`src/vision/`) is framework-agnostic, so every lab reuses the same camera, renderer, tracker, detector and performance modules instead of duplicating them.

Each lab folder documents the concepts and experiments for one module and maps to the matching AI Vision view:

| Lab | AI Vision route |
|---|---|
| `face-detection/` | `#/face` |
| `hand-tracking/` | `#/hand` |
| `object-detection/` | `#/object` |
| `pose-estimation/` | `#/pose` |

## Shared building blocks (reused everywhere)

| Module | Role |
|---|---|
| `camera.ts` | getUserMedia, device selection, permission/disconnect errors |
| `vision-engine.ts` | frame loop, per-detector scheduling, live statistics |
| `detectors/*` | one class per model exposing `init()` / `detect()` / `close()` |
| `tracker.ts` | IoU + centroid association, stable IDs, velocity |
| `renderer.ts` | canvas overlay: boxes, landmarks, skeletons, labels |
| `performance.ts` | FPS, latency EMA, inference frequency |
| `storage.ts` | localStorage settings + IndexedDB helpers |

## Learning path

1. **Foundations** — frames, pixels, color spaces, confidence thresholds, IoU and NMS.
2. **Hands first** — 21 landmarks are easy to visualize and lead naturally to finger counting and gestures.
3. **Faces** — landmarks, orientation, tracking across frames.
4. **Objects** — CNN inference in a Web Worker, tensors, post-processing.
5. **Pose** — skeleton topology, joint geometry, posture heuristics.
6. **Unified engine** — scheduling several models without blocking the UI.

See the root [README](../README.md) and [docs/architecture.md](../docs/architecture.md) for the full picture.
