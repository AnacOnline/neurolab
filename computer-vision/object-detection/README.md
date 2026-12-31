# Object Detection

Detect common objects from the 80 COCO classes in a live webcam stream using NanoDet running locally in Python with OpenCV DNN.

## What you get in AI Vision (`#/object`)

- Bounding boxes with class name, confidence score and tracking ID for every detection.
- A distinct color per module (customizable in Settings) and readable labels.
- Live object count and detected category list.
- Adjustable confidence threshold and NMS IoU threshold.

## How it works

1. **Model** — NanoDet-m-plus 1.5× (`object_detection_nanodet_2022nov.onnx`, OpenCV Zoo, Apache-2.0): anchor-free, 416×416 input, 80 COCO classes. The 1.5× variant was chosen for its small footprint and good accuracy under WebAssembly.
2. **Frame transport** — the main thread sends the frame as an `ImageBitmap` to a module **Web Worker**; the worker scales it to at most 640 px on its longest side and encodes a JPEG (q 0.85) on an `OffscreenCanvas`, then hands the bytes to Python.
3. **Preprocessing (Python)** — OpenCV decodes the JPEG, resizes the frame letterboxed into a 416×416 canvas with the top-left aligned, pads the remainder with zeros, converts BGR → RGB and normalizes with ImageNet mean/std into a `float32[1, 3, 416, 416]` tensor (`python/neurolab/objects.py`).
4. **Inference** — `cv2.dnn` inside Pyodide (single-threaded WebAssembly, because static hosts do not send COOP/COEP headers).
5. **Post-processing** — six output tensors (class scores and box predictions for strides 8, 16 and 32; 52×52 + 26×26 + 13×13 = 3549 anchors) are decoded with the NanoDet distribution focal loss integral, filtered by the confidence threshold, kept up to 60 detections and reduced with class-wise greedy NMS. Boxes are mapped back to video pixel coordinates.
6. **Tracking** — the shared Python `Tracker` assigns stable IDs, blended boxes and velocity EMA so the same bottle keeps its ID between frames.

## COCO classes

The model recognizes 80 everyday categories including `person`, `cell phone`, `laptop`, `keyboard`, `mouse`, `bottle`, `cup`, `chair`, `dining table`, `book`, `car`, `bus`, `bicycle`, `dog`, `cat`, `bird` and more.

## Why a Web Worker?

Python/OpenCV inference takes hundreds of milliseconds under WebAssembly. Running it off the main thread keeps the camera preview smooth and lets the canvas render at display refresh rate while inference runs at its own pace.

## Experiments

- Compare latency between frame sizes (480 / 640 / 960 px max side) in the dashboard.
- Tune confidence (0.25 → 0.7) and NMS IoU thresholds.
- Visualize the letterbox mapping to verify boxes stay aligned.
- Try another OpenCV Zoo detector (e.g. YOLOX or YOLOv8 exported to ONNX) and compare speed vs accuracy.

## Model

| File | Source | License |
|---|---|---|
| `public/models/object_detection_nanodet_2022nov.onnx` | `github.com/opencv/opencv_zoo/raw/main/models/object_detection_nanodet/object_detection_nanodet_2022nov.onnx` | Apache-2.0 (NanoDet, Megvii Technology) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/object`).
- Python implementation: `python/neurolab/objects.py`.
- Standalone lab scripts: planned.

See also: [hand-tracking](../hand-tracking/README.md) · [pose-estimation](../pose-estimation/README.md) · [CV overview](../README.md)
