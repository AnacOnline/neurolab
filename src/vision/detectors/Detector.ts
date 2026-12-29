import type { PipelineId } from '../types';

/**
 * Contract implemented by every vision detector adapter.
 * The engine owns scheduling, tracking and rendering; a detector only runs
 * its model and returns raw detections in video pixel coordinates.
 */
export interface Detector<TRaw> {
  readonly id: PipelineId;
  /** Backend actually in use, e.g. "GPU", "CPU", "WebGPU", "WASM". */
  readonly backend: string;
  /** Load the model and prepare the runtime. Safe to call once per instance. */
  init(): Promise<void>;
  /**
   * Run one inference on the current video frame.
   * `timestampMs` must strictly increase between calls to a given MediaPipe task.
   */
  detect(video: HTMLVideoElement, timestampMs: number): TRaw[] | Promise<TRaw[]>;
  /** Release model and runtime resources. */
  close(): void;
}
