import type {
  FramePipelineConfig,
  PyodideDetectRequest,
  PyodideErrorResponse,
  PyodideInitConfig,
  PyodideResultResponse,
  PyodideWorkerRequest,
  PyodideWorkerResponse,
  RuntimeInfo,
} from './workers/pyodideProtocol';
import type { PipelineId } from './types';

export interface PyodideDetectInput {
  requestId: number;
  bitmap: ImageBitmap;
  videoWidth: number;
  videoHeight: number;
  modules: PipelineId[];
  config: FramePipelineConfig;
}

export interface PyodideClientHandlers {
  onResult: (message: PyodideResultResponse) => void;
  onDetectError: (message: PyodideErrorResponse) => void;
  /** Unrecoverable runtime failure (worker crash / uncaught script error). */
  onFatalError: (message: string) => void;
}

/**
 * Thin main-thread facade over the Pyodide Web Worker.
 *
 * The worker is created once and stays warm across camera stop/start; the
 * engine terminates it only on dispose or when restarting a failed runtime.
 */
export class PyodideClient {
  private readonly config: PyodideInitConfig;
  private readonly worker: Worker;
  private readonly handlers: PyodideClientHandlers;
  private pendingInit: { resolve: (info: RuntimeInfo) => void; reject: (error: Error) => void } | null = null;
  private started = false;
  private disposed = false;

  constructor(config: PyodideInitConfig, handlers: PyodideClientHandlers) {
    this.config = config;
    this.handlers = handlers;
    this.worker = new Worker(new URL('./workers/pyodide-worker.ts', import.meta.url), {
      type: 'module',
      name: 'neurolab-pyodide',
    });
    this.worker.onmessage = (event: MessageEvent<PyodideWorkerResponse>) => this.handleMessage(event.data);
    this.worker.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      const message = event.message ? `Python worker error: ${event.message}` : 'The Python worker could not be started or crashed.';
      this.handleFatal(message);
    };
    this.worker.onmessageerror = () => {
      this.handleFatal('The Python worker sent a message that could not be deserialized.');
    };
  }

  /** Boot Pyodide and load OpenCV + the ONNX models; resolves when the worker is ready. */
  ready(): Promise<RuntimeInfo> {
    return new Promise<RuntimeInfo>((resolve, reject) => {
      if (this.disposed) {
        reject(new Error('The Python worker has been terminated.'));
        return;
      }
      if (this.started) {
        reject(new Error('The Python runtime is already starting.'));
        return;
      }
      this.started = true;
      this.pendingInit = { resolve, reject };
      const initRequest: PyodideWorkerRequest = { type: 'init', config: this.config };
      this.worker.postMessage(initRequest);
    });
  }

  /** Send one frame to Python; the bitmap is transferred to the worker. */
  detect(input: PyodideDetectInput): void {
    if (this.disposed) return;
    const request: PyodideDetectRequest = { type: 'detect', ...input };
    this.worker.postMessage(request, [input.bitmap]);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.worker.onmessage = null;
    this.worker.onerror = null;
    this.worker.onmessageerror = null;
    this.worker.terminate();
    if (this.pendingInit) {
      this.pendingInit.reject(new Error('The Python runtime was stopped.'));
      this.pendingInit = null;
    }
  }

  private handleFatal(message: string): void {
    if (this.disposed) return;
    if (this.pendingInit) {
      const pending = this.pendingInit;
      this.pendingInit = null;
      pending.reject(new Error(message));
      return;
    }
    this.handlers.onFatalError(message);
  }

  private handleMessage(message: PyodideWorkerResponse): void {
    if (this.disposed) return;

    switch (message.type) {
      case 'ready': {
        const pending = this.pendingInit;
        this.pendingInit = null;
        pending?.resolve(message.info);
        break;
      }
      case 'init-error': {
        const pending = this.pendingInit;
        this.pendingInit = null;
        pending?.reject(new Error(message.message));
        break;
      }
      case 'result':
        this.handlers.onResult(message);
        break;
      case 'error':
        this.handlers.onDetectError(message);
        break;
      default:
        break;
    }
  }
}
