/**
 * Object detection Web Worker.
 *
 * Runs YOLOX-Tiny through ONNX Runtime Web off the main thread:
 *   ImageBitmap (416×416, letterboxed) → BGR float tensor → ONNX → decode → class-wise NMS
 *
 * WebGPU is requested first; if it is unavailable or fails, the WASM backend is used.
 */
import * as ort from 'onnxruntime-web';
import { COCO_CLASSES } from '../cocoClasses';
import { YOLOX_INPUT_SIZE } from '../objectConfig';
import type {
  ObjectBackend,
  ObjectDetectRequest,
  ObjectInitRequest,
  ObjectWorkerDetection,
  ObjectWorkerRequest,
  ObjectWorkerResponse,
} from './objectProtocol';

const worker = self as unknown as {
  postMessage(message: ObjectWorkerResponse): void;
  onmessage: ((event: MessageEvent<ObjectWorkerRequest>) => void) | null;
};

/** YOLOX feature pyramid strides, matching the 3549 output rows for a 416px input. */
const DECODE_STRIDES = [8, 16, 32] as const;

let session: ort.InferenceSession | null = null;
let backend: ObjectBackend = 'WASM';
let modelUrl = '';
let forceWasm = false;
let canvas: OffscreenCanvas | null = null;
let context2d: OffscreenCanvasRenderingContext2D | null = null;

type OutputMap = Awaited<ReturnType<ort.InferenceSession['run']>>;

interface Candidate {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  score: number;
  classId: number;
  className: string;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function configureRuntime(wasmBase: string): void {
  // wasmPaths can be a directory URL; the ORT bundle loads its matching .mjs + .wasm from there.
  ort.env.wasm.wasmPaths = wasmBase.endsWith('/') ? wasmBase : `${wasmBase}/`;
  // GitHub Pages does not send COOP/COEP headers, so SharedArrayBuffer is unavailable.
  ort.env.wasm.numThreads = 1;
  ort.env.logLevel = 'error';
}

async function hasWebGpu(): Promise<boolean> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } }).gpu;
    if (!gpu) return false;
    const adapter = await gpu.requestAdapter();
    return adapter !== null;
  } catch {
    return false;
  }
}

async function createSession(useWebGpu: boolean): Promise<ort.InferenceSession> {
  const executionProviders: Array<'webgpu' | 'wasm'> = [useWebGpu ? 'webgpu' : 'wasm'];
  return ort.InferenceSession.create(modelUrl, {
    executionProviders,
    graphOptimizationLevel: 'all',
  });
}

async function initialize(request: ObjectInitRequest): Promise<void> {
  modelUrl = request.modelUrl;
  configureRuntime(request.wasmBase);

  if (!forceWasm && (await hasWebGpu())) {
    try {
      session = await createSession(true);
      backend = 'WebGPU';
      worker.postMessage({ type: 'ready', backend });
      return;
    } catch {
      session = null; // fall through to WASM
    }
  }

  session = await createSession(false);
  backend = 'WASM';
  worker.postMessage({ type: 'ready', backend });
}

async function runInference(request: ObjectDetectRequest): Promise<OutputMap> {
  if (!session) throw new Error('YOLOX session is not initialized.');

  const size = YOLOX_INPUT_SIZE;
  if (!canvas) {
    canvas = new OffscreenCanvas(size, size);
    context2d = canvas.getContext('2d', { willReadFrequently: true });
  }
  if (!context2d) throw new Error('2D canvas context is unavailable in this worker.');

  context2d.drawImage(request.bitmap, 0, 0, size, size);
  const { data } = context2d.getImageData(0, 0, size, size);
  const area = size * size;
  const input = new Float32Array(3 * area);

  // Official YOLOX preprocessing: raw 0–255 pixel values (no /255), BGR channel order.
  for (let i = 0, p = 0; i < area; i += 1, p += 4) {
    input[i] = data[p + 2];
    input[i + area] = data[p + 1];
    input[i + 2 * area] = data[p];
  }

  const tensor = new ort.Tensor('float32', input, [1, 3, size, size]);
  return session.run({ [session.inputNames[0]]: tensor });
}

function intersectionOverUnion(a: Candidate, b: Candidate): number {
  const x1 = Math.max(a.x1, b.x1);
  const y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2);
  const y2 = Math.min(a.y2, b.y2);
  const width = Math.max(0, x2 - x1);
  const height = Math.max(0, y2 - y1);
  const intersection = width * height;
  const union = (a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - intersection;
  return union > 0 ? intersection / union : 0;
}

function decodeOutput(outputs: OutputMap, request: ObjectDetectRequest): ObjectWorkerDetection[] {
  const first = outputs[Object.keys(outputs)[0]];
  const data = first.data as Float32Array;
  const dims = first.dims;
  const columns = dims[dims.length - 1];
  const rows = dims[dims.length - 2];
  const classCount = columns - 5;

  const candidates: Candidate[] = [];
  const { scale, threshold, nmsIou, videoWidth, videoHeight } = request;

  // The official YOLOX-Tiny ONNX export returns raw head outputs (tx, ty, tw, th in
  // grid units) concatenated for strides 8, 16 and 32. Decode each cell to input-space
  // pixels: center = (t + grid) × stride, size = exp(t) × stride.
  let rowOffset = 0;
  for (const stride of DECODE_STRIDES) {
    const grid = YOLOX_INPUT_SIZE / stride;
    const cellCount = grid * grid;

    for (let cell = 0; cell < cellCount; cell += 1) {
      const offset = (rowOffset + cell) * columns;
      const objectness = data[offset + 4];
      if (objectness < threshold) continue; // score = objectness × class score ≤ objectness

      let bestScore = 0;
      let bestClass = 0;
      for (let c = 0; c < classCount; c += 1) {
        const classScore = data[offset + 5 + c];
        if (classScore > bestScore) {
          bestScore = classScore;
          bestClass = c;
        }
      }

      const score = objectness * bestScore;
      if (score < threshold) continue;

      const gridX = cell % grid;
      const gridY = Math.floor(cell / grid);
      const centerX = ((data[offset] + gridX) * stride) / scale;
      const centerY = ((data[offset + 1] + gridY) * stride) / scale;
      const boxWidth = (Math.exp(data[offset + 2]) * stride) / scale;
      const boxHeight = (Math.exp(data[offset + 3]) * stride) / scale;

      const x1 = Math.max(0, centerX - boxWidth / 2);
      const y1 = Math.max(0, centerY - boxHeight / 2);
      const x2 = Math.min(videoWidth, centerX + boxWidth / 2);
      const y2 = Math.min(videoHeight, centerY + boxHeight / 2);
      if (x2 - x1 < 2 || y2 - y1 < 2) continue;

      candidates.push({
        x1,
        y1,
        x2,
        y2,
        score,
        classId: bestClass,
        className: COCO_CLASSES[bestClass] ?? `class ${bestClass}`,
      });
    }

    rowOffset += cellCount;
  }

  if (rowOffset !== rows) {
    throw new Error(`Unexpected YOLOX output shape: ${rows} rows for ${YOLOX_INPUT_SIZE}px input.`);
  }

  candidates.sort((a, b) => b.score - a.score);

  // Class-wise non-maximum suppression (greedy).
  const suppressed = new Array<boolean>(candidates.length).fill(false);
  const kept: ObjectWorkerDetection[] = [];

  for (let i = 0; i < candidates.length; i += 1) {
    if (suppressed[i]) continue;
    const current = candidates[i];
    kept.push({
      box: { x: current.x1, y: current.y1, width: current.x2 - current.x1, height: current.y2 - current.y1 },
      score: current.score,
      classId: current.classId,
      className: current.className,
    });
    for (let j = i + 1; j < candidates.length; j += 1) {
      if (suppressed[j]) continue;
      if (candidates[j].classId === current.classId && intersectionOverUnion(current, candidates[j]) > nmsIou) {
        suppressed[j] = true;
      }
    }
  }

  return kept;
}

async function detect(request: ObjectDetectRequest): Promise<void> {
  const startedAt = performance.now();
  if (!session) throw new Error('YOLOX session is not initialized.');

  let outputs: OutputMap;
  try {
    outputs = await runInference(request);
  } catch (error) {
    // WebGPU can load a model yet fail at runtime on unsupported kernels: retry once on WASM.
    if (backend === 'WebGPU' && !forceWasm) {
      forceWasm = true;
      session = await createSession(false);
      backend = 'WASM';
      outputs = await runInference(request);
    } else {
      throw error;
    }
  }

  const detections = decodeOutput(outputs, request);
  worker.postMessage({
    type: 'result',
    requestId: request.requestId,
    backend,
    detections,
    inferenceMs: performance.now() - startedAt,
  });
}

worker.onmessage = (event: MessageEvent<ObjectWorkerRequest>) => {
  const request = event.data;

  if (request.type === 'init') {
    initialize(request).catch((error: unknown) => {
      worker.postMessage({ type: 'init-error', message: errorMessage(error) });
    });
    return;
  }

  detect(request)
    .catch((error: unknown) => {
      worker.postMessage({
        type: 'detect-error',
        requestId: request.requestId,
        message: errorMessage(error),
      });
    })
    .finally(() => {
      request.bitmap.close();
    });
};
