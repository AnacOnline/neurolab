# Object Detection

Detect common objects from the 80 COCO classes in a live webcam stream using a YOLO-family model running locally through ONNX Runtime Web.

## What you get in AI Vision (`#/object`)

- Bounding boxes with class name, confidence score and tracking ID for every detection.
- A distinct color per module (customizable in Settings) and readable labels.
- Live object count and detected category list.
- Adjustable confidence threshold and NMS IoU threshold.

## How it works

1. **Model** — YOLOX-Tiny (official ONNX release, Apache-2.0) with a 416×416 input and 80 COCO classes. YOLOX is the anchor-free YOLO family from Megvii, chosen for its permissive license and small browser-friendly footprint.
2. **Preprocessing** — the current video frame is drawn letterboxed into a 416×416 `OffscreenCanvas` on the main thread, transferred as an `ImageBitmap` to a dedicated **Web Worker**, converted to a normalized `float32` NCHW tensor.
3. **Inference** — ONNX Runtime Web inside the worker. WebGPU is requested first; if unavailable or failing, the WASM SIMD backend is used (single-threaded, because static hosts do not send COOP/COEP headers).
4. **Post-processing** — the raw output `[1, 3549, 85]` (cx, cy, w, h, objectness, 80 class scores) is decoded, scored and filtered with class-wise non-maximum suppression. Boxes are mapped back to video pixel coordinates.
5. **Tracking** — the shared `Tracker` assigns stable IDs and estimates movement so the same bottle keeps its ID between frames.

## COCO classes

The model recognizes 80 everyday categories including `person`, `cell phone`, `laptop`, `keyboard`, `mouse`, `bottle`, `cup`, `chair`, `dining table`, `book`, `car`, `bus`, `bicycle`, `dog`, `cat`, `bird` and more.

## Why a Web Worker?

ONNX inference can take tens of milliseconds. Running it off the main thread keeps the camera preview smooth and lets the canvas render at display refresh rate while inference runs at its own pace.

## Experiments

- Compare latency between WebGPU and WASM backends in the dashboard.
- Tune confidence (0.25 → 0.7) and NMS IoU thresholds.
- Visualize the letterbox mapping to verify boxes stay aligned.
- Add a second YOLO model and compare speed vs accuracy.

## Model

| File | Source | License |
|---|---|---|
| `public/models/yolox_tiny.onnx` | `github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_tiny.onnx` | Apache-2.0 (Megvii YOLOX) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/object`).
- Standalone experiment scripts: planned.

See also: [hand-tracking](../hand-tracking/README.md) · [pose-estimation](../pose-estimation/README.md) · [CV overview](../README.md)
