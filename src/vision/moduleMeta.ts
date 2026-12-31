import type { ModuleId } from './types';

export interface ModuleMeta {
  /** Full display name. */
  name: string;
  /** Short name used in chips and lists. */
  shortName: string;
  /** Model file relative to the site root (empty for rule-based modules). */
  modelFile: string;
  /** Human readable model / method name. */
  modelName: string;
  /** One-line description of what the module does. */
  description: string;
  /** Hash route of the dedicated view. */
  route: string;
}

export const MODULE_META: Record<ModuleId, ModuleMeta> = {
  face: {
    name: 'Face Detection',
    shortName: 'Face',
    modelFile: 'models/face_detection_yunet_2023mar.onnx',
    modelName: 'YuNet · OpenCV FaceDetectorYN (Python)',
    description: 'Up to five faces with boxes, five key points, heuristic head orientation and stable track IDs.',
    route: '/face',
  },
  hand: {
    name: 'Hand Detection',
    shortName: 'Hand',
    modelFile: 'models/palm_detection_mediapipe_2023feb.onnx',
    modelName: 'MediaPipe Palm + Hand Pose · OpenCV DNN (Python)',
    description: 'Up to two hands, 21 landmarks each, left/right handedness, finger count and track IDs.',
    route: '/hand',
  },
  gesture: {
    name: 'Gesture Recognition',
    shortName: 'Gesture',
    modelFile: '',
    modelName: 'Python geometric classifier',
    description: 'Seven gestures recognized from hand landmarks with majority-vote smoothing.',
    route: '/hand',
  },
  object: {
    name: 'Object Detection',
    shortName: 'Object',
    modelFile: 'models/object_detection_nanodet_2022nov.onnx',
    modelName: 'NanoDet-m-plus 1.5× · OpenCV DNN (Python)',
    description: '80 COCO classes detected by NanoDet in Python, executed in a Web Worker via Pyodide.',
    route: '/object',
  },
  pose: {
    name: 'Pose Detection',
    shortName: 'Pose',
    modelFile: 'models/pose_estimation_mediapipe_2023mar.onnx',
    modelName: 'MediaPipe Person + Pose · OpenCV DNN (Python)',
    description: '33 body landmarks per person, skeleton overlay, posture recognition and track IDs.',
    route: '/pose',
  },
};

export const MODULE_ORDER: ModuleId[] = ['face', 'hand', 'gesture', 'object', 'pose'];
