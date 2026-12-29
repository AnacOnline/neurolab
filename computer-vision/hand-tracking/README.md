# Hand Tracking & Gesture Recognition

Track up to two hands in real time, draw all 21 landmarks per hand, label left/right hand, count extended fingers and recognize seven everyday gestures.

## What you get in AI Vision (`#/hand`)

- Multiple hands (up to 2 by default), 21 landmarks each, with skeleton connections.
- Left / right hand labels.
- Finger count (0–5).
- Gesture names, smoothed over recent frames to avoid flicker:
  `Open palm`, `Closed fist`, `Thumbs up`, `Thumbs down`, `Peace`, `Pointing`, `OK`.
- Stable hand tracking IDs via the shared tracker.

## How it works

1. **Model** — MediaPipe `HandLandmarker` (`hand_landmarker.task`, float16, ~7.8 MB, Apache-2.0) returns 21 landmarks per hand in normalized coordinates, plus a handedness score.
2. **Handedness note** — MediaPipe assumes a mirrored (selfie) image. Since AI Vision infers on raw camera frames, the handedness label is swapped so it matches the user's real hand.
3. **Finger count** — for the four fingers, a finger counts as extended when its tip is farther from the wrist than its PIP joint; the thumb uses its own tip-distance/angle rule.
4. **Gesture rules** — landmark geometry on top of the finger pattern:

   | Gesture | Rule (finger pattern unless noted) |
   |---|---|
   | Open palm | all 5 extended |
   | Closed fist | 0 extended |
   | Thumbs up | thumb only + thumb points upward |
   | Thumbs down | thumb only + thumb points downward |
   | Peace | index + middle extended, ring + pinky curled |
   | Pointing | index only extended |
   | OK | thumb tip and index tip close (pinch) + middle, ring, pinky extended |

5. **Smoothing** — the last few raw labels are majority-voted per tracked hand.

## Landmark map

`0` wrist · `1–4` thumb · `5–8` index · `9–12` middle · `13–16` ring · `17–20` pinky.

## Experiments

- Draw your own skeleton connections and compare with the built-in set.
- Test the classifier with the back of your hand facing the camera.
- Tune pinch distance for the OK sign and thumb rules for thumbs up/down.
- Add new gestures (e.g. rock sign) as extra rules without retraining.

## Model

| File | Source | License |
|---|---|---|
| `public/models/hand_landmarker.task` | `storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` | Apache-2.0 (MediaPipe) |

## Status

- Integrated into AI Vision (run `npm run dev`, open `#/hand`).
- Standalone experiment scripts: planned.

See also: [face-detection](../face-detection/README.md) · [pose-estimation](../pose-estimation/README.md) · [CV overview](../README.md)
