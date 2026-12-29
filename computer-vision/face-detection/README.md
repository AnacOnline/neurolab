# Face Detection

Detect one or more faces in a live webcam stream, draw their bounding boxes and facial landmarks, follow each face with a stable ID, and estimate basic head orientation.

## What you get in AI Vision (`#/face`)

- Multi-face detection (up to 5 faces by default).
- Bounding box derived from the landmark mesh, drawn with confidence.
- 478 facial landmarks, with the option to toggle landmarks and boxes.
- Stable tracking ID per face across frames.
- Head orientation estimate: `Left` / `Right` / `Up` / `Down` / `Forward` built from landmark geometry (eye line, nose position, face proportions).

## How it works

1. **Model** — MediaPipe `FaceLandmarker` (`face_landmarker.task`, float16, ~3.6 MB, Apache-2.0). In video mode it runs a BlazeFace-style detector internally and returns a 478-point mesh per face in normalized image coordinates.
2. **Boxes** — the bounding box is computed from the mesh extents, so detection and landmarks always agree.
3. **Orientation** — yaw from the nose tip offset relative to the eye-line midpoint, roll from the eye-line angle, pitch from nose-to-eye vs nose-to-chin ratios.
4. **Tracking** — the shared `Tracker` assigns IDs by IoU/centroid association, keeping IDs stable when detection flickers.

## Concepts to explore

- Normalized vs pixel coordinates; mapping video coordinates onto the overlay canvas.
- Confidence thresholds and their effect on missed vs false detections.
- Landmark topology: face oval, eyes, eyebrows, lips, irises.
- Why tracking is separate from detection.

## Experiments

- Compare threshold values (`0.3`–`0.9`) on the same scene.
- Visualize yaw/pitch/roll numbers under the face box.
- Add landmark subsets (face oval only, eyes only).
- Consent-based local face profiles (optional, future): an opt-in embedding stored only in IndexedDB. Not implemented yet.

## Model

| File | Source | License |
|---|---|---|
| `public/models/face_landmarker.task` | `storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task` | Apache-2.0 (MediaPipe) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/face`).
- Standalone experiment scripts: planned.

See also: [hand-tracking](../hand-tracking/README.md) · [pose-estimation](../pose-estimation/README.md) · [CV overview](../README.md)
