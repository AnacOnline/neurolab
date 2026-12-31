"""Finger counting and gesture rules from 21 hand landmarks.

Landmark layout (MediaPipe hand model): 0 wrist, 1-4 thumb (CMC, MCP, IP, tip),
5-8 index, 9-12 middle, 13-16 ring, 17-20 pinky (MCP, PIP, DIP, tip).
Rules are distance based so they keep working when the hand is rotated.
"""

from __future__ import annotations

import math
from typing import Any, Sequence

FINGER_NAMES = ("thumb", "index", "middle", "ring", "pinky")


def _distance(a: Any, b: Any) -> float:
    return math.hypot(float(a["x"]) - float(b["x"]), float(a["y"]) - float(b["y"]))


def analyze_hand(landmarks: Sequence[dict[str, Any]]) -> dict[str, Any]:
    """Return ``{states, fingers, gesture}`` for one hand's 21 landmarks."""
    if len(landmarks) < 21:
        return {"states": [False] * 5, "fingers": 0, "gesture": "None"}

    wrist = landmarks[0]
    thumb_mcp = landmarks[2]
    thumb_tip = landmarks[4]
    index_mcp = landmarks[5]
    index_tip = landmarks[8]

    # A finger is extended when its tip is clearly further from the wrist than its PIP joint.
    def extended(tip_index: int, pip_index: int) -> bool:
        return _distance(landmarks[tip_index], wrist) > _distance(landmarks[pip_index], wrist) * 1.08

    index = extended(8, 6)
    middle = extended(12, 10)
    ring = extended(16, 14)
    pinky = extended(20, 18)

    # Thumb: tip moved away from the index knuckle relative to the thumb MCP.
    thumb = _distance(thumb_tip, index_mcp) > _distance(thumb_mcp, index_mcp) * 1.25

    states = [thumb, index, middle, ring, pinky]
    fingers = sum(1 for state in states if state)

    palm_size = max(1.0, _distance(wrist, landmarks[9]))
    pinch = _distance(thumb_tip, index_tip) < palm_size * 0.35

    gesture = "None"
    if pinch and middle and ring and pinky:
        gesture = "OK"
    elif fingers == 5:
        gesture = "Open palm"
    elif fingers == 0:
        gesture = "Closed fist"
    elif index and middle and not ring and not pinky:
        gesture = "Peace"
    elif index and not middle and not ring and not pinky and not thumb:
        gesture = "Pointing"
    elif thumb and not index and not middle and not ring and not pinky:
        points_up = thumb_tip["y"] < thumb_mcp["y"] and thumb_tip["y"] < wrist["y"]
        points_down = thumb_tip["y"] > thumb_mcp["y"] and thumb_tip["y"] > wrist["y"]
        if points_up:
            gesture = "Thumbs up"
        elif points_down:
            gesture = "Thumbs down"

    return {"states": states, "fingers": fingers, "gesture": gesture}


class GestureSmoother:
    """Majority vote over the last few raw labels so the gesture does not flicker."""

    def __init__(self, window_size: int = 5) -> None:
        self.window_size = window_size
        self._history: dict[int, list[str]] = {}

    def push(self, track_id: int, gesture: str) -> str:
        labels = self._history.setdefault(track_id, [])
        labels.append(gesture)
        if len(labels) > self.window_size:
            del labels[0]

        counts: dict[str, int] = {}
        for label in labels:
            counts[label] = counts.get(label, 0) + 1

        best = gesture
        best_count = 0
        for label, count in counts.items():
            if count > best_count or (count == best_count and label == gesture):
                best = label
                best_count = count
        return best

    def prune(self, active_ids: Sequence[int]) -> None:
        keep = set(active_ids)
        for track_id in list(self._history):
            if track_id not in keep:
                del self._history[track_id]

    def reset(self) -> None:
        self._history.clear()
