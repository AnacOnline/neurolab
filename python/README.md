# Python vision core (`neurolab`)

All computer-vision logic of AI Vision lives in this package:

- model loading and inference with **OpenCV DNN** (`cv2.dnn`, `cv2.FaceDetectorYN`),
- image preprocessing (letterboxing, crops, normalisation, JPEG decoding),
- multi-object tracking (IoU + center-distance association, smoothing, velocity),
- finger counting and gesture classification with majority-vote smoothing,
- posture classification and head-orientation heuristics,
- coordinate scaling back to the original camera frame.

The React/TypeScript layer only captures webcam frames, sends thresholds and
draws overlays; it never runs a model itself.

## How it runs in the browser (no server)

At runtime the code is executed **inside the page** by
[Pyodide](https://pyodide.org) (CPython compiled to WebAssembly) in a module
Web Worker:

```text
public/vendor/pyodide/      Pyodide 314.0.8 · Python 3.14.2 · OpenCV 4.11.0 · NumPy 2.4.6
public/python/neurolab.zip  this folder, packed by `npm run export:python`
public/models/*.onnx        six OpenCV Zoo ONNX models
```

`src/vision/workers/pyodide-worker.ts` boots Pyodide, loads the OpenCV and
NumPy wheels from `public/vendor/pyodide/`, extracts `neurolab.zip` into `/lib`
and copies the ONNX models into `/models`, then calls the two functions of
`neurolab.api`.

## Package layout

| File | Role |
| --- | --- |
| `api.py` | JavaScript-facing bridge: `initialize(models_dir, model_files_json)` and `process_frame(jpeg_bytes, meta_json)` → JSON strings; `reset(names_json)` |
| `pipeline.py` | `VisionPipeline`: runs the requested pipelines on a decoded JPEG frame, owns trackers and the gesture smoother |
| `face.py` | YuNet (`cv2.FaceDetectorYN`): boxes, scores, 5 key points, yaw/pitch/roll + orientation |
| `palm.py`, `handpose.py` | MediaPipe palm detector and hand pose estimator (OpenCV DNN) → hand box, 21 landmarks, handedness, score |
| `gestures.py` | Finger-extension rules, 7 gesture labels, `GestureSmoother` (window 5 per track ID) |
| `persondet.py`, `pose.py` | MediaPipe person detector + pose estimator (OpenCV DNN) → 33 landmarks with visibility, score |
| `posture.py` | Standing / sitting / lying / crouching / arms raised / hand raised heuristics |
| `objects.py` | NanoDet-m-plus 1.5× decode (strides 8/16/32), class-wise NMS, 80 COCO classes |
| `tracker.py` | Greedy IoU + center-distance tracker: IDs, box blending, velocity EMA, miss handling |
| `anchors_palm.py`, `anchors_person.py` | SSD anchor tables extracted from the OpenCV Zoo references |

## Frame contract

Input (`process_frame`):

```json
{
  "videoWidth": 1280,
  "videoHeight": 720,
  "modules": ["face", "hand", "object", "pose"],
  "config": {
    "face": { "threshold": 0.5 },
    "hand": { "threshold": 0.5 },
    "object": { "threshold": 0.35, "nmsIou": 0.45 },
    "pose": { "threshold": 0.5 },
    "gesture": { "enabled": true },
    "reset": ["face"]
  }
}
```

`jpeg_bytes` is a JPEG of the camera frame scaled to at most 640 px on its
longest side; `meta_json` is the object above. `reset` clears trackers and/or
the gesture smoother (`"all"` or pipeline names) before running the frame.

Output:

```json
{
  "results": { "face": [], "hand": [], "object": [], "pose": [] },
  "errors": {},
  "timings": { "face": 180.2, "hand": 610.4, "gesture": 0.05 }
}
```

Coordinates are in original video pixels; each result already carries its
tracker `id` and `velocity`. Per-pipeline exceptions are isolated in `errors` so
the other modules keep running. Latencies are measured in Python with
`time.perf_counter()`.

## Development workflow

```bash
npm run export:python    # python/neurolab/*.py → public/python/neurolab.zip
npm run dev              # runs export:python automatically (predev)
npm run build            # runs export:python automatically (prebuild)
```

`public/python/neurolab.zip` is committed so the static site and `npm run
preview` work without running the script first. Re-run `npm run export:python`
after every change in this folder (the archive writer is deterministic:
fixed timestamps, sorted entries).

The Python package has no third-party dependency besides `numpy` and `opencv-python`
(both provided by Pyodide wheels). TensorFlow/MediaPipe Python cannot run under
Pyodide WebAssembly, so v2 uses OpenCV DNN ports of the MediaPipe / YuNet /
NanoDet ONNX models from the OpenCV Zoo with identical model files.
