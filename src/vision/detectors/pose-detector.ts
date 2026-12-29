import { PoseLandmarker } from '@mediapipe/tasks-vision';
import { assetUrl } from '../assets';
import { boxFromPoints, distance, mean, midpoint, normalizedToPixels } from '../geometry';
import { getVisionFileset } from '../mediapipe';
import { clamp } from '../performance';
import type { BodyPosture, Point, RawPose } from '../types';
import type { Detector } from './Detector';

export interface PoseDetectorOptions {
  threshold: number;
  maxPoses?: number;
}

/** Joints whose visibility summarises how confidently the body is in view. */
const SCORE_JOINTS = [11, 12, 13, 14, 23, 24, 25, 26, 27, 28];
const VISIBLE_THRESHOLD = 0.5;

/** Heuristic posture recognition from 33 pose landmarks. */
export function classifyPosture(landmarks: Point[]): BodyPosture {
  if (landmarks.length < 29) return 'Unknown';

  const visible = (index: number): boolean => (landmarks[index]?.visibility ?? 0) >= VISIBLE_THRESHOLD;
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];
  const leftHip = landmarks[23];
  const rightHip = landmarks[24];
  const leftWrist = landmarks[15];
  const rightWrist = landmarks[16];
  const leftKnee = landmarks[25];
  const rightKnee = landmarks[26];
  const leftAnkle = landmarks[27];
  const rightAnkle = landmarks[28];

  if (!visible(11) || !visible(12) || !visible(23) || !visible(24)) return 'Unknown';

  const shoulderMid = midpoint(leftShoulder, rightShoulder);
  const hipMid = midpoint(leftHip, rightHip);
  const torso = Math.max(1, distance(shoulderMid, hipMid));
  const torsoDy = hipMid.y - shoulderMid.y; // positive when upright (y grows downward)

  const wristsVisible = visible(15) && visible(16);
  const bothWristsHigh = wristsVisible && leftWrist.y < shoulderMid.y && rightWrist.y < shoulderMid.y;
  const oneWristHigh =
    (visible(15) && leftWrist.y < shoulderMid.y - torso * 0.25) ||
    (visible(16) && rightWrist.y < shoulderMid.y - torso * 0.25);

  // Torso roughly horizontal → lying down.
  if (torsoDy < torso * 0.35 && Math.abs(hipMid.y - shoulderMid.y) < torso * 0.45) {
    return 'Lying';
  }

  if (bothWristsHigh && visible(13) && visible(14) && leftWrist.y < leftShoulder.y && rightWrist.y < rightShoulder.y) {
    return 'Arms raised';
  }

  // Legs: choose the visible side, prefer the side with both knee and ankle visible.
  const legsVisible =
    (visible(25) && visible(27)) || (visible(26) && visible(28)) || (visible(25) && visible(26));
  if (!legsVisible) {
    return oneWristHigh ? 'Hand raised' : 'Unknown';
  }

  const knee = visible(25) ? leftKnee : rightKnee;
  const ankle = visible(27) ? leftAnkle : visible(28) ? rightAnkle : null;
  const hip = visible(25) ? leftHip : rightHip;

  const hipToKneeDy = knee.y - hip.y;
  const hipToAnkleDy = ankle ? ankle.y - hip.y : torso;

  // Hips close to ankle height with bent legs → crouching.
  if (hipToAnkleDy < torso * 0.55) {
    return 'Crouching';
  }

  // Thigh roughly horizontal with the lower leg going down → sitting.
  if (Math.abs(hipToKneeDy) < torso * 0.4 && (!ankle || ankle.y > knee.y + torso * 0.25)) {
    return 'Sitting';
  }

  if (oneWristHigh) return 'Hand raised';

  // Upright torso with legs below the hips → standing.
  if (torsoDy > torso * 0.45 && hipToKneeDy > 0 && hipToAnkleDy > torso * 0.8) {
    return 'Standing';
  }

  return 'Unknown';
}

/** MediaPipe Pose Landmarker adapter (33 landmarks per person, multi-person). */
export class PoseDetector implements Detector<RawPose> {
  readonly id = 'pose' as const;

  private landmarker: PoseLandmarker | null = null;
  private threshold: number;
  private maxPoses: number;
  private backendName = 'CPU';
  private lastTimestamp = -1;

  constructor(options: PoseDetectorOptions) {
    this.threshold = clamp(options.threshold, 0.1, 0.95);
    this.maxPoses = options.maxPoses ?? 4;
  }

  get backend(): string {
    return this.backendName;
  }

  async init(): Promise<void> {
    if (this.landmarker) return;

    const fileset = await getVisionFileset();
    const modelAssetPath = assetUrl('models/pose_landmarker_lite.task');
    const delegates: Array<'GPU' | 'CPU'> = ['GPU', 'CPU'];
    let lastError: unknown = null;

    for (const delegate of delegates) {
      try {
        const landmarker = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          numPoses: this.maxPoses,
          minPoseDetectionConfidence: this.threshold,
          minPosePresenceConfidence: this.threshold,
          minTrackingConfidence: this.threshold,
        });
        this.landmarker = landmarker;
        this.backendName = delegate;
        this.lastTimestamp = -1;
        return;
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Pose Landmarker failed to initialize.');
  }

  detect(video: HTMLVideoElement, timestampMs: number): RawPose[] {
    if (!this.landmarker) return [];

    const timestamp = Math.max(Math.round(timestampMs), this.lastTimestamp + 1);
    this.lastTimestamp = timestamp;

    const width = video.videoWidth;
    const height = video.videoHeight;
    const result = this.landmarker.detectForVideo(video, timestamp);
    const poses: RawPose[] = [];

    for (const normalized of result.landmarks) {
      if (normalized.length === 0) continue;

      const landmarks = normalized.map((point) => normalizedToPixels(point, width, height));
      const visiblePoints = landmarks.filter((point) => (point.visibility ?? 1) >= VISIBLE_THRESHOLD);
      if (visiblePoints.length < 5) continue;

      // Confidence proxy: mean visibility reported by the model for the main joints.
      const visibilities = SCORE_JOINTS.map((index) => landmarks[index]?.visibility ?? 0);
      const score = clamp(mean(visibilities), 0, 1);

      poses.push({
        box: boxFromPoints(visiblePoints, width, height, 0.04),
        score,
        landmarks,
        posture: classifyPosture(landmarks),
      });
    }

    return poses;
  }

  close(): void {
    this.landmarker?.close();
    this.landmarker = null;
  }
}
