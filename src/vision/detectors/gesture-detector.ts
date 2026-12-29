import { distance } from '../geometry';
import type { GestureName, Point } from '../types';

export interface HandAnalysis {
  /** Which of [thumb, index, middle, ring, pinky] are extended. */
  states: boolean[];
  /** Number of extended fingers, 0..5. */
  fingers: number;
  /** Raw gesture label for this frame (before smoothing). */
  gesture: GestureName;
}

/**
 * Finger-count and gesture rules based on MediaPipe's 21 hand landmarks:
 * 0 wrist · 1-4 thumb · 5-8 index · 9-12 middle · 13-16 ring · 17-20 pinky.
 *
 * All rules are distance based so they keep working when the hand is rotated.
 */
export function analyzeHand(landmarks: Point[]): HandAnalysis {
  if (landmarks.length < 21) {
    return { states: [false, false, false, false, false], fingers: 0, gesture: 'None' };
  }

  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const thumbMcp = landmarks[2];
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];

  // A finger is extended when its tip is clearly further from the wrist than its PIP joint.
  const fingerExtended = (tipIndex: number, pipIndex: number): boolean =>
    distance(landmarks[tipIndex], wrist) > distance(landmarks[pipIndex], wrist) * 1.08;

  const index = fingerExtended(8, 6);
  const middle = fingerExtended(12, 10);
  const ring = fingerExtended(16, 14);
  const pinky = fingerExtended(20, 18);

  // The thumb is extended when its tip moves away from the index knuckle
  // relative to where the thumb MCP sits (curled thumbs end up near that knuckle).
  const thumb = distance(thumbTip, indexMcp) > distance(thumbMcp, indexMcp) * 1.25;

  const states = [thumb, index, middle, ring, pinky];
  const fingers = states.filter(Boolean).length;

  // Normalize the pinch test by palm size (wrist -> middle knuckle) so it works at any distance.
  const palmSize = Math.max(1, distance(wrist, landmarks[9]));
  const pinch = distance(thumbTip, indexTip) < palmSize * 0.35;

  let gesture: GestureName = 'None';

  if (pinch && middle && ring && pinky) {
    gesture = 'OK';
  } else if (fingers === 5) {
    gesture = 'Open palm';
  } else if (fingers === 0) {
    gesture = 'Closed fist';
  } else if (index && middle && !ring && !pinky) {
    gesture = 'Peace';
  } else if (index && !middle && !ring && !pinky && !thumb) {
    gesture = 'Pointing';
  } else if (thumb && !index && !middle && !ring && !pinky) {
    const pointsUp = thumbTip.y < thumbMcp.y && thumbTip.y < landmarks[0].y;
    const pointsDown = thumbTip.y > thumbMcp.y && thumbTip.y > landmarks[0].y;
    if (pointsUp) gesture = 'Thumbs up';
    else if (pointsDown) gesture = 'Thumbs down';
  }

  return { states, fingers, gesture };
}

/** Majority vote over the last few raw labels so the displayed gesture does not flicker. */
export class GestureSmoother {
  private windowSize: number;
  private history = new Map<number, GestureName[]>();

  constructor(windowSize = 5) {
    this.windowSize = windowSize;
  }

  push(trackId: number, gesture: GestureName): GestureName {
    const list = this.history.get(trackId) ?? [];
    list.push(gesture);
    if (list.length > this.windowSize) list.shift();
    this.history.set(trackId, list);

    const counts = new Map<GestureName, number>();
    for (const label of list) {
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    let best: GestureName = gesture;
    let bestCount = 0;
    for (const [label, count] of counts) {
      if (count > bestCount || (count === bestCount && label === gesture)) {
        best = label;
        bestCount = count;
      }
    }
    return best;
  }

  /** Forget hands that are no longer tracked. */
  prune(activeIds: number[]): void {
    const keep = new Set(activeIds);
    for (const id of [...this.history.keys()]) {
      if (!keep.has(id)) this.history.delete(id);
    }
  }

  reset(): void {
    this.history.clear();
  }
}
