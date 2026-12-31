"""Lightweight multi-object tracker (Python port of the former TypeScript module).

Greedy IoU matching with a center-distance fallback, exponential smoothing of
boxes and velocity, and stable track IDs. One instance is used per pipeline.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any


def box_center(box: dict[str, float]) -> tuple[float, float]:
    return box["x"] + box["width"] / 2.0, box["y"] + box["height"] / 2.0


def intersection_over_union(a: dict[str, float], b: dict[str, float]) -> float:
    """Intersection over union of two ``{x, y, width, height}`` boxes (0..1)."""
    x1 = max(a["x"], b["x"])
    y1 = max(a["y"], b["y"])
    x2 = min(a["x"] + a["width"], b["x"] + b["width"])
    y2 = min(a["y"] + a["height"], b["y"] + b["height"])
    inter_width = max(0.0, x2 - x1)
    inter_height = max(0.0, y2 - y1)
    intersection = inter_width * inter_height
    union = a["width"] * a["height"] + b["width"] * b["height"] - intersection
    return intersection / union if union > 0 else 0.0


@dataclass
class _Track:
    id: int
    box: dict[str, float]
    vx: float = 0.0
    vy: float = 0.0
    misses: int = 0
    age: int = 1


@dataclass
class _Pair:
    detection: int
    track: int
    score: float


class Tracker:
    """Multi-object tracker with stable IDs, box smoothing and velocity."""

    def __init__(
        self,
        max_misses: int = 15,
        min_iou: float = 0.2,
        max_center_distance: float = 0.3,
    ) -> None:
        self.max_misses = max_misses
        self.min_iou = min_iou
        self.max_center_distance = max_center_distance
        self._tracks: list[_Track] = []
        self._next_id = 1

    def reset(self) -> None:
        self._tracks = []
        self._next_id = 1

    @property
    def size(self) -> int:
        return len(self._tracks)

    def update(
        self,
        detections: list[dict[str, Any]],
        dt_seconds: float = 0.1,
    ) -> list[dict[str, Any]]:
        """Associate raw detections with existing tracks and return tracked copies."""
        dt = min(1.0, max(0.01, float(dt_seconds)))
        pairs: list[_Pair] = []

        for d, detection in enumerate(detections):
            det_box = detection["box"]
            det_cx, det_cy = box_center(det_box)
            for t, track in enumerate(self._tracks):
                overlap = intersection_over_union(det_box, track.box)
                score = 0.0
                if overlap >= self.min_iou:
                    score = 1.0 + overlap
                else:
                    track_cx, track_cy = box_center(track.box)
                    size = max(det_box["width"], det_box["height"], track.box["width"], track.box["height"], 1.0)
                    distance = math.hypot(det_cx - track_cx, det_cy - track_cy)
                    max_distance = size * self.max_center_distance
                    if distance <= max_distance:
                        score = (1.0 - distance / max_distance) * 0.9
                if score > 0.0:
                    pairs.append(_Pair(detection=d, track=t, score=score))

        pairs.sort(key=lambda pair: pair.score, reverse=True)

        detection_to_track: dict[int, int] = {}
        used_tracks: set[int] = set()
        matched_ids: set[int] = set()
        for pair in pairs:
            if pair.detection in detection_to_track or pair.track in used_tracks:
                continue
            detection_to_track[pair.detection] = pair.track
            used_tracks.add(pair.track)
            matched_ids.add(self._tracks[pair.track].id)

        results: list[dict[str, Any]] = []
        created_ids: set[int] = set()

        for d, detection in enumerate(detections):
            track_index = detection_to_track.get(d)
            if track_index is None:
                track = _Track(id=self._next_id, box=dict(detection["box"]))
                self._next_id += 1
                self._tracks.append(track)
                created_ids.add(track.id)
                item = dict(detection)
                item["box"] = dict(detection["box"])
                item["id"] = track.id
                item["velocity"] = {"dx": 0.0, "dy": 0.0}
                results.append(item)
                continue

            track = self._tracks[track_index]
            prev_cx, prev_cy = box_center(track.box)
            next_cx, next_cy = box_center(detection["box"])
            instant_vx = (next_cx - prev_cx) / dt
            instant_vy = (next_cy - prev_cy) / dt
            if track.age == 1:
                track.vx, track.vy = instant_vx, instant_vy
            else:
                track.vx = track.vx * 0.6 + instant_vx * 0.4
                track.vy = track.vy * 0.6 + instant_vy * 0.4

            blend = 0.65
            det_box = detection["box"]
            track.box = {
                "x": track.box["x"] + (det_box["x"] - track.box["x"]) * blend,
                "y": track.box["y"] + (det_box["y"] - track.box["y"]) * blend,
                "width": track.box["width"] + (det_box["width"] - track.box["width"]) * blend,
                "height": track.box["height"] + (det_box["height"] - track.box["height"]) * blend,
            }
            track.misses = 0
            track.age += 1

            item = dict(detection)
            item["box"] = dict(det_box)
            item["id"] = track.id
            item["velocity"] = {"dx": track.vx, "dy": track.vy}
            results.append(item)

        for track in self._tracks:
            if track.id not in matched_ids and track.id not in created_ids:
                track.misses += 1
        self._tracks = [track for track in self._tracks if track.misses <= self.max_misses]

        return results
