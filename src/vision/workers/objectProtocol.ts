import type { Box } from '../types';

/** Message protocol between the object detector (main thread) and its Web Worker. */

export interface ObjectInitRequest {
  type: 'init';
  modelUrl: string;
  wasmBase: string;
}

export interface ObjectDetectRequest {
  type: 'detect';
  requestId: number;
  /** 416×416 letterboxed frame (top-left aligned, gray padding). */
  bitmap: ImageBitmap;
  videoWidth: number;
  videoHeight: number;
  /** ratio between model input pixels and video pixels. */
  scale: number;
  threshold: number;
  nmsIou: number;
}

export type ObjectWorkerRequest = ObjectInitRequest | ObjectDetectRequest;

export type ObjectBackend = 'WebGPU' | 'WASM';

export interface ObjectReadyResponse {
  type: 'ready';
  backend: ObjectBackend;
}

export interface ObjectInitErrorResponse {
  type: 'init-error';
  message: string;
}

export interface ObjectWorkerDetection {
  box: Box;
  score: number;
  classId: number;
  className: string;
}

export interface ObjectDetectResponse {
  type: 'result';
  requestId: number;
  backend: ObjectBackend;
  detections: ObjectWorkerDetection[];
  inferenceMs: number;
}

export interface ObjectDetectErrorResponse {
  type: 'detect-error';
  requestId: number;
  message: string;
}

export type ObjectWorkerResponse =
  | ObjectReadyResponse
  | ObjectInitErrorResponse
  | ObjectDetectResponse
  | ObjectDetectErrorResponse;
