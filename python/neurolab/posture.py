"""Heuristic posture recognition from 33 pose landmarks (BlazePose layout)."""

from __future__ import annotations

import math
from typing import Any, Sequence

VISIBLE_THRESHOLD = 0.5


def _distance(a: dict[str, Any], b: dict[str, Any]) -> float:
    return math.hypot(float(a["x"]) - float(b["x"]), float(a["y"]) - float(b["y"]))


def _midpoint(a: dict[str, Any], b: dict[str, Any]) -> dict[str, float]:
    return {"x": (float(a["x"]) + float(b["x"])) / 2.0, "y": (float(a["y"]) + float(b["y"])) / 2.0}


def classify_posture(landmarks: Sequence[dict[str, Any]]) -> str:
    """Classify a person's posture as Standing, Sitting, Lying, Crouching, Arms raised, Hand raised or Unknown."""
    if len(landmarks) < 29:
        return "Unknown"

    def visible(index: int) -> bool:
        return float(landmarks[index].get("visibility", 0.0)) >= VISIBLE_THRESHOLD

    left_shoulder, right_shoulder = landmarks[11], landmarks[12]
    left_hip, right_hip = landmarks[23], landmarks[24]
    left_wrist, right_wrist = landmarks[15], landmarks[16]
    left_knee, right_knee = landmarks[25], landmarks[26]
    left_ankle, right_ankle = landmarks[27], landmarks[28]

    if not (visible(11) and visible(12) and visible(23) and visible(24)):
        return "Unknown"

    shoulder_mid = _midpoint(left_shoulder, right_shoulder)
    hip_mid = _midpoint(left_hip, right_hip)
    torso = max(1.0, _distance(shoulder_mid, hip_mid))
    torso_dy = hip_mid["y"] - shoulder_mid["y"]  # positive when upright (y grows downward)

    wrists_visible = visible(15) and visible(16)
    both_wrists_high = wrists_visible and left_wrist["y"] < shoulder_mid["y"] and right_wrist["y"] < shoulder_mid["y"]
    one_wrist_high = (
        (visible(15) and left_wrist["y"] < shoulder_mid["y"] - torso * 0.25)
        or (visible(16) and right_wrist["y"] < shoulder_mid["y"] - torso * 0.25)
    )

    # Torso roughly horizontal -> lying down.
    if torso_dy < torso * 0.35 and abs(hip_mid["y"] - shoulder_mid["y"]) < torso * 0.45:
        return "Lying"

    if (
        both_wrists_high
        and visible(13)
        and visible(14)
        and left_wrist["y"] < left_shoulder["y"]
        and right_wrist["y"] < right_shoulder["y"]
    ):
        return "Arms raised"

    # Legs: choose the visible side, prefer the side with both knee and ankle visible.
    legs_visible = (
        (visible(25) and visible(27))
        or (visible(26) and visible(28))
        or (visible(25) and visible(26))
    )
    if not legs_visible:
        return "Hand raised" if one_wrist_high else "Unknown"

    knee = left_knee if visible(25) else right_knee
    ankle = left_ankle if visible(27) else (right_ankle if visible(28) else None)
    hip = left_hip if visible(25) else right_hip

    hip_to_knee_dy = knee["y"] - hip["y"]
    hip_to_ankle_dy = ankle["y"] - hip["y"] if ankle is not None else torso

    # Hips close to ankle height with bent legs -> crouching.
    if hip_to_ankle_dy < torso * 0.55:
        return "Crouching"

    # Thigh roughly horizontal with the lower leg going down -> sitting.
    if abs(hip_to_knee_dy) < torso * 0.4 and (ankle is None or ankle["y"] > knee["y"] + torso * 0.25):
        return "Sitting"

    if one_wrist_high:
        return "Hand raised"

    # Upright torso with legs below the hips -> standing.
    if torso_dy > torso * 0.45 and hip_to_knee_dy > 0 and hip_to_ankle_dy > torso * 0.8:
        return "Standing"

    return "Unknown"
