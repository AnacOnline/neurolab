"""Pose landmark model — pose_estimation_mediapipe_2023mar converted to ONNX.

Python port of the OpenCV Zoo reference implementation
(https://github.com/opencv/opencv_zoo, model zoo licence Apache-2.0).
Takes one person row from :class:`neurolab.persondet.PersonDetector` and returns
33 body landmarks with visibility/presence scores in image pixels.
"""

from __future__ import annotations

import cv2
import numpy as np

INPUT_SIZE = 256  # square input, pixels
PERSON_BOX_PRE_ENLARGE_FACTOR = 1.0
PERSON_BOX_ENLARGE_FACTOR = 1.25
NUM_KEYPOINTS = 33


class PoseEstimator:
    def __init__(self, model_path: str) -> None:
        self.input_size = np.array([INPUT_SIZE, INPUT_SIZE], dtype=np.float64)  # w, h
        self.model = cv2.dnn.readNet(model_path)

    def _preprocess(self, image: np.ndarray, person: np.ndarray):
        pad_bias = np.array([0, 0], dtype=np.int32)  # left, top
        person_keypoints = person[4:12].reshape(-1, 2)
        mid_hip_point = person_keypoints[0].copy()
        full_body_point = person_keypoints[1].copy()

        # RoI centred on the hip, sized from the hip -> full-body distance.
        full_dist = np.linalg.norm(mid_hip_point - full_body_point)
        full_bbox = np.array([mid_hip_point - full_dist, mid_hip_point + full_dist], np.int32)
        center_bbox = np.sum(full_bbox, axis=0) / 2
        wh_bbox = full_bbox[1] - full_bbox[0]
        new_half_size = wh_bbox * PERSON_BOX_PRE_ENLARGE_FACTOR / 2
        full_bbox = np.array([center_bbox - new_half_size, center_bbox + new_half_size], np.int32)

        person_bbox = full_bbox.copy()
        person_bbox[:, 0] = np.clip(person_bbox[:, 0], 0, image.shape[1])
        person_bbox[:, 1] = np.clip(person_bbox[:, 1], 0, image.shape[0])

        crop = image[person_bbox[0][1] : person_bbox[1][1], person_bbox[0][0] : person_bbox[1][0], :]
        # The clipped box can only be smaller than the nominal RoI, so the paddings are >= 0.
        left, top = person_bbox[0] - full_bbox[0]
        right, bottom = full_bbox[1] - person_bbox[1]
        crop = cv2.copyMakeBorder(crop, top, bottom, left, right, cv2.BORDER_CONSTANT, value=(0, 0, 0))
        pad_bias += person_bbox[0] - [left, top]

        mid_hip_point = mid_hip_point - pad_bias
        full_body_point = full_body_point - pad_bias
        radians = np.pi / 2 - np.arctan2(-(full_body_point[1] - mid_hip_point[1]), full_body_point[0] - mid_hip_point[0])
        radians = radians - 2 * np.pi * np.floor((radians + np.pi) / (2 * np.pi))
        angle = np.rad2deg(radians)

        rotation_matrix = cv2.getRotationMatrix2D(tuple(mid_hip_point), angle, 1.0)
        rotated_image = cv2.warpAffine(crop, rotation_matrix, (crop.shape[1], crop.shape[0]))
        blob = cv2.resize(rotated_image, dsize=(INPUT_SIZE, INPUT_SIZE), interpolation=cv2.INTER_AREA).astype(np.float32)
        rotated_person_bbox = np.array([[0, 0], [crop.shape[1], crop.shape[0]]], dtype=np.int32)
        blob = cv2.cvtColor(blob, cv2.COLOR_BGR2RGB) / 255.0
        return blob[np.newaxis, :, :, :], rotated_person_bbox, angle, rotation_matrix, pad_bias

    def infer(self, image: np.ndarray, person: np.ndarray, conf_threshold: float = 0.5) -> dict | None:
        """Estimate 33 landmarks for one person row; returns ``None`` below ``conf_threshold``."""
        h, w = image.shape[:2]
        input_blob, rotated_person_bbox, angle, rotation_matrix, pad_bias = self._preprocess(image, person)
        self.model.setInput(input_blob)
        output_blob = self.model.forward(self.model.getUnconnectedOutLayersNames())
        return self._postprocess(
            output_blob, rotated_person_bbox, angle, rotation_matrix, pad_bias, np.array([w, h]), conf_threshold
        )

    def _postprocess(
        self,
        blob: list[np.ndarray],
        rotated_person_bbox: np.ndarray,
        angle: float,
        rotation_matrix: np.ndarray,
        pad_bias: np.ndarray,
        img_size: np.ndarray,
        conf_threshold: float,
    ) -> dict | None:
        landmarks, conf, _mask, _heatmap, landmarks_word = blob
        conf = float(conf[0][0])
        if conf < conf_threshold:
            return None

        landmarks = landmarks[0].reshape(-1, 5).astype(np.float64)  # 39 × (x, y, z, visibility, presence)
        landmarks_word = landmarks_word[0].reshape(-1, 3).astype(np.float64)

        # Recover sigmoid scores for visibility and presence.
        landmarks[:, 3:] = 1.0 / (1.0 + np.exp(-landmarks[:, 3:]))

        wh_rotated_person_bbox = rotated_person_bbox[1] - rotated_person_bbox[0]
        scale_factor = wh_rotated_person_bbox / self.input_size
        landmarks[:, :2] = (landmarks[:, :2] - self.input_size / 2) * scale_factor
        landmarks[:, 2] = landmarks[:, 2] * max(scale_factor)
        coords_rotation_matrix = cv2.getRotationMatrix2D((0, 0), angle, 1.0)
        rotated_landmarks = np.dot(landmarks[:, :2], coords_rotation_matrix[:, :2])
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
        center = np.append(np.sum(rotated_person_bbox, axis=0) / 2, 1)
        original_center = np.array(
            [np.dot(center, inverse_rotation_matrix[0]), np.dot(center, inverse_rotation_matrix[1])]
        )
        landmarks[:, :2] = rotated_landmarks[:, :2] + original_center + pad_bias

        return {
            "landmarks": landmarks[:NUM_KEYPOINTS],  # (33, 5): x, y, z, visibility, presence
            "world_landmarks": rotated_landmarks_world[:NUM_KEYPOINTS],
            "score": conf,
        }
