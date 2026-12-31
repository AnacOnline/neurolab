# Face Detection

Detect one or more faces in a live webcam stream, draw their bounding boxes and facial key points, follow each face with a stable ID, and estimate basic head orientation.

## What you get in AI Vision (`#/face`)

- Multi-face detection (up to 5 faces by default).
- Bounding box with real confidence score.
- 5 key points per face (eyes, nose tip, mouth corners) drawn with eye/mouth connecting lines, with the option to toggle landmarks and boxes.
- Stable tracking ID per face across frames.
- Head orientation estimate: `Left` / `Right` / `Up` / `Down` / `Forward` built from key-point geometry (eye line, nose position).

## How it works

1. **Model** — YuNet (`face_detection_yunet_2023mar.onnx`, OpenCV Zoo, MIT) run in Python via `cv2.FaceDetectorYN` (`python/neurolab/face.py`). The decoded frame is downscaled to at most 480 px on its longest side before inference; coordinates are scaled back to the original video pixels.
2. **Output** — the detector returns each face as `[x, y, w, h, 5 × (x, y), score]`: box, 5 key points and a real confidence score. The detector runs with a low internal score floor (0.05) and the user threshold is applied in Python.
3. **Orientation** — yaw from the nose tip offset relative to the eye-line midpoint, roll from the eye-line angle, pitch from the nose-to-eye vs face-box geometry; beyond ±18° yaw / ±14° pitch the label switches to `Left`/`Right`/`Up`/`Down`, otherwise `Forward`.
4. **Tracking** — the shared Python `Tracker` (`python/neurolab/tracker.py`) assigns IDs by IoU/center-distance association, keeping IDs stable when detection flickers.

## Concepts to explore

- Normalized vs pixel coordinates; mapping video coordinates onto the overlay canvas.
- Confidence thresholds and their effect on missed vs false detections.
- Key-point topology: eyes, nose, mouth corners; how a 5-point detector differs from a dense landmark mesh.
- Why tracking is separate from detection.

## Experiments

- Compare threshold values (`0.3`–`0.9`) on the same scene.
- Add yaw/pitch/roll readouts under the face box.
- Compare YuNet (5 key points) with a dense-mesh face landmark model.
- Consent-based local face profiles (optional, future): an opt-in embedding stored only in IndexedDB. Not implemented yet.

## Model

| File | Source | License |
|---|---|---|
| `public/models/face_detection_yunet_2023mar.onnx` | `github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx` | MIT (OpenCV Zoo) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/face`).
- Python implementation: `python/neurolab/face.py`.
- Standalone lab scripts: planned.

See also: [hand-tracking](../hand-tracking/README.md) · [pose-estimation](../pose-estimation/README.md) · [CV overview](../README.md)
