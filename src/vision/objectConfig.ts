/** Shared constants for the YOLOX-Tiny object detector (client + worker). */

export const YOLOX_MODEL_FILE = 'models/yolox_tiny.onnx';
export const YOLOX_INPUT_SIZE = 416;
/** YOLOX pads the resized frame with gray (114) on the right and bottom edges. */
export const YOLOX_PAD_VALUE = 114;
/** Number of anchors produced by the 416×416 input: 52² + 26² + 13². */
export const YOLOX_OUTPUT_ROWS = 3549;
/** 4 box values + 1 objectness + 80 COCO class scores. */
export const YOLOX_OUTPUT_COLUMNS = 85;
export const YOLOX_NUM_CLASSES = 80;
