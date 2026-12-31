"""Vision pipeline: runs the requested detectors on a frame and returns tracked results.

Everything that used to live in TypeScript — model inference, coordinate
scaling, tracking, gesture smoothing and posture classification — happens here.
Frames are JPEG bytes produced by the browser worker; coordinates in the JSON
results are expressed in the original camera frame (video) pixel space.
"""

from __future__ import annotations

import time
from typing import Any, Sequence

import cv2
import numpy as np

from .face import FaceAnalyzer
from .gestures import GestureSmoother, analyze_hand
from .handpose import HandPoseEstimator
from .objects import ObjectDetector
from .palm import PalmDetector
from .persondet import PersonDetector
from .pose import PoseEstimator
from .posture import classify_posture
from .tracker import Tracker

PIPELINE_NAMES = ("face", "hand", "object", "pose")

MODEL_FILES = {
    "face": "face_detection_yunet_2023mar.onnx",
    "palm": "palm_detection_mediapipe_2023feb.onnx",
    "handpose": "handpose_estimation_mediapipe_2023feb.onnx",
    "person": "person_detection_mediapipe_2023mar.onnx",
    "pose": "pose_estimation_mediapipe_2023mar.onnx",
    "object": "object_detection_nanodet_2022nov.onnx",
}

MAX_HANDS = 2
MAX_POSES = 4
# Palm scores are systematically lower than hand-landmark confidence scores, so the
# palm stage is slightly more permissive; the hand landmark model then applies the
# user threshold with its real confidence score.
PALM_THRESHOLD_OFFSET = 0.1
GESTURE_WINDOW = 5
VISIBILITY_THRESHOLD = 0.5


def _clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(maximum, value))


def _midpoint(a: dict[str, float], b: dict[str, float]) -> tuple[float, float]:
    return (a["x"] + b["x"]) / 2.0, (a["y"] + b["y"]) / 2.0


def _box_from_points(points: Sequence[dict[str, float]], frame_width: float, frame_height: float, padding_ratio: float) -> dict[str, float]:
    """Axis-aligned box around points, expanded by ``padding_ratio`` and clamped to the frame."""
    min_x = min(p["x"] for p in points)
    min_y = min(p["y"] for p in points)
    max_x = max(p["x"] for p in points)
    max_y = max(p["y"] for p in points)
    raw_width = max(1.0, max_x - min_x)
    raw_height = max(1.0, max_y - min_y)
    padding = max(raw_width, raw_height) * padding_ratio
    x1 = max(0.0, min_x - padding)
    y1 = max(0.0, min_y - padding)
    x2 = min(frame_width, max_x + padding)
    y2 = min(frame_height, max_y + padding)
    return {"x": x1, "y": y1, "width": max(0.0, x2 - x1), "height": max(0.0, y2 - y1)}


def _scale_box(box: dict[str, float], sx: float, sy: float) -> dict[str, float]:
    return {"x": box["x"] * sx, "y": box["y"] * sy, "width": box["width"] * sx, "height": box["height"] * sy}


def _scale_points(points: Sequence[dict[str, float]], sx: float, sy: float) -> list[dict[str, float]]:
    return [{**point, "x": point["x"] * sx, "y": point["y"] * sy} for point in points]


def _clip_box(box: dict[str, float], width: float, height: float) -> dict[str, float] | None:
    x1 = _clamp(box["x"], 0.0, width)
    y1 = _clamp(box["y"], 0.0, height)
    x2 = _clamp(box["x"] + box["width"], 0.0, width)
    y2 = _clamp(box["y"] + box["height"], 0.0, height)
    if x2 - x1 < 1.0 or y2 - y1 < 1.0:
        return None
    return {"x": x1, "y": y1, "width": x2 - x1, "height": y2 - y1}


class VisionPipeline:
    """Holds the models and per-pipeline state (trackers, gesture smoother)."""

    def __init__(self, models_dir: str, model_files: dict[str, str] | None = None) -> None:
        files = dict(MODEL_FILES)
        if model_files:
            files.update(model_files)
        self.model_files = files
        prefix = models_dir.rstrip("/")

        self.face = FaceAnalyzer(f"{prefix}/{files['face']}")
        self.palm = PalmDetector(f"{prefix}/{files['palm']}")
        self.handpose = HandPoseEstimator(f"{prefix}/{files['handpose']}")
        self.persondet = PersonDetector(f"{prefix}/{files['person']}")
        self.pose = PoseEstimator(f"{prefix}/{files['pose']}")
        self.objects = ObjectDetector(f"{prefix}/{files['object']}")

        self.trackers: dict[str, Tracker] = {name: Tracker() for name in PIPELINE_NAMES}
        self._last_update: dict[str, float | None] = {name: None for name in PIPELINE_NAMES}
        self.gesture_smoother = GestureSmoother(GESTURE_WINDOW)
        self.gesture_latency_ms = 0.0

    # ------------------------------------------------------------------ state

    def reset(self, names: Sequence[str] | None = None) -> None:
        """Forget tracking state for the given pipelines (all of them when omitted)."""
        targets = PIPELINE_NAMES if not names or "all" in names else tuple(names)
        for name in targets:
            tracker = self.trackers.get(name)
            if tracker is not None:
                tracker.reset()
                self._last_update[name] = None
            if name in ("hand", "gesture"):
                self.gesture_smoother.reset()
                self.gesture_latency_ms = 0.0

    def _track(self, name: str, detections: list[dict[str, Any]], now: float) -> list[dict[str, Any]]:
        last = self._last_update[name]
        self._last_update[name] = now
        dt = 0.1 if last is None else min(1.0, max(0.01, now - last))
        return self.trackers[name].update(detections, dt)

    # ----------------------------------------------------------- frame entry

    def process(self, jpeg_bytes: Any, meta: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(jpeg_bytes, (bytes, bytearray, memoryview)):
            # Pyodide hands JS typed arrays over as a JsProxy; to_py() copies them to bytes.
            jpeg_bytes = jpeg_bytes.to_py()
        buffer = np.frombuffer(jpeg_bytes, dtype=np.uint8)
        image = cv2.imdecode(buffer, cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError("Could not decode the camera frame (invalid JPEG).")

        frame_height, frame_width = image.shape[:2]
        video_width = float(meta.get("videoWidth") or frame_width)
        video_height = float(meta.get("videoHeight") or frame_height)
        sx = video_width / frame_width
        sy = video_height / frame_height

        config = meta.get("config") or {}
        modules = [name for name in meta.get("modules", []) if name in PIPELINE_NAMES]

        reset_names = config.get("reset") or []
        if reset_names:
            self.reset(reset_names)

        results: dict[str, list[dict[str, Any]]] = {}
        errors: dict[str, str] = {}
        timings: dict[str, float] = {}

        runners = {
            "face": self._run_face,
            "hand": self._run_hand,
            "object": self._run_object,
            "pose": self._run_pose,
        }

        for name in modules:
            started = time.perf_counter()
            try:
                results[name] = runners[name](image, sx, sy, config)
            except Exception as error:  # keep other modules alive if one fails
                errors[name] = f"{type(error).__name__}: {error}"
                results[name] = []
            timings[name] = round((time.perf_counter() - started) * 1000.0, 2)

        if "hand" in modules and config.get("gesture", {}).get("enabled", False):
            timings["gesture"] = round(self.gesture_latency_ms, 3)

        return {"results": results, "errors": errors, "timings": timings}

    # -------------------------------------------------------------- pipelines

    def _run_face(self, image: np.ndarray, sx: float, sy: float, config: dict[str, Any]) -> list[dict[str, Any]]:
        threshold = _clamp(float(config.get("face", {}).get("threshold", 0.5)), 0.05, 0.98)
        raw = self.face.detect(image, threshold)
        scaled: list[dict[str, Any]] = []
        for face in raw:
            scaled.append(
                {
                    "box": _scale_box(face["box"], sx, sy),
                    "score": float(face["score"]),
                    "landmarks": _scale_points(face["landmarks"], sx, sy),
                    "orientation": face["orientation"],
                    "yaw": float(face["yaw"]),
                    "pitch": float(face["pitch"]),
                    "roll": float(face["roll"]),
                }
            )
        return self._track("face", scaled, time.perf_counter())

    def _run_hand(self, image: np.ndarray, sx: float, sy: float, config: dict[str, Any]) -> list[dict[str, Any]]:
        frame_height, frame_width = image.shape[:2]
        threshold = _clamp(float(config.get("hand", {}).get("threshold", 0.5)), 0.05, 0.98)
        palm_threshold = _clamp(threshold - PALM_THRESHOLD_OFFSET, 0.2, 0.98)
        gesture_enabled = bool(config.get("gesture", {}).get("enabled", False))

        palms = self.palm.infer(image, score_threshold=palm_threshold, nms_threshold=0.3, top_k=5000)
        raw: list[dict[str, Any]] = []
        if len(palms) > 0:
            order = np.argsort(-palms[:, 18])
            for index in order[:MAX_HANDS]:
                est = self.handpose.infer(image, palms[index], conf_threshold=threshold)
                if est is None:
                    continue
                box = _clip_box(
                    {
                        "x": est["bbox"][0],
                        "y": est["bbox"][1],
                        "width": est["bbox"][2] - est["bbox"][0],
                        "height": est["bbox"][3] - est["bbox"][1],
                    },
                    float(frame_width),
                    float(frame_height),
                )
                if box is None:
                    continue
                landmarks = [
                    {"x": float(row[0]), "y": float(row[1]), "z": float(row[2])} for row in est["landmarks"].tolist()
                ]
                analysis = analyze_hand(landmarks)
                raw.append(
                    {
                        "box": box,
                        "score": float(est["score"]),
                        "landmarks": landmarks,
                        "handedness": est["handedness"],
                        "_fingers": int(analysis["fingers"]),
                        "_states": [bool(state) for state in analysis["states"]],
                        "_gesture": str(analysis["gesture"]),
                    }
                )

        # Scale to video pixels before tracking so velocities are in video px/s.
        scaled: list[dict[str, Any]] = []
        for hand in raw:
            scaled.append(
                {
                    "box": _scale_box(hand["box"], sx, sy),
                    "score": hand["score"],
                    "landmarks": _scale_points(hand["landmarks"], sx, sy),
                    "handedness": hand["handedness"],
                    "_fingers": hand["_fingers"],
                    "_states": hand["_states"],
                    "_gesture": hand["_gesture"],
                }
            )

        tracked = self._track("hand", scaled, time.perf_counter())
        if gesture_enabled:
            self.gesture_smoother.prune([hand["id"] for hand in tracked])

        gesture_started = time.perf_counter()
        results: list[dict[str, Any]] = []
        for hand in tracked:
            gesture = self.gesture_smoother.push(hand["id"], hand["_gesture"]) if gesture_enabled else "None"
            results.append(
                {
                    "box": hand["box"],
                    "score": hand["score"],
                    "landmarks": hand["landmarks"],
                    "handedness": hand["handedness"],
                    "id": hand["id"],
                    "velocity": hand["velocity"],
                    "fingers": hand["_fingers"],
                    "fingerStates": hand["_states"],
                    "gesture": gesture,
                }
            )
        if gesture_enabled:
            elapsed = (time.perf_counter() - gesture_started) * 1000.0
            self.gesture_latency_ms = elapsed if self.gesture_latency_ms == 0.0 else self.gesture_latency_ms * 0.8 + elapsed * 0.2

        return results

    def _run_object(self, image: np.ndarray, sx: float, sy: float, config: dict[str, Any]) -> list[dict[str, Any]]:
        object_config = config.get("object", {})
        threshold = _clamp(float(object_config.get("threshold", 0.35)), 0.05, 0.98)
        nms_iou = _clamp(float(object_config.get("nmsIou", 0.45)), 0.1, 0.9)
        raw = self.objects.detect(image, threshold=threshold, nms_iou=nms_iou)
        scaled = [
            {
                "box": _scale_box(item["box"], sx, sy),
                "score": float(item["score"]),
                "classId": int(item["classId"]),
                "className": item["className"],
            }
            for item in raw
        ]
        return self._track("object", scaled, time.perf_counter())

    def _run_pose(self, image: np.ndarray, sx: float, sy: float, config: dict[str, Any]) -> list[dict[str, Any]]:
        frame_height, frame_width = image.shape[:2]
        threshold = _clamp(float(config.get("pose", {}).get("threshold", 0.5)), 0.05, 0.98)
        persons = self.persondet.infer(image, score_threshold=threshold, nms_threshold=0.3, top_k=5000)
        raw: list[dict[str, Any]] = []
        if len(persons) > 0:
            order = np.argsort(-persons[:, 12])
            for index in order[:MAX_POSES]:
                est = self.pose.infer(image, persons[index], conf_threshold=threshold)
                if est is None:
                    continue
                landmarks = [
                    {
                        "x": float(row[0]),
                        "y": float(row[1]),
                        "z": float(row[2]),
                        "visibility": float(row[3]),
                    }
                    for row in est["landmarks"].tolist()
                ]
                visible = [point for point in landmarks if point["visibility"] >= VISIBILITY_THRESHOLD]
                if len(visible) < 5:
                    continue
                raw.append(
                    {
                        "box": _box_from_points(visible, float(frame_width), float(frame_height), 0.04),
                        "score": float(est["score"]),
                        "landmarks": landmarks,
                        "posture": classify_posture(landmarks),
                    }
                )

        scaled = [
            {
                "box": _scale_box(person["box"], sx, sy),
                "score": person["score"],
                "landmarks": _scale_points(person["landmarks"], sx, sy),
                "posture": person["posture"],
            }
            for person in raw
        ]
        return self._track("pose", scaled, time.perf_counter())
