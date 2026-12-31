/**
 * Python vision worker.
 *
 * Loads the vendored Pyodide runtime (Python compiled to WebAssembly) once,
 * extracts the neurolab Python package (public/python/neurolab.zip) and the
 * ONNX models into Pyodide's virtual filesystem, then executes every
 * detection, tracking, gesture and posture computation in Python via OpenCV.
 *
 * The main thread only sends an ImageBitmap per job and receives JSON results.
 * Frames are scaled to at most FRAME_MAX_SIDE pixels and JPEG-encoded here;
 * Python scales all coordinates back to the original video pixel space.
 */
import { FRAME_JPEG_QUALITY, FRAME_MAX_SIDE } from '../models';
import type { FrameResults, PipelineId } from '../types';
import {
  errorMessage,
  type PyodideDetectRequest,
  type PyodideInitConfig,
  type PyodideInitRequest,
  type PyodideWorkerRequest,
  type PyodideWorkerResponse,
  type RuntimeInfo,
} from './pyodideProtocol';

const worker = self as unknown as {
  postMessage(message: PyodideWorkerResponse, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<PyodideWorkerRequest>) => void) | null;
};

/* ------------------------------ Pyodide typing ------------------------------ */

type PyCallable = (...args: unknown[]) => unknown;

interface PyodideApi {
  version: string;
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, data: Uint8Array): void;
  };
  loadPackage(names: string | string[]): Promise<void>;
  unpackArchive(buffer: ArrayBuffer | Uint8Array, format: string, options?: { extractDir?: string }): void;
  runPython(code: string): unknown;
  globals: { get(name: string): unknown };
}

interface PyodideModule {
  loadPyodide(options?: { indexURL?: string }): Promise<PyodideApi>;
}

interface PythonFrameOutput {
  results: Partial<FrameResults>;
  errors?: Partial<Record<PipelineId, string>>;
  timings?: Partial<Record<PipelineId | 'gesture', number>>;
}

/* ---------------------------------- State ---------------------------------- */

/** Python-facing entry point installed by initialize(); null until the runtime is ready. */
let processFrame: PyCallable | null = null;
let canvas: OffscreenCanvas | null = null;
let canvasContext: OffscreenCanvasRenderingContext2D | null = null;

async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url} (HTTP ${response.status} ${response.statusText}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/* --------------------------------- Boot/init -------------------------------- */

async function initialize(config: PyodideInitConfig): Promise<RuntimeInfo> {
  const indexUrl = config.indexUrl.endsWith('/') ? config.indexUrl : `${config.indexUrl}/`;
  const moduleUrl = new URL('pyodide.mjs', indexUrl).href;
  const pyodideModule = (await import(/* @vite-ignore */ moduleUrl)) as PyodideModule;
  const py = await pyodideModule.loadPyodide({ indexURL: indexUrl });

  // opencv-python depends on numpy; loadPackage resolves the dependency from pyodide-lock.json.
  await py.loadPackage(['opencv-python']);

  // Python vision package: public/python/neurolab.zip → /lib/neurolab
  const archive = await fetchBytes(config.pythonZipUrl);
  py.FS.mkdirTree('/lib');
  py.unpackArchive(archive, 'zip', { extractDir: '/lib' });

  // ONNX models: public/models/*.onnx → /models/*.onnx
  py.FS.mkdirTree('/models');
  const modelEntries = Object.entries(config.modelFiles);
  const modelPayloads = await Promise.all(
    modelEntries.map(([, file]) => fetchBytes(new URL(file, config.modelsBaseUrl).href)),
  );
  modelEntries.forEach(([, file], index) => {
    py.FS.writeFile(`/models/${file}`, modelPayloads[index]);
  });

  py.runPython(
    [
      'import sys',
      'if "/lib" not in sys.path:',
      '    sys.path.insert(0, "/lib")',
      'from neurolab.api import initialize, process_frame',
    ].join('\n'),
  );

  const initializePy = py.globals.get('initialize') as PyCallable;
  const processFramePy = py.globals.get('process_frame') as PyCallable;
  const infoJson = initializePy('/models', JSON.stringify(config.modelFiles));
  if (typeof infoJson !== 'string') {
    throw new Error('Python initialize() did not return JSON.');
  }
  const info = JSON.parse(infoJson) as {
    ok?: boolean;
    neurolab?: string;
    python?: string;
    opencv?: string;
    numpy?: string;
  };
  if (!info.ok) {
    throw new Error('Python initialize() reported a failure.');
  }

  processFrame = processFramePy;
  return {
    neurolab: info.neurolab ?? '2.0.0',
    pyodide: py.version,
    python: info.python ?? '3.14',
    opencv: info.opencv ?? '4.11',
    numpy: info.numpy ?? '2.4',
  };
}

/* ------------------------------- Frame encoding ------------------------------ */

async function encodeFrame(bitmap: ImageBitmap): Promise<Uint8Array> {
  const scale = Math.min(1, FRAME_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  if (!canvas) {
    if (typeof OffscreenCanvas === 'undefined') {
      throw new Error('OffscreenCanvas is not supported by this browser.');
    }
    canvas = new OffscreenCanvas(width, height);
    canvasContext = canvas.getContext('2d', { alpha: false });
  }
  if (!canvasContext) {
    throw new Error('A 2D canvas context is unavailable in the vision worker.');
  }
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  canvasContext.drawImage(bitmap, 0, 0, width, height);

  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: FRAME_JPEG_QUALITY });
  return new Uint8Array(await blob.arrayBuffer());
}

/* ---------------------------------- Detect ---------------------------------- */

async function detect(request: PyodideDetectRequest): Promise<void> {
  const { bitmap, requestId } = request;
  try {
    if (!processFrame) {
      throw new Error('The Python runtime is not initialized yet.');
    }
    const bytes = await encodeFrame(bitmap);
    const meta = JSON.stringify({
      modules: request.modules,
      config: request.config,
      videoWidth: request.videoWidth,
      videoHeight: request.videoHeight,
    });
    const json = processFrame(bytes, meta);
    if (typeof json !== 'string') {
      throw new Error('Python process_frame() did not return JSON.');
    }
    const output = JSON.parse(json) as PythonFrameOutput;
    worker.postMessage({
      type: 'result',
      requestId,
      results: output.results ?? {},
      errors: output.errors ?? {},
      timings: output.timings ?? {},
    });
  } catch (error) {
    worker.postMessage({ type: 'error', requestId, message: errorMessage(error) });
  } finally {
    bitmap.close();
  }
}

/* --------------------------------- Messaging -------------------------------- */

worker.onmessage = (event: MessageEvent<PyodideWorkerRequest>) => {
  const request = event.data;

  if (request.type === 'init') {
    void handleInit(request);
    return;
  }
  if (request.type === 'detect') {
    void detect(request);
  }
};

async function handleInit(request: PyodideInitRequest): Promise<void> {
  try {
    const info = await initialize(request.config);
    worker.postMessage({ type: 'ready', info });
  } catch (error) {
    worker.postMessage({ type: 'init-error', message: errorMessage(error) });
  }
}
