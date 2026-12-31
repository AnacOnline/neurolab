import type { FrameResults, PipelineId } from '../types';

/**
 * Message protocol between the vision engine (main thread) and the Pyodide
 * Web Worker that executes the Python computer-vision package.
 */

export interface PyodideInitConfig {
  /** Absolute URL of the vendored Pyodide directory (trailing slash included). */
  indexUrl: string;
  /** Absolute URL of python/neurolab.zip. */
  pythonZipUrl: string;
  /** Absolute URL of the models directory (trailing slash included). */
  modelsBaseUrl: string;
  /** Model key → ONNX file name inside the models directory. */
  modelFiles: Record<string, string>;
}

/** Per-frame thresholds forwarded to Python; Python owns the tracking state. */
export interface FramePipelineConfig {
  face: { threshold: number };
  hand: { threshold: number };
  object: { threshold: number; nmsIou: number };
  pose: { threshold: number };
  gesture: { enabled: boolean };
  /** Pipelines whose trackers / smoother must be cleared before running this frame. */
  reset: Array<PipelineId | 'all'>;
}

export interface RuntimeInfo {
  neurolab: string;
  pyodide: string;
  python: string;
  opencv: string;
  numpy: string;
}

export interface PyodideInitRequest {
  type: 'init';
  config: PyodideInitConfig;
}

export interface PyodideDetectRequest {
  type: 'detect';
  requestId: number;
  /** Raw camera frame, downscaled and JPEG-encoded inside the worker. */
  bitmap: ImageBitmap;
  videoWidth: number;
  videoHeight: number;
  modules: PipelineId[];
  config: FramePipelineConfig;
}

export type PyodideWorkerRequest = PyodideInitRequest | PyodideDetectRequest;

export interface PyodideReadyResponse {
  type: 'ready';
  info: RuntimeInfo;
}

export interface PyodideInitErrorResponse {
  type: 'init-error';
  message: string;
}

export interface PyodideResultResponse {
  type: 'result';
  requestId: number;
  /** Tracked detections in original video pixel coordinates, keyed by pipeline. */
  results: Partial<FrameResults>;
  /** Per-pipeline Python errors; other pipelines keep running. */
  errors: Partial<Record<PipelineId, string>>;
  /** Python-measured durations in milliseconds. */
  timings: Partial<Record<PipelineId | 'gesture', number>>;
}

export interface PyodideErrorResponse {
  type: 'error';
  requestId: number;
  message: string;
}

export type PyodideWorkerResponse =
  | PyodideReadyResponse
  | PyodideInitErrorResponse
  | PyodideResultResponse
  | PyodideErrorResponse;

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
