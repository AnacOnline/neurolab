import {
  CAMERA_DISCONNECTED_ISSUE,
  CameraController,
  describeCameraError,
  type CameraDeviceInfo,
  type CameraIssue,
} from './camera';
import type { Detector } from './detectors/Detector';
import { FaceDetector } from './detectors/face-detector';
import { GestureSmoother, analyzeHand } from './detectors/gesture-detector';
import { HandDetector } from './detectors/hand-detector';
import { ObjectDetector } from './detectors/object-detector';
import { PoseDetector } from './detectors/pose-detector';
import { RateMeter, roundTo } from './performance';
import { renderOverlay } from './renderer';
import { DEFAULT_SETTINGS, type VisionSettings } from './settings';
import { Tracker } from './tracker';
import {
  emptyFrameResults,
  emptyLiveStats,
  type Box,
  type FaceDetection,
  type FrameResults,
  type HandDetection,
  type LiveStats,
  type ModuleId,
  type ModuleLoadState,
  type ModuleRuntimeMap,
  type ModuleRuntimeStats,
  type ObjectDetection,
  type PoseDetection,
  type RawFace,
  type RawHand,
  type RawObject,
  type RawPose,
  type TrackedInfo,
} from './types';

export type CameraStatus = 'idle' | 'starting' | 'running' | 'error';

export interface CameraState {
  status: CameraStatus;
  error: CameraIssue | null;
  devices: CameraDeviceInfo[];
  deviceId: string | null;
  stream: MediaStream | null;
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
}

interface PipelineState<TRaw extends { box: Box }, TDet> {
  detector: Detector<TRaw> | null;
  /** Whether the pipeline should currently run (based on settings). */
  active: boolean;
  loading: boolean;
  inFlight: boolean;
  state: ModuleLoadState;
  backend: string;
  error: string | null;
  /** Threshold/config signature; changing it recreates the detector. */
  configSignature: string;
  /** Incremented on every dispose to ignore stale async results. */
  generation: number;
  nextDue: number;
  lastTimestamp: number;
  lastFinished: number;
  latencyMs: number;
  processedFrames: number;
  rate: RateMeter;
  tracker: Tracker;
  results: TDet[];
}

const SNAPSHOT_INTERVAL_MS = 100;
const DISABLED_STATS: ModuleRuntimeStats = {
  state: 'disabled',
  backend: '—',
  latencyMs: 0,
  inferenceFps: 0,
  processedFrames: 0,
  lastError: null,
};

function createPipeline<TRaw extends { box: Box }, TDet>(): PipelineState<TRaw, TDet> {
  return {
    detector: null,
    active: false,
    loading: false,
    inFlight: false,
    state: 'disabled',
    backend: '—',
    error: null,
    configSignature: '',
    generation: 0,
    nextDue: 0,
    lastTimestamp: -1,
    lastFinished: 0,
    latencyMs: 0,
    processedFrames: 0,
    rate: new RateMeter(1500),
    tracker: new Tracker(),
    results: [],
  };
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
 * camera lifecycle, per-model scheduling, tracking, gesture smoothing,
 * canvas rendering and live statistics. It is an external store:
 * call subscribe()/getSnapshot() from React (useSyncExternalStore).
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

  private readonly face: PipelineState<RawFace, FaceDetection> = createPipeline();
  private readonly hand: PipelineState<RawHand, HandDetection> = createPipeline();
  private readonly object: PipelineState<RawObject, ObjectDetection> = createPipeline();
  private readonly pose: PipelineState<RawPose, PoseDetection> = createPipeline();

  private readonly gestureSmoother = new GestureSmoother(5);
  private gestureLatencyMs = 0;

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

  /** Release camera, models and listeners. Called when the whole app unmounts. */
  dispose(): void {
    this.stopCamera();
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
    this.resetPipelines();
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
    this.resetPipelines();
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
    this.resetPipelines();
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

  /** Retry a module whose model failed to load (transient network or GPU error). */
  retryModule(moduleId: ModuleId): void {
    const pipeline =
      moduleId === 'face' ? this.face : moduleId === 'object' ? this.object : moduleId === 'pose' ? this.pose : this.hand;
    if (pipeline.state !== 'error') return;
    pipeline.state = 'idle';
    pipeline.error = null;
    pipeline.configSignature = '';
    pipeline.generation += 1;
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

    const settings = this.settings;

    // 1. Reconcile pipelines with settings (enable/disable, threshold changes).
    this.syncPipeline(this.face, settings.face.enabled, String(settings.face.threshold), () =>
      new FaceDetector({ threshold: settings.face.threshold, maxFaces: 5 }),
    );
    this.syncPipeline(
      this.hand,
      settings.hand.enabled || settings.gesture.enabled,
      String(settings.hand.threshold),
      () => new HandDetector({ threshold: settings.hand.threshold, maxHands: 2 }),
    );
    this.syncPipeline(
      this.object,
      settings.object.enabled,
      `${settings.object.threshold}|${settings.object.nmsIou}`,
      () => new ObjectDetector({ threshold: settings.object.threshold, nmsIou: settings.object.nmsIou }),
    );
    this.syncPipeline(this.pose, settings.pose.enabled, String(settings.pose.threshold), () =>
      new PoseDetector({ threshold: settings.pose.threshold, maxPoses: 4 }),
    );

    // 2. Run detectors whose interval elapsed.
    this.runPipeline(this.face, settings.face.frequencyHz, (tracked) => tracked);

    this.runPipeline(this.hand, settings.hand.frequencyHz, (tracked) => {
      const started = performance.now();
      const gestureEnabled = this.settings.gesture.enabled;
      this.gestureSmoother.prune(tracked.map((hand) => hand.id));

      const hands: HandDetection[] = tracked.map((hand) => {
        const analysis = analyzeHand(hand.landmarks);
        return {
          ...hand,
          fingers: analysis.fingers,
          fingerStates: analysis.states,
          gesture: gestureEnabled ? this.gestureSmoother.push(hand.id, analysis.gesture) : 'None',
        };
      });

      if (gestureEnabled) {
        const elapsed = performance.now() - started;
        this.gestureLatencyMs = this.gestureLatencyMs === 0 ? elapsed : this.gestureLatencyMs * 0.8 + elapsed * 0.2;
      }
      return hands;
    });

    this.runPipeline(this.object, settings.object.frequencyHz, (tracked) => tracked);
    this.runPipeline(this.pose, settings.pose.frequencyHz, (tracked) => tracked);

    // 3. Draw the overlay from the latest results.
    this.draw();

    // 4. Push a snapshot to React at a modest, fixed cadence.
    if (now - this.lastEmitAt >= SNAPSHOT_INTERVAL_MS) {
      this.emit();
    }
  };

  private syncPipeline<TRaw extends { box: Box }, TDet>(
    pipeline: PipelineState<TRaw, TDet>,
    active: boolean,
    signature: string,
    create: () => Detector<TRaw>,
  ): void {
    if (!active) {
      if (pipeline.active || pipeline.state !== 'disabled') {
        this.disposePipeline(pipeline);
        pipeline.state = 'disabled';
      }
      return;
    }

    if (!pipeline.active) {
      pipeline.active = true;
      pipeline.state = 'idle';
      pipeline.error = null;
      pipeline.configSignature = '';
    }

    // Threshold or NMS changed → recreate the detector on the next inference.
    if (pipeline.configSignature !== '' && pipeline.configSignature !== signature) {
      this.disposePipeline(pipeline);
      pipeline.active = true;
      pipeline.state = 'idle';
    }

    if (pipeline.detector || pipeline.loading || pipeline.state === 'error') return;

    if (pipeline.configSignature === '') {
      pipeline.configSignature = signature;
    }

    pipeline.loading = true;
    pipeline.state = 'loading';
    pipeline.error = null;
    const generation = pipeline.generation;
    const detector = create();

    detector
      .init()
      .then(() => {
        if (generation !== pipeline.generation || !this.loopActive) {
          detector.close();
          return;
        }
        pipeline.detector = detector;
        pipeline.loading = false;
        pipeline.state = 'ready';
        pipeline.backend = detector.backend;
        pipeline.nextDue = 0;
        this.emit();
      })
      .catch((error: unknown) => {
        if (generation !== pipeline.generation) {
          detector.close();
          return;
        }
        pipeline.loading = false;
        pipeline.detector = null;
        pipeline.state = 'error';
        pipeline.error = errorMessage(error);
        try {
          detector.close();
        } catch {
          // Ignore cleanup errors from a partially initialized model.
        }
        this.emit();
      });
  }

  private runPipeline<TRaw extends { box: Box }, TDet>(
    pipeline: PipelineState<TRaw, TDet>,
    frequencyHz: number,
    buildResults: (tracked: Array<TRaw & TrackedInfo>, dtSeconds: number) => TDet[],
  ): void {
    const detector = pipeline.detector;
    if (!detector || pipeline.inFlight) return;

    const now = performance.now();
    if (now < pipeline.nextDue) return;

    const interval = 1000 / Math.max(1, frequencyHz);
    pipeline.nextDue = now + interval;
    pipeline.inFlight = true;

    const timestamp = Math.max(Math.round(now), pipeline.lastTimestamp + 1);
    pipeline.lastTimestamp = timestamp;
    const started = performance.now();

    const finish = (raw: TRaw[]): void => {
      const finished = performance.now();
      if (pipeline.detector !== detector) {
        pipeline.inFlight = false;
        return;
      }

      const dtSeconds = pipeline.lastFinished > 0 ? (finished - pipeline.lastFinished) / 1000 : 0.1;
      pipeline.lastFinished = finished;
      const tracked = pipeline.tracker.update(raw, dtSeconds);
      pipeline.results = buildResults(tracked, dtSeconds);

      const latency = finished - started;
      pipeline.latencyMs = pipeline.latencyMs === 0 ? latency : pipeline.latencyMs * 0.8 + latency * 0.2;
      pipeline.processedFrames += 1;
      pipeline.rate.tick(finished);
      pipeline.inFlight = false;
    };

    const fail = (error: unknown): void => {
      if (pipeline.detector !== detector) {
        pipeline.inFlight = false;
        return;
      }
      pipeline.inFlight = false;
      pipeline.detector = null;
      pipeline.state = 'error';
      pipeline.error = errorMessage(error);
      pipeline.backend = '—';
      try {
        detector.close();
      } catch {
        // Ignore cleanup errors.
      }
      this.emit();
    };

    try {
      const output = detector.detect(this.sourceVideo, timestamp);
      if (output instanceof Promise) {
        output.then(finish).catch(fail);
      } else {
        finish(output);
      }
    } catch (error) {
      fail(error);
    }
  }

  private disposePipeline<TRaw extends { box: Box }, TDet>(pipeline: PipelineState<TRaw, TDet>): void {
    pipeline.generation += 1;
    try {
      pipeline.detector?.close();
    } catch {
      // Ignore cleanup errors.
    }
    pipeline.detector = null;
    pipeline.active = false;
    pipeline.loading = false;
    pipeline.inFlight = false;
    pipeline.state = 'disabled';
    pipeline.backend = '—';
    pipeline.error = null;
    pipeline.configSignature = '';
    pipeline.nextDue = 0;
    pipeline.lastTimestamp = -1;
    pipeline.lastFinished = 0;
    pipeline.latencyMs = 0;
    pipeline.processedFrames = 0;
    pipeline.rate.reset();
    pipeline.tracker.reset();
    pipeline.results = [];
  }

  private resetPipelines(): void {
    this.disposePipeline(this.face);
    this.disposePipeline(this.hand);
    this.disposePipeline(this.object);
    this.disposePipeline(this.pose);
    this.gestureSmoother.reset();
    this.gestureLatencyMs = 0;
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
        face: this.face.results,
        hand: this.hand.results,
        object: this.object.results,
        pose: this.pose.results,
      },
      settings,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      showHands: settings.hand.enabled,
      showGestures: settings.gesture.enabled,
    });
  }

  /* ------------------------------ Snapshots ------------------------------ */

  private rawPipelineStats<TRaw extends { box: Box }, TDet>(pipeline: PipelineState<TRaw, TDet>): ModuleRuntimeStats {
    const state: ModuleLoadState = pipeline.state === 'disabled' ? 'idle' : pipeline.state;
    return {
      state,
      backend: pipeline.backend,
      latencyMs: roundTo(pipeline.latencyMs, 1),
      inferenceFps: roundTo(pipeline.rate.value, 1),
      processedFrames: pipeline.processedFrames,
      lastError: pipeline.error,
    };
  }

  private buildModuleStats(): ModuleRuntimeMap {
    const settings = this.settings;
    const rawHand = this.rawPipelineStats(this.hand);
    const rawFace = this.rawPipelineStats(this.face);

    const face = settings.face.enabled ? rawFace : DISABLED_STATS;
    const hand = settings.hand.enabled ? rawHand : DISABLED_STATS;
    const gesture: ModuleRuntimeStats = settings.gesture.enabled
      ? { ...rawHand, latencyMs: roundTo(this.gestureLatencyMs, 2) }
      : DISABLED_STATS;
    const object = settings.object.enabled ? this.rawPipelineStats(this.object) : DISABLED_STATS;
    const pose = settings.pose.enabled ? this.rawPipelineStats(this.pose) : DISABLED_STATS;

    return { face, hand, gesture, object, pose };
  }

  private buildResults(): FrameResults {
    const settings = this.settings;
    return {
      face: settings.face.enabled ? this.face.results : [],
      hand: settings.hand.enabled || settings.gesture.enabled ? this.hand.results : [],
      object: settings.object.enabled ? this.object.results : [],
      pose: settings.pose.enabled ? this.pose.results : [],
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
  };
}
