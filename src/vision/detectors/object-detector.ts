import { assetUrl } from '../assets';
import { YOLOX_INPUT_SIZE, YOLOX_MODEL_FILE, YOLOX_PAD_VALUE } from '../objectConfig';
import { clamp } from '../performance';
import type { RawObject } from '../types';
import type {
  ObjectBackend,
  ObjectDetectRequest,
  ObjectWorkerDetection,
  ObjectWorkerRequest,
  ObjectWorkerResponse,
} from '../workers/objectProtocol';
import type { Detector } from './Detector';

export interface ObjectDetectorOptions {
  threshold: number;
  nmsIou: number;
}

interface PendingRequest {
  resolve: (detections: ObjectWorkerDetection[]) => void;
  reject: (error: Error) => void;
}

/**
 * Main-thread client for the object detection Web Worker.
 * Prepares the 416×416 letterboxed frame and transfers it as an ImageBitmap.
 */
export class ObjectDetector implements Detector<RawObject> {
  readonly id = 'object' as const;

  private worker: Worker | null = null;
  private ready = false;
  private backendName: ObjectBackend = 'WASM';
  private threshold: number;
  private nmsIou: number;
  private initPromise: Promise<void> | null = null;
  private initResolve: (() => void) | null = null;
  private initReject: ((error: Error) => void) | null = null;
  private nextRequestId = 1;
  private pending = new Map<number, PendingRequest>();
  private canvas: OffscreenCanvas | null = null;

  private handleMessage = (event: MessageEvent<ObjectWorkerResponse>): void => {
    const message = event.data;
    switch (message.type) {
      case 'ready':
        this.ready = true;
        this.backendName = message.backend;
        this.initResolve?.();
        break;
      case 'init-error':
        this.initReject?.(new Error(message.message));
        break;
      case 'result': {
        const request = this.pending.get(message.requestId);
        if (request) {
          this.pending.delete(message.requestId);
          this.backendName = message.backend;
          request.resolve(message.detections);
        }
        break;
      }
      case 'detect-error': {
        const request = this.pending.get(message.requestId);
        if (request) {
          this.pending.delete(message.requestId);
          request.reject(new Error(message.message));
        }
        break;
      }
    }
  };

  constructor(options: ObjectDetectorOptions) {
    this.threshold = clamp(options.threshold, 0.05, 0.95);
    this.nmsIou = clamp(options.nmsIou, 0.1, 0.9);
  }

  get backend(): string {
    return this.backendName;
  }

  async init(): Promise<void> {
    if (this.ready) return;
    if (this.initPromise) return this.initPromise;

    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
      throw new Error('This browser does not support Web Workers with OffscreenCanvas.');
    }

    this.initPromise = new Promise<void>((resolve, reject) => {
      this.initResolve = resolve;
      this.initReject = reject;

      const worker = new Worker(new URL('../workers/object-worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = this.handleMessage;
      worker.onerror = (event) => {
        this.initReject?.(new Error(event.message || 'Object detection worker failed to start.'));
      };
      this.worker = worker;

      const request: ObjectWorkerRequest = {
        type: 'init',
        modelUrl: assetUrl(YOLOX_MODEL_FILE),
        wasmBase: assetUrl('vendor/ort/'),
      };
      worker.postMessage(request);
    }).catch((error: unknown) => {
      this.initPromise = null;
      this.worker?.terminate();
      this.worker = null;
      for (const request of this.pending.values()) {
        request.reject(new Error('Object detector failed to initialize.'));
      }
      this.pending.clear();
      throw error instanceof Error ? error : new Error('Object detector failed to initialize.');
    });

    return this.initPromise;
  }

  async detect(video: HTMLVideoElement, _timestampMs: number): Promise<RawObject[]> {
    if (!this.worker || !this.ready) return [];

    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    if (!videoWidth || !videoHeight) return [];

    if (!this.canvas) {
      this.canvas = new OffscreenCanvas(YOLOX_INPUT_SIZE, YOLOX_INPUT_SIZE);
    }
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('2D canvas context is unavailable.');

    // Letterbox to the top-left with gray padding, exactly like the official YOLOX preprocessing.
    const scale = Math.min(YOLOX_INPUT_SIZE / videoWidth, YOLOX_INPUT_SIZE / videoHeight);
    const drawWidth = Math.max(1, Math.round(videoWidth * scale));
    const drawHeight = Math.max(1, Math.round(videoHeight * scale));
    context.fillStyle = `rgb(${YOLOX_PAD_VALUE}, ${YOLOX_PAD_VALUE}, ${YOLOX_PAD_VALUE})`;
    context.fillRect(0, 0, YOLOX_INPUT_SIZE, YOLOX_INPUT_SIZE);
    context.drawImage(video, 0, 0, videoWidth, videoHeight, 0, 0, drawWidth, drawHeight);

    const bitmap = this.canvas.transferToImageBitmap();
    const requestId = this.nextRequestId;
    this.nextRequestId += 1;

    const detections = await new Promise<ObjectWorkerDetection[]>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      const request: ObjectDetectRequest = {
        type: 'detect',
        requestId,
        bitmap,
        videoWidth,
        videoHeight,
        scale,
        threshold: this.threshold,
        nmsIou: this.nmsIou,
      };
      this.worker?.postMessage(request, [bitmap]);
    });

    return detections.map((detection) => ({
      box: detection.box,
      score: detection.score,
      classId: detection.classId,
      className: detection.className,
    }));
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.initPromise = null;
    this.initResolve = null;
    this.initReject = null;
    for (const request of this.pending.values()) {
      request.reject(new Error('Object detector closed.'));
    }
    this.pending.clear();
  }
}
