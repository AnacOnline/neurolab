"""Palm detector — MediaPipe palm_detection_mediapipe_2023feb converted to ONNX.

Python port of the OpenCV Zoo reference implementation
(https://github.com/opencv/opencv_zoo, model zoo licence Apache-2.0).
Returns palm bounding boxes, 7 palm landmarks and scores in image pixels.
"""

from __future__ import annotations

import cv2
import numpy as np

from .anchors_palm import ANCHORS

INPUT_SIZE = 192  # square input, pixels


class PalmDetector:
    def __init__(self, model_path: str) -> None:
        self.input_size = np.array([INPUT_SIZE, INPUT_SIZE], dtype=np.float64)  # w, h
        self.anchors = ANCHORS
        self.model = cv2.dnn.readNet(model_path)

    def _preprocess(self, image: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        pad_bias = np.array([0.0, 0.0])  # left, top in original pixels
        ratio = min(self.input_size / image.shape[:2])
        if image.shape[0] != INPUT_SIZE or image.shape[1] != INPUT_SIZE:
            ratio_size = (np.array(image.shape[:2]) * ratio).astype(np.int32)
            resized = cv2.resize(image, (int(ratio_size[1]), int(ratio_size[0])))
            pad_h = INPUT_SIZE - int(ratio_size[0])
            pad_w = INPUT_SIZE - int(ratio_size[1])
            left = pad_w // 2
            top = pad_h // 2
            pad_bias[0] = left
            pad_bias[1] = top
            resized = cv2.copyMakeBorder(
                resized, top, pad_h - top, left, pad_w - left, cv2.BORDER_CONSTANT, value=(0, 0, 0)
            )
        else:
            resized = image
        rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        pad_bias = (pad_bias / ratio).astype(np.int32)
        return rgb[np.newaxis, :, :, :], pad_bias

    def infer(
        self,
        image: np.ndarray,
        score_threshold: float = 0.5,
        nms_threshold: float = 0.3,
        top_k: int = 5000,
    ) -> np.ndarray:
        """Detect palms; returns an (N, 19) array ``[x1, y1, x2, y2, 7×(x, y), score]``."""
        h, w = image.shape[:2]
        input_blob, pad_bias = self._preprocess(image)

        self.model.setInput(input_blob)
        output_blob = self.model.forward(self.model.getUnconnectedOutLayersNames())
        return self._postprocess(output_blob, np.array([w, h]), pad_bias, score_threshold, nms_threshold, top_k)

    def _postprocess(
        self,
        output_blob: list[np.ndarray],
        original_shape: np.ndarray,
        pad_bias: np.ndarray,
        score_threshold: float,
        nms_threshold: float,
        top_k: int,
    ) -> np.ndarray:
        score = output_blob[1][0, :, 0].astype(np.float64)
        box_delta = output_blob[0][0, :, 0:4]
        landmark_delta = output_blob[0][0, :, 4:]
        scale = float(max(original_shape))

        score = 1.0 / (1.0 + np.exp(-score))

        cxy_delta = box_delta[:, :2] / self.input_size
        wh_delta = box_delta[:, 2:] / self.input_size
        xy1 = (cxy_delta - wh_delta / 2 + self.anchors) * scale
        xy2 = (cxy_delta + wh_delta / 2 + self.anchors) * scale
        boxes = np.concatenate([xy1, xy2], axis=1)
        boxes -= [pad_bias[0], pad_bias[1], pad_bias[0], pad_bias[1]]

        keep_idx = cv2.dnn.NMSBoxes(boxes, score, score_threshold, nms_threshold, top_k=top_k)
        keep_idx = np.asarray(keep_idx).reshape(-1)
        if keep_idx.size == 0:
            return np.empty(shape=(0, 19), dtype=np.float64)

        selected_score = score[keep_idx]
        selected_box = boxes[keep_idx]
        selected_landmarks = landmark_delta[keep_idx].reshape(-1, 7, 2) / self.input_size
        selected_anchors = self.anchors[keep_idx]
        for idx, landmark in enumerate(selected_landmarks):
            landmark += selected_anchors[idx]
        selected_landmarks = selected_landmarks * scale - pad_bias

        return np.c_[
            selected_box.reshape(-1, 4),
            selected_landmarks.reshape(-1, 14),
            selected_score.reshape(-1, 1),
        ]
