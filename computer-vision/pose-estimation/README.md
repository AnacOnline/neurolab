# Pose Estimation

Estimate human body pose from the webcam: 33 body landmarks per person, skeleton rendering, basic body-position recognition and multi-person support when the model allows it.

## What you get in AI Vision (`#/pose`)

- Body landmarks and a full skeleton overlay (torso, arms, legs, head).
- Multiple people tracked independently (up to 4 poses by default).
- Basic posture label per person: `Standing`, `Sitting`, `Lying`, `Crouching`, `Arms raised`, `Hand raised` or `Unknown`.
- Stable tracking IDs and live people count.

## How it works

1. **Model** — MediaPipe `PoseLandmarker` (`pose_landmarker_lite.task`, float16, ~5.8 MB, Apache-2.0), video mode with `numPoses` enabled for multiple people.
2. **Landmarks** — 33 points per pose covering head, shoulders, elbows, wrists, hips, knees, ankles and feet, each with a visibility score.
3. **Skeleton** — the renderer draws the standard pose connection groups: face, torso, left arm, right arm, left leg, right leg.
4. **Posture heuristics** — joint geometry with visibility guards:
   - `Lying` — shoulders and hips are close to the same height.
   - `Sitting` — hips and knees roughly level while the torso stays upright.
   - `Crouching` — knees bent sharply and hips close to ankle height.
   - `Arms raised` / `Hand raised` — wrists above shoulders or head.
   - `Standing` — upright torso with extended legs as the fallback.

## Landmark map

`0` nose · `1–6` eyes/ears · `7–8` ears · `9–10` mouth · `11–12` shoulders · `13–14` elbows · `15–16` wrists · `17–22` pinky/index/thumb · `23–24` hips · `25–26` knees · `27–28` ankles · `29–32` heels/feet.

## Experiments

- Visualize per-landmark visibility to understand occlusion.
- Add joint-angle measurements (elbow, knee, hip).
- Detect waving or jumping as sequences over time.
- Count repetitions (squats, push-ups) with a simple state machine.

## Model

| File | Source | License |
|---|---|---|
| `public/models/pose_landmarker_lite.task` | `storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task` | Apache-2.0 (MediaPipe) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/pose`).
- Standalone experiment scripts: planned.

See also: [face-detection](../face-detection/README.md) · [hand-tracking](../hand-tracking/README.md) · [CV overview](../README.md)
