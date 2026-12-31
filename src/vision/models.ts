/**
 * Static runtime assets served same-origin from public/ and shared by the
 * worker, the engine and the documentation-facing UI.
 */

/** ONNX model files loaded by the Python pipeline (keys match neurolab.pipeline.MODEL_FILES). */
export const MODEL_FILES = {
  face: 'face_detection_yunet_2023mar.onnx',
  palm: 'palm_detection_mediapipe_2023feb.onnx',
  handpose: 'handpose_estimation_mediapipe_2023feb.onnx',
  person: 'person_detection_mediapipe_2023mar.onnx',
  pose: 'pose_estimation_mediapipe_2023mar.onnx',
  object: 'object_detection_nanodet_2022nov.onnx',
} as const;

export type ModelKey = keyof typeof MODEL_FILES;

/** Directory (relative to the deployed page) holding the ONNX models. */
export const MODELS_BASE_PATH = 'models/';

/** Directory holding the vendored Pyodide runtime and wheels. */
export const PYODIDE_BASE_PATH = 'vendor/pyodide/';

/** Stored zip archive of the Python package python/neurolab (built by npm run export:python). */
export const PYTHON_ARCHIVE_PATH = 'python/neurolab.zip';

/** Pinned runtime versions displayed in the UI and docs. */
export const RUNTIME_VERSIONS = {
  pyodide: '314.0.8',
  python: '3.14.2',
  opencv: '4.11.0',
  numpy: '2.4.6',
} as const;

/** Backend label reported for every pipeline handled by the Python worker. */
export const RUNTIME_LABEL = 'Pyodide (WASM)';

/** Longest side, in pixels, of the JPEG frames sent to Python. */
export const FRAME_MAX_SIDE = 640;

/** JPEG quality used when the worker encodes the camera frame. */
export const FRAME_JPEG_QUALITY = 0.85;
