# Pose Estimation

Estimate human body pose from the webcam: 33 body landmarks per person, skeleton rendering, basic body-position recognition and multi-person support.

## What you get in AI Vision (`#/pose`)

- Body landmarks and a full skeleton overlay (torso, arms, legs, head).
- Multiple people tracked independently (up to 4 poses by default).
- Basic posture label per person: `Standing`, `Sitting`, `Lying`, `Crouching`, `Arms raised`, `Hand raised` or `Unknown`.
- Stable tracking IDs and live people count.

## How it works

1. **Models** — two OpenCV DNN models run in Python:
   - MediaPipe Person Detection (`person_detection_mediapipe_2023mar.onnx`) proposes person boxes from a 224×224 input (SSD anchors from `anchors_person.py`, score threshold = user threshold).
   - MediaPipe Pose Estimation (`pose_estimation_mediapipe_2023mar.onnx`) runs on a 256×256 crop around each person box and returns 33 landmarks `(x, y, z, visibility, presence)` with a pose confidence score.
2. **Landmarks** — 33 points per pose covering head, shoulders, elbows, wrists, hips, knees, ankles and feet, each with a visibility score. The overlay box is derived from the visible landmarks (at least 5 visible, 4% padding) and the pose confidence becomes the detection score. People with fewer than 5 visible landmarks are dropped.
3. **Skeleton** — the renderer draws the standard pose connection groups: face, torso, left arm, right arm, left leg, right leg.
4. **Posture heuristics** (`python/neurolab/posture.py`, ported 1:1 from v1) — joint geometry with visibility guards:
   - `Lying` — shoulders and hips are close to the same height.
   - `Sitting` — hips and knees roughly level while the torso stays upright.
   - `Crouching` — knees bent sharply and hips close to ankle height.
   - `Arms raised` / `Hand raised` — wrists above shoulders or head.
   - `Standing` — upright torso with extended legs as the fallback.
5. **Tracking** — the shared Python `Tracker` assigns stable IDs, smoothed boxes and velocity per person.

## Landmark map

`0` nose · `1–6` eyes/ears · `7–8` ears · `9–10` mouth · `11–12` shoulders · `13–14` elbows · `15–16` wrists · `17–22` pinky/index/thumb · `23–24` hips · `25–26` knees · `27–28` ankles · `29–32` heels/feet.

## Experiments

- Visualize per-landmark visibility to understand occlusion.
- Add joint-angle measurements (elbow, knee, hip).
- Detect waving or jumping as sequences over time.
- Count repetitions (squats, push-ups) with a simple state machine.

## Models

| File | Source | License |
|---|---|---|
| `public/models/person_detection_mediapipe_2023mar.onnx` | `github.com/opencv/opencv_zoo/raw/main/models/person_detection_mediapipe/person_detection_mediapipe_2023mar.onnx` | Apache-2.0 (MediaPipe, Google LLC) |
| `public/models/pose_estimation_mediapipe_2023mar.onnx` | `github.com/opencv/opencv_zoo/raw/main/models/pose_estimation_mediapipe/pose_estimation_mediapipe_2023mar.onnx` | Apache-2.0 (MediaPipe, Google LLC) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/pose`).
- Python implementation: `python/neurolab/persondet.py`, `pose.py`, `posture.py`.
- Standalone lab scripts: planned.

See also: [face-detection](../face-detection/README.md) · [hand-tracking](../hand-tracking/README.md) · [CV overview](../README.md)
