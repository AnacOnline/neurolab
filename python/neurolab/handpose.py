"""Hand landmark model — handpose_estimation_mediapipe_2023feb converted to ONNX.

Python port of the OpenCV Zoo reference implementation
(https://github.com/opencv/opencv_zoo, model zoo licence Apache-2.0).
Takes one palm row from :class:`neurolab.palm.PalmDetector` and returns the 21
hand landmarks, handedness and confidence in image pixels.
"""

from __future__ import annotations

import cv2
import numpy as np

PALM_LANDMARK_IDS = [0, 5, 9, 13, 17, 1, 2]
PALM_BASE = 0
MIDDLE_FINGER_BASE = 2
PALM_BOX_PRE_SHIFT_VECTOR = np.array([0.0, 0.0])
PALM_BOX_PRE_ENLARGE_FACTOR = 4.0
PALM_BOX_SHIFT_VECTOR = np.array([0.0, -0.4])
PALM_BOX_ENLARGE_FACTOR = 3.0
HAND_BOX_SHIFT_VECTOR = np.array([0.0, -0.1])
HAND_BOX_ENLARGE_FACTOR = 1.65


class HandPoseEstimator:
    def __init__(self, model_path: str) -> None:
        self.input_size = np.array([224, 224], dtype=np.float64)  # w, h
        self.model = cv2.dnn.readNet(model_path)

    def _crop_and_pad_from_palm(
        self, image: np.ndarray, palm_bbox: np.ndarray, for_rotation: bool = False
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        wh_palm_bbox = palm_bbox[1] - palm_bbox[0]
        shift_vector = PALM_BOX_PRE_SHIFT_VECTOR if for_rotation else PALM_BOX_SHIFT_VECTOR
        shift = shift_vector * wh_palm_bbox
        palm_bbox = palm_bbox + shift

        center_palm_bbox = np.sum(palm_bbox, axis=0) / 2
        wh_palm_bbox = palm_bbox[1] - palm_bbox[0]
        enlarge_scale = PALM_BOX_PRE_ENLARGE_FACTOR if for_rotation else PALM_BOX_ENLARGE_FACTOR
        new_half_size = wh_palm_bbox * enlarge_scale / 2
        palm_bbox = np.array([center_palm_bbox - new_half_size, center_palm_bbox + new_half_size])
        palm_bbox = palm_bbox.astype(np.int32)
        palm_bbox[:, 0] = np.clip(palm_bbox[:, 0], 0, image.shape[1])
        palm_bbox[:, 1] = np.clip(palm_bbox[:, 1], 0, image.shape[0])

        image = image[palm_bbox[0][1] : palm_bbox[1][1], palm_bbox[0][0] : palm_bbox[1][0], :]
        side_len = float(np.linalg.norm(image.shape[:2])) if for_rotation else float(max(image.shape[:2]))
        side_len = int(side_len)
        pad_h = side_len - image.shape[0]
        pad_w = side_len - image.shape[1]
        left = pad_w // 2
        top = pad_h // 2
        right = pad_w - left
        bottom = pad_h - top
        image = cv2.copyMakeBorder(image, top, bottom, left, right, cv2.BORDER_CONSTANT, value=(0, 0, 0))
        bias = palm_bbox[0] - [left, top]
        return image, palm_bbox, bias

    def _preprocess(self, image: np.ndarray, palm: np.ndarray):
        pad_bias = np.array([0, 0], dtype=np.int32)  # left, top
        palm_bbox = palm[0:4].reshape(2, 2)
        image, palm_bbox, bias = self._crop_and_pad_from_palm(image, palm_bbox, True)
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        pad_bias += bias

        palm_bbox = palm_bbox - pad_bias
        palm_landmarks = palm[4:18].reshape(7, 2) - pad_bias
        p1 = palm_landmarks[PALM_BASE]
        p2 = palm_landmarks[MIDDLE_FINGER_BASE]
        radians = np.pi / 2 - np.arctan2(-(p2[1] - p1[1]), p2[0] - p1[0])
        radians = radians - 2 * np.pi * np.floor((radians + np.pi) / (2 * np.pi))
        angle = np.rad2deg(radians)

        center_palm_bbox = np.sum(palm_bbox, axis=0) / 2
        rotation_matrix = cv2.getRotationMatrix2D(tuple(center_palm_bbox), angle, 1.0)
        rotated_image = cv2.warpAffine(image, rotation_matrix, (image.shape[1], image.shape[0]))

        homogeneous = np.c_[palm_landmarks, np.ones(palm_landmarks.shape[0])]
        rotated_palm_landmarks = np.array(
            [np.dot(homogeneous, rotation_matrix[0]), np.dot(homogeneous, rotation_matrix[1])]
        )
        rotated_palm_bbox = np.array(
            [np.amin(rotated_palm_landmarks, axis=1), np.amax(rotated_palm_landmarks, axis=1)]
        )

        crop, rotated_palm_bbox, _ = self._crop_and_pad_from_palm(rotated_image, rotated_palm_bbox)
        blob = cv2.resize(crop, dsize=(int(self.input_size[0]), int(self.input_size[1])), interpolation=cv2.INTER_AREA)
        blob = blob.astype(np.float32) / 255.0
        return blob[np.newaxis, :, :, :], rotated_palm_bbox, angle, rotation_matrix, pad_bias

    def infer(self, image: np.ndarray, palm: np.ndarray, conf_threshold: float = 0.8) -> dict | None:
        """Estimate 21 landmarks for one palm detection row; returns ``None`` below the confidence threshold."""
        input_blob, rotated_palm_bbox, angle, rotation_matrix, pad_bias = self._preprocess(image, palm)
        self.model.setInput(input_blob)
        output_blob = self.model.forward(self.model.getUnconnectedOutLayersNames())
        return self._postprocess(output_blob, rotated_palm_bbox, angle, rotation_matrix, pad_bias, conf_threshold)

    def _postprocess(
        self,
        blob: list[np.ndarray],
        rotated_palm_bbox: np.ndarray,
        angle: float,
        rotation_matrix: np.ndarray,
        pad_bias: np.ndarray,
        conf_threshold: float,
    ) -> dict | None:
        landmarks, conf, handedness, landmarks_word = blob
        conf = float(conf[0][0])
        if conf < conf_threshold:
            return None

        landmarks = landmarks[0].reshape(-1, 3).astype(np.float64)  # 21 × (x, y, z)
        landmarks_word = landmarks_word[0].reshape(-1, 3).astype(np.float64)

        wh_rotated_palm_bbox = rotated_palm_bbox[1] - rotated_palm_bbox[0]
        scale_factor = wh_rotated_palm_bbox / self.input_size
        landmarks[:, :2] = (landmarks[:, :2] - self.input_size / 2) * max(scale_factor)
        landmarks[:, 2] = landmarks[:, 2] * max(scale_factor)
        coords_rotation_matrix = cv2.getRotationMatrix2D((0, 0), angle, 1.0)
        rotated_landmarks = np.dot(landmarks[:, :2], coords_rotation_matrix[:, :2])
        rotated_landmarks = np.c_[rotated_landmarks, landmarks[:, 2]]
        rotated_landmarks_world = np.dot(landmarks_word[:, :2], coords_rotation_matrix[:, :2])
        rotated_landmarks_world = np.c_[rotated_landmarks_world, landmarks_word[:, 2]]

        rotation_component = np.array(
            [[rotation_matrix[0][0], rotation_matrix[1][0]], [rotation_matrix[0][1], rotation_matrix[1][1]]]
        )
        translation_component = np.array([rotation_matrix[0][2], rotation_matrix[1][2]])
        inverted_translation = np.array(
            [
                -np.dot(rotation_component[0], translation_component),
                -np.dot(rotation_component[1], translation_component),
            ]
        )
        inverse_rotation_matrix = np.c_[rotation_component, inverted_translation]
        center = np.append(np.sum(rotated_palm_bbox, axis=0) / 2, 1)
        original_center = np.array(
            [np.dot(center, inverse_rotation_matrix[0]), np.dot(center, inverse_rotation_matrix[1])]
        )
        landmarks[:, :2] = rotated_landmarks[:, :2] + original_center + pad_bias

        bbox = np.array([np.amin(landmarks[:, :2], axis=0), np.amax(landmarks[:, :2], axis=0)])
        wh_bbox = bbox[1] - bbox[0]
        bbox = bbox + HAND_BOX_SHIFT_VECTOR * wh_bbox
        center_bbox = np.sum(bbox, axis=0) / 2
        wh_bbox = bbox[1] - bbox[0]
        new_half_size = wh_bbox * HAND_BOX_ENLARGE_FACTOR / 2
        bbox = np.array([center_bbox - new_half_size, center_bbox + new_half_size])

        raw_handedness = float(handedness[0][0])
        return {
            "bbox": [float(bbox[0][0]), float(bbox[0][1]), float(bbox[1][0]), float(bbox[1][1])],
            "landmarks": landmarks,  # (21, 3) screen landmarks, image pixels
            "world_landmarks": rotated_landmarks_world,  # (21, 3) metric, relative to the hand
            "handedness": "Left" if raw_handedness <= 0.5 else "Right",
            "handedness_score": raw_handedness,
            "score": conf,
        }
