# Hand Tracking & Gesture Recognition

Track up to two hands in real time, draw all 21 landmarks per hand, label left/right hand, count extended fingers and recognize seven everyday gestures.

## What you get in AI Vision (`#/hand`)

- Multiple hands (up to 2 by default), 21 landmarks each, with skeleton connections.
- Left / right hand labels.
- Finger count (0–5) with per-finger extended state.
- Gesture names, smoothed over recent frames to avoid flicker:
  `Open palm`, `Closed fist`, `Thumbs up`, `Thumbs down`, `Peace`, `Pointing`, `OK`.
- Stable hand tracking IDs via the shared tracker.

## How it works

1. **Models** — two OpenCV DNN models run in Python:
   - MediaPipe Palm Detection (`palm_detection_mediapipe_2023feb.onnx`) proposes hand boxes from a 192×192 input; the palm score threshold is the user threshold minus 0.1 (clamped 0.2–0.98) so the hand pose model gets a chance to confirm weak palms.
   - MediaPipe Hand Pose (`handpose_estimation_mediapipe_2023feb.onnx`) runs on a 224×224 crop rotated by the palm key points and returns 21 landmarks, handedness and confidence.
2. **Handedness** — the palm model outputs a handedness score (≤ 0.5 → `Left`, > 0.5 → `Right`) which matches the raw camera image used for inference.
3. **Finger count** — for the four fingers, a finger counts as extended when its tip is farther from the wrist than its PIP joint; the thumb uses its own tip-distance/angle rule.
4. **Gesture rules** — landmark geometry on top of the finger pattern (`python/neurolab/gestures.py`):

   | Gesture | Rule (finger pattern unless noted) |
   |---|---|
   | Open palm | all 5 extended |
   | Closed fist | 0 extended |
   | Thumbs up | thumb only + thumb points upward |
   | Thumbs down | thumb only + thumb points downward |
   | Peace | index + middle extended, ring + pinky curled |
   | Pointing | index only extended |
   | OK | thumb tip and index tip close (pinch) + middle, ring, pinky extended |

5. **Smoothing** — the last 5 raw labels are majority-voted per tracked hand (`GestureSmoother` keyed by track ID).
6. **Tracking** — the shared Python `Tracker` assigns stable IDs, smoothed boxes and velocity.

## Landmark map

`0` wrist · `1–4` thumb · `5–8` index · `9–12` middle · `13–16` ring · `17–20` pinky.

## Experiments

- Draw your own skeleton connections and compare with the built-in set.
- Test the classifier with the back of your hand facing the camera.
- Tune pinch distance for the OK sign and thumb rules for thumbs up/down.
- Add new gestures (e.g. rock sign) as extra rules without retraining.

## Models

| File | Source | License |
|---|---|---|
| `public/models/palm_detection_mediapipe_2023feb.onnx` | `github.com/opencv/opencv_zoo/raw/main/models/palm_detection_mediapipe/palm_detection_mediapipe_2023feb.onnx` | Apache-2.0 (MediaPipe, Google LLC) |
| `public/models/handpose_estimation_mediapipe_2023feb.onnx` | `github.com/opencv/opencv_zoo/raw/main/models/handpose_estimation_mediapipe/handpose_estimation_mediapipe_2023feb.onnx` | Apache-2.0 (MediaPipe, Google LLC) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/hand`).
- Python implementation: `python/neurolab/palm.py`, `handpose.py`, `gestures.py`, orchestrated by `pipeline.py`.
- Standalone lab scripts: planned.

See also: [face-detection](../face-detection/README.md) · [pose-estimation](../pose-estimation/README.md) · [CV overview](../README.md)
