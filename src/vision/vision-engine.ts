import { assetUrl } from './assets';
import {
  CAMERA_DISCONNECTED_ISSUE,
  CameraController,
  describeCameraError,
  type CameraDeviceInfo,
  type CameraIssue,
} from './camera';
import { MODEL_FILES, MODELS_BASE_PATH, PYODIDE_BASE_PATH, PYTHON_ARCHIVE_PATH, RUNTIME_LABEL } from './models';
import { RateMeter, roundTo } from './performance';
import { PyodideClient } from './pyodide-client';
import { renderOverlay } from './renderer';
import { DEFAULT_SETTINGS, type VisionSettings } from './settings';
import {
  emptyFrameResults,
  emptyLiveStats,
  type FaceDetection,
  type FrameResults,
  type HandDetection,
  type LiveStats,
  type ModuleId,
  type ModuleLoadState,
  type ModuleRuntimeMap,
  type ModuleRuntimeStats,
  type ObjectDetection,
  type PipelineId,
  type PoseDetection,
} from './types';
import type {
  FramePipelineConfig,
  PyodideErrorResponse,
  PyodideResultResponse,
  RuntimeInfo,
} from './workers/pyodideProtocol';

export type CameraStatus = 'idle' | 'starting' | 'running' | 'error';

export interface CameraState {
  status: CameraStatus;
  error: CameraIssue | null;
  devices: CameraDeviceInfo[];
  deviceId: string | null;
  stream: MediaStream | null;
}

export type RuntimeStatus = 'idle' | 'loading' | 'ready' | 'error';

/** State of the shared Pyodide worker that executes the Python vision core. */
export interface RuntimeState {
  status: RuntimeStatus;
  error: string | null;
  info: RuntimeInfo | null;
}

/** Immutable snapshot consumed by React through useSyncExternalStore. */
export interface VisionSnapshot {
  camera: CameraState;
  /** Intrinsic size of the camera frames, or 0×0 before the stream is ready. */
  frameSize: { width: number; height: number };
  /** Measured render-loop frames per second. */
  fps: number;
  results: FrameResults;
  stats: LiveStats;
  modules: ModuleRuntimeMap;
  runtime: RuntimeState;
}

const PIPELINE_IDS: PipelineId[] = ['face', 'hand', 'object', 'pose'];
const SNAPSHOT_INTERVAL_MS = 100;

interface PipelineState {
  /** Whether the pipeline should currently run (based on settings). */
  active: boolean;
  /** UI-facing state of the pipeline. */
  state: ModuleLoadState;
  error: string | null;
  /** Threshold/config signature; changing it resets the Python tracker state. */
  configSignature: string;
  /** Earliest timestamp (ms) of the next allowed dispatch. */
  nextDue: number;
  /** Smoothed Python-measured inference time in milliseconds. */
  latencyMs: number;
  processedFrames: number;
  rate: RateMeter;
  /** Ask Python to forget trackers / gesture history before the next run. */
  needsReset: boolean;
}

const DISABLED_STATS: ModuleRuntimeStats = {
  state: 'disabled',
  backend: '—',
  latencyMs: 0,
  inferenceFps: 0,
  processedFrames: 0,
  lastError: null,
};

function createPipeline(): PipelineState {
  return {
    active: false,
    state: 'disabled',
    error: null,
    configSignature: '',
    nextDue: 0,
    latencyMs: 0,
    processedFrames: 0,
    rate: new RateMeter(1500),
    needsReset: false,
  };
}

function createIdleRuntime(): RuntimeState {
  return { status: 'idle', error: null, info: null };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function uniqueGestures(hands: HandDetection[]): string[] {
  const unique = new Set<string>();
  for (const hand of hands) {
    if (hand.gesture !== 'None') unique.add(hand.gesture);
  }
  return [...unique];
}

/**
 * VisionEngine orchestrates everything that is not React:
 * camera lifecycle, the Pyodide Web Worker, per-module scheduling, canvas
 * rendering and live statistics. All inference, tracking, gesture and posture
 * logic runs in Python; this class only captures frames, forwards thresholds
 * and publishes the results returned by Python.
 *
 * It is an external store: call subscribe()/getSnapshot() from React.
 */
export class VisionEngine {
  private settings: VisionSettings = DEFAULT_SETTINGS;
  private snapshot: VisionSnapshot;
  private readonly listeners = new Set<() => void>();

  private readonly cameraController = new CameraController();
  /** Hidden source video used for inference; the visible preview shares its MediaStream. */
  private readonly sourceVideo: HTMLVideoElement;
  private canvas: HTMLCanvasElement | null = null;

  private camera: CameraState = {
    status: 'idle',
    error: null,
    devices: [],
    deviceId: null,
    stream: null,
  };

  private readonly pipelines: Record<PipelineId, PipelineState> = {
    face: createPipeline(),
    hand: createPipeline(),
    object: createPipeline(),
    pose: createPipeline(),
  };
  private results: FrameResults = emptyFrameResults();
  private gestureLatencyMs = 0;

  /* Python worker runtime */
  private runtime: RuntimeState = createIdleRuntime();
  private client: PyodideClient | null = null;
  private runtimeGeneration = 0;
  private jobInFlight = false;
  private requestCounter = 0;
  private activeRequestId = 0;

  private readonly fpsRate = new RateMeter(500);
  private loopActive = false;
  private rafId = 0;
  private sessionToken = 0;
  private lastEmitAt = 0;

  constructor() {
    this.sourceVideo = document.createElement('video');
    this.sourceVideo.muted = true;
    this.sourceVideo.playsInline = true;
    this.sourceVideo.autoplay = true;
    this.sourceVideo.setAttribute('aria-hidden', 'true');

    this.cameraController.onTrackEnded(() => this.handleTrackEnded());

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', this.handleDeviceChange);
    }

    this.snapshot = this.buildSnapshot();
  }

  /* ----------------------------- Store API ----------------------------- */

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): VisionSnapshot => this.snapshot;

  private handleDeviceChange = (): void => {
    void this.refreshDevices();
  };

  /** Release camera, worker and listeners. Called when the whole app unmounts. */
  dispose(): void {
    this.sessionToken += 1;
    this.stopLoop();
    this.cameraController.stop();
    this.sourceVideo.srcObject = null;
    this.jobInFlight = false;
    this.activeRequestId = 0;
    this.resetRuntime();
    this.listeners.clear();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.removeEventListener) {
      navigator.mediaDevices.removeEventListener('devicechange', this.handleDeviceChange);
    }
  }

  /* --------------------------- Settings / canvas --------------------------- */

  setSettings(next: VisionSettings): void {
    this.settings = next;
    // When the loop is running the next frames pick changes up automatically;
    // emitting immediately keeps the UI (toggles, disabled states) responsive.
    this.emit();
  }

  attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.canvas = canvas;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    context?.clearRect(0, 0, canvas.width, canvas.height);
  }

  /* ------------------------------- Camera ------------------------------- */

  async refreshDevices(): Promise<void> {
    const devices = await this.cameraController.listDevices();
    const changed =
      devices.length !== this.camera.devices.length ||
      devices.some((device, index) => device.deviceId !== this.camera.devices[index]?.deviceId || device.label !== this.camera.devices[index]?.label);
    if (changed) {
      this.camera = { ...this.camera, devices };
      this.emit();
    }
  }

  startCamera = async (deviceId?: string): Promise<void> => {
    if (this.camera.status === 'starting') return;

    this.sessionToken += 1;
    const token = this.sessionToken;

    this.stopLoop();
    this.cameraController.stop();
    this.sourceVideo.srcObject = null;
    // A failed runtime gets a fresh attempt the next time the user starts the camera.
    if (this.runtime.status === 'error') this.resetRuntime();
    this.resetPipelinesForCamera();
    this.fpsRate.reset();

    this.camera = {
      ...this.camera,
      status: 'starting',
      error: null,
      stream: null,
      deviceId: deviceId ?? this.camera.deviceId,
    };
    this.emit();

    try {
      const stream = await this.cameraController.start(deviceId ?? this.camera.deviceId ?? null);

      // The user pressed Stop while permission was pending: release the stream.
      if (token !== this.sessionToken) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      this.sourceVideo.srcObject = stream;
      await this.sourceVideo.play();

      if (token !== this.sessionToken) {
        this.cameraController.stop();
        return;
      }

      const devices = await this.cameraController.listDevices();
      const track = stream.getVideoTracks()[0];
      const actualId = track?.getSettings().deviceId ?? deviceId ?? this.camera.deviceId ?? null;

      this.camera = {
        ...this.camera,
        status: 'running',
        error: null,
        stream,
        devices: devices.length > 0 ? devices : this.camera.devices,
        deviceId: actualId,
      };
      this.startLoop();
      this.emit();
    } catch (error) {
      if (token !== this.sessionToken) return;
      this.cameraController.stop();
      this.sourceVideo.srcObject = null;
      this.camera = {
        ...this.camera,
        status: 'error',
        error: describeCameraError(error),
        stream: null,
      };
      this.emit();
    }
  };

  stopCamera = (): void => {
    this.sessionToken += 1;
    this.stopLoop();
    this.cameraController.stop();
    this.sourceVideo.srcObject = null;
    this.resetPipelinesForCamera();
    this.fpsRate.reset();
    this.clearCanvas();
    this.camera = { ...this.camera, status: 'idle', error: null, stream: null };
    this.emit();
  };

  selectCamera = async (deviceId: string): Promise<void> => {
    this.camera = { ...this.camera, deviceId };
    if (this.camera.status === 'running') {
      await this.startCamera(deviceId);
    } else {
      this.emit();
    }
  };

  private handleTrackEnded(): void {
    if (this.camera.status !== 'running') return;
    this.sessionToken += 1;
    this.stopLoop();
    this.sourceVideo.srcObject = null;
    this.resetPipelinesForCamera();
    this.fpsRate.reset();
    this.clearCanvas();
    this.camera = {
      ...this.camera,
      status: 'error',
      error: CAMERA_DISCONNECTED_ISSUE,
      stream: null,
    };
    this.emit();
  }

  /* ------------------------------- Modules ------------------------------- */

  /** Retry a module (or the whole runtime) after an error without touching the camera. */
  retryModule(moduleId: ModuleId): void {
    if (this.runtime.status === 'error') {
      this.resetRuntime();
      for (const id of PIPELINE_IDS) {
        const pipeline = this.pipelines[id];
        if (!pipeline.active) continue;
        pipeline.state = 'idle';
        pipeline.error = null;
        pipeline.nextDue = 0;
        pipeline.needsReset = true;
      }
      this.emit();
      return;
    }

    const id: PipelineId = moduleId === 'gesture' ? 'hand' : moduleId;
    const pipeline = this.pipelines[id];
    if (pipeline.state !== 'error') return;
    pipeline.state = this.runtime.status === 'ready' ? 'ready' : 'idle';
    pipeline.error = null;
    pipeline.nextDue = 0;
    pipeline.needsReset = true;
    this.emit();
  }

  /* ------------------------------- Loops -------------------------------- */

  private startLoop(): void {
    if (this.loopActive) return;
    this.loopActive = true;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    this.loopActive = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick = (): void => {
    if (!this.loopActive) return;
    this.rafId = requestAnimationFrame(this.tick);

    const video = this.sourceVideo;
    if (video.readyState < 2 || video.videoWidth === 0) return;

    const now = performance.now();
    this.fpsRate.tick(now);

    // 1. Reconcile pipelines with settings (enable/disable, threshold changes).
    this.syncPipelines();

    // 2. Boot the Python worker / load OpenCV + models if needed.
    this.startRuntimeIfNeeded();

    // 3. Send one job with every due module when the worker is idle.
    this.scheduleJob(now);

    // 4. Draw the overlay from the latest results.
    this.draw();

    // 5. Push a snapshot to React at a modest, fixed cadence.
    if (now - this.lastEmitAt >= SNAPSHOT_INTERVAL_MS) {
      this.emit();
    }
  };

  /* --------------------------- Pipeline lifecycle -------------------------- */

  private idleStateForRuntime(): ModuleLoadState {
    switch (this.runtime.status) {
      case 'ready':
        return 'ready';
      case 'loading':
        return 'loading';
      case 'error':
        return 'error';
      default:
        return 'idle';
    }
  }

  private resetPipelineStats(pipeline: PipelineState): void {
    pipeline.nextDue = 0;
    pipeline.latencyMs = 0;
    pipeline.processedFrames = 0;
    pipeline.rate.reset();
    pipeline.error = null;
  }

  private syncPipelines(): void {
    const s = this.settings;
    this.reconcilePipeline('face', s.face.enabled, `${s.face.threshold}`);
    this.reconcilePipeline('hand', s.hand.enabled || s.gesture.enabled, `${s.hand.threshold}|${s.gesture.enabled}`);
    this.reconcilePipeline('object', s.object.enabled, `${s.object.threshold}|${s.object.nmsIou}`);
    this.reconcilePipeline('pose', s.pose.enabled, `${s.pose.threshold}`);
  }

  private reconcilePipeline(id: PipelineId, active: boolean, signature: string): void {
    const pipeline = this.pipelines[id];

    if (!active) {
      if (pipeline.active || pipeline.state !== 'disabled') {
        pipeline.active = false;
        pipeline.needsReset = true;
        pipeline.configSignature = '';
        pipeline.state = 'disabled';
        this.resetPipelineStats(pipeline);
        this.clearResults(id);
      }
      return;
    }

    if (!pipeline.active) {
      pipeline.active = true;
      pipeline.configSignature = signature;
      pipeline.needsReset = true;
      this.resetPipelineStats(pipeline);
      pipeline.state = this.idleStateForRuntime();
      if (pipeline.state === 'error') pipeline.error = this.runtime.error;
      return;
    }

    // Thresholds are forwarded to Python on every frame; resetting the Python
    // trackers mirrors the fresh pipeline behaviour of the previous engine.
    if (pipeline.configSignature !== signature) {
      pipeline.configSignature = signature;
      pipeline.needsReset = true;
      pipeline.nextDue = 0;
    }
  }

  private resetPipelinesForCamera(): void {
    this.jobInFlight = false;
    this.activeRequestId = 0;
    this.gestureLatencyMs = 0;
    for (const id of PIPELINE_IDS) {
      const pipeline = this.pipelines[id];
      pipeline.needsReset = true;
      pipeline.configSignature = '';
      this.resetPipelineStats(pipeline);
      pipeline.state = pipeline.active ? this.idleStateForRuntime() : 'disabled';
      if (pipeline.state === 'error') pipeline.error = this.runtime.error;
    }
    this.results = emptyFrameResults();
  }

  /* ------------------------------ Pyodide runtime --------------------------- */

  private resetRuntime(): void {
    this.runtimeGeneration += 1;
    this.client?.dispose();
    this.client = null;
    this.runtime = createIdleRuntime();
    this.jobInFlight = false;
    this.activeRequestId = 0;
  }

  private startRuntimeIfNeeded(): void {
    if (this.runtime.status !== 'idle' || !this.loopActive) return;
    if (!PIPELINE_IDS.some((id) => this.pipelines[id].active)) return;

    this.runtime = { status: 'loading', error: null, info: null };
    this.runtimeGeneration += 1;
    const generation = this.runtimeGeneration;
    for (const id of PIPELINE_IDS) {
      const pipeline = this.pipelines[id];
      if (!pipeline.active) continue;
      pipeline.state = 'loading';
      pipeline.error = null;
    }
    this.emit();

    const client = new PyodideClient(
      {
        indexUrl: assetUrl(PYODIDE_BASE_PATH),
        pythonZipUrl: assetUrl(PYTHON_ARCHIVE_PATH),
        modelsBaseUrl: assetUrl(MODELS_BASE_PATH),
        modelFiles: { ...MODEL_FILES },
      },
      {
        onResult: (message) => this.handleResult(client, message),
        onDetectError: (message) => this.handleDetectError(client, message),
        onFatalError: (message) => this.handleRuntimeFailure(client, message),
      },
    );
    this.client = client;

    client.ready().then(
      (info) => {
        if (this.client !== client || generation !== this.runtimeGeneration) return;
        this.runtime = { status: 'ready', error: null, info };
        for (const id of PIPELINE_IDS) {
          const pipeline = this.pipelines[id];
          if (!pipeline.active) continue;
          pipeline.state = 'ready';
          pipeline.error = null;
          pipeline.nextDue = 0;
          pipeline.needsReset = true;
        }
        this.emit();
      },
      (error: unknown) => {
        this.handleRuntimeFailure(client, errorMessage(error));
      },
    );
  }

  private handleRuntimeFailure(client: PyodideClient, message: string): void {
    if (this.client !== client) return;
    this.client = null;
    this.runtimeGeneration += 1;
    client.dispose();
    this.jobInFlight = false;
    this.activeRequestId = 0;
    this.runtime = { status: 'error', error: message, info: null };
    for (const id of PIPELINE_IDS) {
      const pipeline = this.pipelines[id];
      if (!pipeline.active) continue;
      pipeline.state = 'error';
      pipeline.error = message;
      pipeline.nextDue = 0;
      pipeline.needsReset = true;
    }
    this.emit();
  }

  /* ------------------------------ Scheduling ------------------------------ */

  private frequencyFor(id: PipelineId): number {
    if (id === 'hand') return this.settings.hand.frequencyHz;
    return this.settings[id].frequencyHz;
  }

  private buildFrameConfig(reset: Array<PipelineId | 'all'>): FramePipelineConfig {
    const s = this.settings;
    return {
      face: { threshold: s.face.threshold },
      hand: { threshold: s.hand.threshold },
      object: { threshold: s.object.threshold, nmsIou: s.object.nmsIou },
      pose: { threshold: s.pose.threshold },
      gesture: { enabled: s.gesture.enabled },
      reset,
    };
  }

  private scheduleJob(now: number): void {
    const client = this.client;
    if (this.jobInFlight || this.runtime.status !== 'ready' || !client) return;

    const due: PipelineId[] = [];
    for (const id of PIPELINE_IDS) {
      const pipeline = this.pipelines[id];
      if (!pipeline.active || pipeline.state !== 'ready' || now < pipeline.nextDue) continue;
      due.push(id);
    }
    if (due.length === 0) return;

    const reset: Array<PipelineId | 'all'> = [];
    for (const id of due) {
      const pipeline = this.pipelines[id];
      if (pipeline.needsReset) {
        reset.push(id);
        pipeline.needsReset = false;
      }
      // frequencyHz is an upper bound: the Python worker runs one job at a time,
      // so a module can never run faster than the interval below.
      pipeline.nextDue = now + 1000 / Math.max(1, this.frequencyFor(id));
    }

    const video = this.sourceVideo;
    if (video.videoWidth <= 0 || video.videoHeight <= 0) return;

    const requestId = this.requestCounter + 1;
    this.requestCounter = requestId;
    this.activeRequestId = requestId;
    this.jobInFlight = true;

    const sessionToken = this.sessionToken;
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    const config = this.buildFrameConfig(reset);

    createImageBitmap(video).then(
      (bitmap) => {
        if (this.client !== client || sessionToken !== this.sessionToken || requestId !== this.activeRequestId) {
          bitmap.close();
          return;
        }
        client.detect({ requestId, bitmap, videoWidth, videoHeight, modules: due, config });
      },
      (error: unknown) => {
        if (this.client !== client || sessionToken !== this.sessionToken || requestId !== this.activeRequestId) return;
        this.handleRuntimeFailure(client, `Could not capture the camera frame: ${errorMessage(error)}`);
      },
    );
  }

  private handleResult(client: PyodideClient, message: PyodideResultResponse): void {
    if (this.client !== client || message.requestId !== this.activeRequestId) return;
    this.jobInFlight = false;
    this.activeRequestId = 0;
    const finished = performance.now();
    const { results, errors, timings } = message;

    for (const id of PIPELINE_IDS) {
      const pipeline = this.pipelines[id];
      if (!pipeline.active) continue;

      const hasResult = Object.prototype.hasOwnProperty.call(results, id);
      const error = errors[id];
      if (!hasResult && !error) continue;

      if (error) {
        pipeline.state = 'error';
        pipeline.error = error;
        this.clearResults(id);
        continue;
      }

      pipeline.state = 'ready';
      pipeline.error = null;
      this.setResults(id, results[id]);

      const timing = timings[id];
      if (typeof timing === 'number' && Number.isFinite(timing)) {
        pipeline.latencyMs = pipeline.latencyMs === 0 ? timing : pipeline.latencyMs * 0.8 + timing * 0.2;
      }
      pipeline.processedFrames += 1;
      pipeline.rate.tick(finished);
    }

    const gestureTiming = timings.gesture;
    if (typeof gestureTiming === 'number' && Number.isFinite(gestureTiming) && this.settings.gesture.enabled) {
      this.gestureLatencyMs =
        this.gestureLatencyMs === 0 ? gestureTiming : this.gestureLatencyMs * 0.8 + gestureTiming * 0.2;
    }

    this.emit();
  }

  private handleDetectError(client: PyodideClient, message: PyodideErrorResponse): void {
    if (this.client !== client || message.requestId !== this.activeRequestId) return;
    this.handleRuntimeFailure(client, message.message);
  }

  /* ------------------------------ Results store ----------------------------- */

  private setResults(id: PipelineId, detections: unknown): void {
    if (id === 'face') this.results.face = (detections as FaceDetection[] | undefined) ?? [];
    else if (id === 'hand') this.results.hand = (detections as HandDetection[] | undefined) ?? [];
    else if (id === 'object') this.results.object = (detections as ObjectDetection[] | undefined) ?? [];
    else this.results.pose = (detections as PoseDetection[] | undefined) ?? [];
  }

  private clearResults(id: PipelineId): void {
    this.setResults(id, undefined);
  }

  /* ------------------------------ Rendering ------------------------------ */

  private clearCanvas(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  }

  private draw(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const video = this.sourceVideo;
    const settings = this.settings;
    renderOverlay(canvas, {
      results: {
        face: this.results.face,
        hand: this.results.hand,
        object: this.results.object,
        pose: this.results.pose,
      },
      settings,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      showHands: settings.hand.enabled,
      showGestures: settings.gesture.enabled,
    });
  }

  /* ------------------------------ Snapshots ------------------------------ */

  private rawPipelineStats(id: PipelineId): ModuleRuntimeStats {
    const pipeline = this.pipelines[id];
    const state: ModuleLoadState = pipeline.state === 'disabled' ? 'idle' : pipeline.state;
    return {
      state,
      backend: pipeline.state === 'ready' ? RUNTIME_LABEL : '—',
      latencyMs: roundTo(pipeline.latencyMs, 1),
      inferenceFps: roundTo(pipeline.rate.value, 1),
      processedFrames: pipeline.processedFrames,
      lastError: pipeline.error,
    };
  }

  private buildModuleStats(): ModuleRuntimeMap {
    const settings = this.settings;
    const rawHand = this.rawPipelineStats('hand');

    const face = settings.face.enabled ? this.rawPipelineStats('face') : DISABLED_STATS;
    const hand = settings.hand.enabled ? rawHand : DISABLED_STATS;
    const gesture: ModuleRuntimeStats = settings.gesture.enabled
      ? { ...rawHand, latencyMs: roundTo(this.gestureLatencyMs, 2) }
      : DISABLED_STATS;
    const object = settings.object.enabled ? this.rawPipelineStats('object') : DISABLED_STATS;
    const pose = settings.pose.enabled ? this.rawPipelineStats('pose') : DISABLED_STATS;

    return { face, hand, gesture, object, pose };
  }

  private buildResults(): FrameResults {
    const settings = this.settings;
    return {
      face: settings.face.enabled ? this.results.face : [],
      hand: settings.hand.enabled || settings.gesture.enabled ? this.results.hand : [],
      object: settings.object.enabled ? this.results.object : [],
      pose: settings.pose.enabled ? this.results.pose : [],
    };
  }

  private buildStats(results: FrameResults): LiveStats {
    const settings = this.settings;
    const categories = new Map<string, number>();
    for (const object of results.object) {
      categories.set(object.className, (categories.get(object.className) ?? 0) + 1);
    }

    return {
      faces: results.face.length,
      hands: results.hand.length,
      objects: results.object.length,
      people: results.pose.length,
      gestures: settings.gesture.enabled ? uniqueGestures(results.hand) : [],
      categories: [...categories.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    };
  }

  private buildSnapshot(): VisionSnapshot {
    const results = this.buildResults();
    return {
      camera: { ...this.camera },
      frameSize: { width: this.sourceVideo.videoWidth, height: this.sourceVideo.videoHeight },
      fps: Math.round(this.fpsRate.value),
      results,
      stats: this.buildStats(results),
      modules: this.buildModuleStats(),
      runtime: { ...this.runtime },
    };
  }

  private emit(): void {
    this.lastEmitAt = performance.now();
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export function createInitialSnapshot(): VisionSnapshot {
  return {
    camera: { status: 'idle', error: null, devices: [], deviceId: null, stream: null },
    frameSize: { width: 0, height: 0 },
    fps: 0,
    results: emptyFrameResults(),
    stats: emptyLiveStats(),
    modules: {
      face: { ...DISABLED_STATS },
      hand: { ...DISABLED_STATS },
      gesture: { ...DISABLED_STATS },
      object: { ...DISABLED_STATS },
      pose: { ...DISABLED_STATS },
    },
    runtime: createIdleRuntime(),
  };
}
