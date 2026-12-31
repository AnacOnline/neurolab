"""Face detection and key-point analysis with YuNet (OpenCV FaceDetectorYN).

Model: face_detection_yunet_2023mar.onnx — YuNet, MIT licence, from the
OpenCV Zoo (https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet).

Each face yields a box, a real detection score, five key points (eyes, nose
tip, mouth corners) and a heuristic head-orientation estimate (yaw, pitch,
roll in degrees) derived from those key points.
"""

from __future__ import annotations

import math
from typing import Any, Sequence

import cv2
import numpy as np

MAX_FACES = 5
# YuNet is fast at small resolutions and slow on full camera frames; the frame is
# downscaled so its longest side never exceeds this value before inference.
MAX_INFERENCE_SIDE = 480
# The detector is created permissively; the user threshold is applied afterwards.
DETECTOR_MIN_SCORE = 0.05


def _midpoint(a: Sequence[float], b: Sequence[float]) -> tuple[float, float]:
    return (float(a[0]) + float(b[0])) / 2.0, (float(a[1]) + float(b[1])) / 2.0


def _distance(a: Sequence[float], b: Sequence[float]) -> float:
    return math.hypot(float(a[0]) - float(b[0]), float(a[1]) - float(b[1]))


def estimate_orientation(landmarks: Sequence[Sequence[float]]) -> dict[str, Any]:
    """Heuristic head pose from 5 key points: [right eye, left eye, nose tip, right mouth corner, left mouth corner].

    All points are in image coordinates (x grows right, y grows down, subject's left is image right).
    - yaw: horizontal nose offset from the eye-line midpoint (positive = toward the subject's left)
    - roll: tilt of the eye line
    - pitch: vertical position of the nose tip between the eye line and the mouth line
    """
    right_eye, left_eye, nose, right_mouth, left_mouth = landmarks[0], landmarks[1], landmarks[2], landmarks[3], landmarks[4]

    eye_mid = _midpoint(right_eye, left_eye)
    eye_span = max(1.0, _distance(right_eye, left_eye))

    yaw = _clamp(((float(nose[0]) - eye_mid[0]) / eye_span) * 90.0, -90.0, 90.0)
    roll = _clamp(
        math.degrees(math.atan2(float(left_eye[1]) - float(right_eye[1]), float(left_eye[0]) - float(right_eye[0]))),
        -90.0,
        90.0,
    )

    mouth_mid = _midpoint(right_mouth, left_mouth)
    vertical_span = max(1.0, mouth_mid[1] - eye_mid[1])
    nose_ratio = (float(nose[1]) - eye_mid[1]) / vertical_span  # ~0.5 on a neutral frontal face
    pitch = _clamp((nose_ratio - 0.5) * 100.0, -60.0, 60.0)

    orientation = "Forward"
    if yaw > 18.0:
        orientation = "Left"
    elif yaw < -18.0:
        orientation = "Right"
    elif pitch > 14.0:
        orientation = "Down"
    elif pitch < -14.0:
        orientation = "Up"

    return {"orientation": orientation, "yaw": yaw, "pitch": pitch, "roll": roll}


def _clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(maximum, value))


class FaceAnalyzer:
    def __init__(self, model_path: str) -> None:
        self.model_path = model_path
        self._detector: cv2.FaceDetectorYN | None = None
        self._size: tuple[int, int] | None = None

    def _ensure_detector(self, width: int, height: int) -> cv2.FaceDetectorYN:
        if self._detector is None:
            self._detector = cv2.FaceDetectorYN.create(
                self.model_path, "", (width, height), DETECTOR_MIN_SCORE, 0.3, 5000
            )
            self._size = (width, height)
        elif self._size != (width, height):
            self._detector.setInputSize((width, height))
            self._size = (width, height)
        return self._detector

    def detect(self, image: np.ndarray, threshold: float) -> list[dict[str, Any]]:
        """Detect faces in a BGR frame; coordinates are returned in ``image`` pixels."""
        height, width = image.shape[:2]
        scale = min(1.0, MAX_INFERENCE_SIDE / max(height, width))
        if scale < 1.0:
            small = cv2.resize(
                image, (max(1, round(width * scale)), max(1, round(height * scale))), interpolation=cv2.INTER_AREA
            )
        else:
            small = image
        small_h, small_w = small.shape[:2]

        detector = self._ensure_detector(small_w, small_h)
        _retval, faces = detector.detect(small)
        if faces is None or len(faces) == 0:
            return []

        to_frame_x = width / small_w
        to_frame_y = height / small_h
        rows = sorted(faces.tolist(), key=lambda row: float(row[14]), reverse=True)

        results: list[dict[str, Any]] = []
        for row in rows:
            score = float(row[14])
            if score < threshold:
                continue
            if len(results) >= MAX_FACES:
                break

            x = float(row[0]) * to_frame_x
            y = float(row[1]) * to_frame_y
            w = float(row[2]) * to_frame_x
            h = float(row[3]) * to_frame_y
            x1 = _clamp(x, 0.0, float(width))
            y1 = _clamp(y, 0.0, float(height))
            x2 = _clamp(x + w, 0.0, float(width))
            y2 = _clamp(y + h, 0.0, float(height))
            if x2 - x1 < 1.0 or y2 - y1 < 1.0:
                continue

            keypoints = [
                {"x": float(row[4 + i * 2]) * to_frame_x, "y": float(row[5 + i * 2]) * to_frame_y} for i in range(5)
            ]
            orientation = estimate_orientation([[p["x"], p["y"]] for p in keypoints])

            results.append(
                {
                    "box": {"x": x1, "y": y1, "width": x2 - x1, "height": y2 - y1},
                    "score": score,
                    "landmarks": keypoints,
                    "orientation": orientation["orientation"],
                    "yaw": orientation["yaw"],
                    "pitch": orientation["pitch"],
                    "roll": orientation["roll"],
                }
            )
        return results
