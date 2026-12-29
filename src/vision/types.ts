/**
 * Shared domain types for the AI Vision engine.
 * Nothing in this folder imports React: the core is reusable by any lab or UI.
 */

export type ModuleId = 'face' | 'hand' | 'gesture' | 'object' | 'pose';
export type PipelineId = 'face' | 'hand' | 'object' | 'pose';

export type ThemeMode = 'dark' | 'light';

/** Point in video pixel coordinates. */
export interface Point {
  x: number;
  y: number;
  z?: number;
  /** Model-provided visibility (pose landmarks), 0..1. */
  visibility?: number;
}

/** Axis-aligned box in video pixel coordinates. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Estimated movement in pixels per second. */
export interface Velocity {
  dx: number;
  dy: number;
}

/** Added to every detection by the tracker. */
export interface TrackedInfo {
  id: number;
  velocity: Velocity;
}

export type FaceOrientation = 'Forward' | 'Left' | 'Right' | 'Up' | 'Down';
export type Handedness = 'Left' | 'Right' | 'Unknown';
export type GestureName =
  | 'Open palm'
  | 'Closed fist'
  | 'Thumbs up'
  | 'Thumbs down'
  | 'Peace'
  | 'Pointing'
  | 'OK'
  | 'None';
export type BodyPosture =
  | 'Standing'
  | 'Sitting'
  | 'Lying'
  | 'Crouching'
  | 'Arms raised'
  | 'Hand raised'
  | 'Unknown';

export interface RawFace {
  box: Box;
  score: number;
  landmarks: Point[];
  orientation: FaceOrientation;
  /** Estimated yaw / pitch / roll in degrees. */
  yaw: number;
  pitch: number;
  roll: number;
}
export type FaceDetection = RawFace & TrackedInfo;

export interface RawHand {
  box: Box;
  score: number;
  landmarks: Point[];
  handedness: Handedness;
}
export type HandDetection = RawHand &
  TrackedInfo & {
    fingers: number;
    fingerStates: boolean[];
    gesture: GestureName;
  };

export interface RawObject {
  box: Box;
  score: number;
  classId: number;
  className: string;
}
export type ObjectDetection = RawObject & TrackedInfo;

export interface RawPose {
  box: Box;
  score: number;
  landmarks: Point[];
  posture: BodyPosture;
}
export type PoseDetection = RawPose & TrackedInfo;

/** Latest tracked results for every detector. */
export interface FrameResults {
  face: FaceDetection[];
  hand: HandDetection[];
  object: ObjectDetection[];
  pose: PoseDetection[];
}

export function emptyFrameResults(): FrameResults {
  return { face: [], hand: [], object: [], pose: [] };
}

/** Runtime state of one pipeline as shown in the UI. */
export type ModuleLoadState = 'disabled' | 'idle' | 'loading' | 'ready' | 'error';

export interface ModuleRuntimeStats {
  state: ModuleLoadState;
  backend: string;
  latencyMs: number;
  inferenceFps: number;
  processedFrames: number;
  lastError: string | null;
}

export type ModuleRuntimeMap = Record<ModuleId, ModuleRuntimeStats>;

export interface LiveStats {
  faces: number;
  hands: number;
  objects: number;
  people: number;
  gestures: string[];
  categories: Array<{ name: string; count: number }>;
}

export function emptyLiveStats(): LiveStats {
  return { faces: 0, hands: 0, objects: 0, people: 0, gestures: [], categories: [] };
}
