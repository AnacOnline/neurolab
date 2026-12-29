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
    modelFile: 'models/face_landmarker.task',
    modelName: 'MediaPipe Face Landmarker',
    description: 'Multi-face boxes, 478 facial landmarks, head orientation and stable track IDs.',
    route: '/face',
  },
  hand: {
    name: 'Hand Detection',
    shortName: 'Hand',
    modelFile: 'models/hand_landmarker.task',
    modelName: 'MediaPipe Hand Landmarker',
    description: 'Up to two hands, 21 landmarks each, left/right handedness, finger count and track IDs.',
    route: '/hand',
  },
  gesture: {
    name: 'Gesture Recognition',
    shortName: 'Gesture',
    modelFile: '',
    modelName: 'Geometric landmark classifier',
    description: 'Seven gestures recognized from hand landmarks with majority-vote smoothing.',
    route: '/hand',
  },
  object: {
    name: 'Object Detection',
    shortName: 'Object',
    modelFile: 'models/yolox_tiny.onnx',
    modelName: 'YOLOX-Tiny · ONNX Runtime Web',
    description: '80 COCO classes detected by YOLOX inside a Web Worker with WebGPU or WASM.',
    route: '/object',
  },
  pose: {
    name: 'Pose Detection',
    shortName: 'Pose',
    modelFile: 'models/pose_landmarker_lite.task',
    modelName: 'MediaPipe Pose Landmarker Lite',
    description: '33 body landmarks per person, skeleton overlay, posture recognition and track IDs.',
    route: '/pose',
  },
};

export const MODULE_ORDER: ModuleId[] = ['face', 'hand', 'gesture', 'object', 'pose'];
