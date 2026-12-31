"""Object detection with NanoDet-m-plus-1.5x (COCO 80 classes).

Model: object_detection_nanodet_2022nov.onnx — NanoDet, Apache-2.0, from the
OpenCV Zoo (https://github.com/opencv/opencv_zoo/tree/main/models/object_detection_nanodet).
Python port of the OpenCV Zoo reference implementation (nanodet.py / demo.py),
extended with class-wise NMS and box un-letterboxing.
"""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

INPUT_SIZE = (416, 416)  # h, w
# The ONNX export has three detection heads (52×52, 26×26, 13×13); there is no
# stride-64 output at 416×416.
STRIDES = (8, 16, 32)
REG_MAX = 7
NMS_PRE = 1000
MAX_DETECTIONS = 60

COCO_CLASSES = (
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat", "traffic light",
    "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat", "dog", "horse", "sheep", "cow",
    "elephant", "bear", "zebra", "giraffe", "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee",
    "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove", "skateboard", "surfboard",
    "tennis racket", "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple",
    "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch",
    "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse", "remote", "keyboard",
    "cell phone", "microwave", "oven", "toaster", "sink", "refrigerator", "book", "clock", "vase",
    "scissors", "teddy bear", "hair drier", "toothbrush",
)


def _letterbox(image: np.ndarray, target: tuple[int, int] = INPUT_SIZE) -> tuple[np.ndarray, int, int, int, int]:
    """Resize keeping aspect ratio and pad with zeros, centred (NanoDet reference preprocessing)."""
    target_h, target_w = target
    h, w = image.shape[:2]
    if h == target_h and w == target_w:
        return image, 0, 0, target_h, target_w
    ratio = h / w
    if ratio > 1:
        new_h, new_w = target_h, int(target_w / ratio)
    else:
        new_h, new_w = int(target_h * ratio), target_w
    new_h = max(1, new_h)
    new_w = max(1, new_w)
    resized = cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_AREA)
    top = int((target_h - new_h) * 0.5)
    left = int((target_w - new_w) * 0.5)
    padded = cv2.copyMakeBorder(
        resized, top, target_h - new_h - top, left, target_w - new_w - left, cv2.BORDER_CONSTANT, value=(0, 0, 0)
    )
    return padded, top, left, new_h, new_w


class ObjectDetector:
    def __init__(self, model_path: str) -> None:
        self.image_shape = INPUT_SIZE
        self.project = np.arange(REG_MAX + 1, dtype=np.float32)
        self.mean = np.array([103.53, 116.28, 123.675], dtype=np.float32).reshape(1, 1, 3)
        self.std = np.array([57.375, 57.12, 58.395], dtype=np.float32).reshape(1, 1, 3)
        self.net = cv2.dnn.readNet(model_path)

        self.anchors_mlvl: list[np.ndarray] = []
        for stride in STRIDES:
            feat_h = int(self.image_shape[0] / stride)
            feat_w = int(self.image_shape[1] / stride)
            shift_x = np.arange(0, feat_w) * stride
            shift_y = np.arange(0, feat_h) * stride
            xv, yv = np.meshgrid(shift_x, shift_y)
            cx = xv.flatten() + 0.5 * (stride - 1)
            cy = yv.flatten() + 0.5 * (stride - 1)
            self.anchors_mlvl.append(np.column_stack((cx, cy)).astype(np.float32))

    def _preprocess(self, image_rgb: np.ndarray) -> np.ndarray:
        img = image_rgb.astype(np.float32)
        img = (img - self.mean) / self.std
        return cv2.dnn.blobFromImage(img)

    def detect(self, image: np.ndarray, threshold: float = 0.35, nms_iou: float = 0.45) -> list[dict[str, Any]]:
        """Detect COCO objects in a BGR frame; coordinates are returned in ``image`` pixels."""
        height, width = image.shape[:2]
        rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        padded, top, left, new_h, new_w = _letterbox(rgb)

        blob = self._preprocess(padded)
        self.net.setInput(blob)
        outputs = self.net.forward(self.net.getUnconnectedOutLayersNames())
        boxes, scores, class_ids = self._decode(outputs, threshold)

        if len(boxes) == 0:
            return []

        # Un-letterbox back to frame pixels.
        boxes[:, [0, 2]] = (boxes[:, [0, 2]] - left) * (width / new_w)
        boxes[:, [1, 3]] = (boxes[:, [1, 3]] - top) * (height / new_h)

        # Class-wise greedy NMS (candidates are already sorted by descending score).
        kept: list[int] = []
        for i in range(len(boxes)):
            if float(scores[i]) < threshold:
                break
            if any(class_ids[j] == class_ids[i] and _iou_xyxy(boxes[i], boxes[j]) > nms_iou for j in kept):
                continue
            kept.append(i)
            if len(kept) >= MAX_DETECTIONS:
                break

        results: list[dict[str, Any]] = []
        for i in kept:
            x1 = float(np.clip(boxes[i, 0], 0.0, float(width)))
            y1 = float(np.clip(boxes[i, 1], 0.0, float(height)))
            x2 = float(np.clip(boxes[i, 2], 0.0, float(width)))
            y2 = float(np.clip(boxes[i, 3], 0.0, float(height)))
            if x2 - x1 < 2.0 or y2 - y1 < 2.0:
                continue
            class_id = int(class_ids[i])
            results.append(
                {
                    "box": {"x": x1, "y": y1, "width": x2 - x1, "height": y2 - y1},
                    "score": float(scores[i]),
                    "classId": class_id,
                    "className": COCO_CLASSES[class_id] if 0 <= class_id < len(COCO_CLASSES) else f"class {class_id}",
                }
            )
        return results

    def _decode(self, preds: list[np.ndarray], threshold: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        if len(preds) < 2 * len(STRIDES):
            raise ValueError(f"Unexpected NanoDet output count: {len(preds)}")
        cls_scores_levels, bbox_preds_levels = preds[::2], preds[1::2]

        bboxes_levels: list[np.ndarray] = []
        scores_levels: list[np.ndarray] = []
        for stride, cls_score, bbox_pred, anchors in zip(STRIDES, cls_scores_levels, bbox_preds_levels, self.anchors_mlvl):
            if cls_score.ndim == 3:
                cls_score = cls_score.squeeze(axis=0)
            if bbox_pred.ndim == 3:
                bbox_pred = bbox_pred.squeeze(axis=0)

            x_exp = np.exp(bbox_pred.reshape(-1, REG_MAX + 1) - np.max(bbox_pred.reshape(-1, REG_MAX + 1), axis=1, keepdims=True))
            x_sum = np.sum(x_exp, axis=1, keepdims=True)
            distance = np.dot(x_exp / x_sum, self.project).reshape(-1, 4) * stride

            if cls_score.shape[0] > NMS_PRE:
                max_scores = cls_score.max(axis=1)
                topk_inds = np.argsort(-max_scores)[:NMS_PRE]
                anchors = anchors[topk_inds, :]
                distance = distance[topk_inds, :]
                cls_score = cls_score[topk_inds, :]

            x1 = np.clip(anchors[:, 0] - distance[:, 0], 0.0, self.image_shape[1])
            y1 = np.clip(anchors[:, 1] - distance[:, 1], 0.0, self.image_shape[0])
            x2 = np.clip(anchors[:, 0] + distance[:, 2], 0.0, self.image_shape[1])
            y2 = np.clip(anchors[:, 1] + distance[:, 3], 0.0, self.image_shape[0])

            bboxes_levels.append(np.column_stack([x1, y1, x2, y2]))
            scores_levels.append(cls_score)

        boxes = np.concatenate(bboxes_levels, axis=0)
        scores = np.concatenate(scores_levels, axis=0)
        class_ids = np.argmax(scores, axis=1)
        confidences = np.max(scores, axis=1)

        order = np.argsort(-confidences)
        mask = confidences[order] >= threshold
        order = order[mask]
        return boxes[order], confidences[order], class_ids[order]


def _iou_xyxy(a: np.ndarray, b: np.ndarray) -> float:
    x1 = max(float(a[0]), float(b[0]))
    y1 = max(float(a[1]), float(b[1]))
    x2 = min(float(a[2]), float(b[2]))
    y2 = min(float(a[3]), float(b[3]))
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    union = (float(a[2]) - float(a[0])) * (float(a[3]) - float(a[1])) + (float(b[2]) - float(b[0])) * (
        float(b[3]) - float(b[1])
    ) - inter
    return inter / union if union > 0 else 0.0
