import { FaceDetector as MediaPipeFaceDetector, FaceLandmarker } from '@mediapipe/tasks-vision';
import { assetUrl } from '../assets';
import { boxFromPoints, distance, midpoint, normalizedToPixels } from '../geometry';
import { getVisionFileset } from '../mediapipe';
import { clamp } from '../performance';
import { intersectionOverUnion } from '../tracker';
import type { Box, FaceOrientation, RawFace } from '../types';
import type { Detector } from './Detector';

export interface FaceDetectorOptions {
  threshold: number;
  maxFaces?: number;
}

interface ScoredBox {
  box: Box;
  score: number;
}

/** Landmark indices used for the orientation estimate (MediaPipe 478-point mesh). */
const ORIENTATION = {
  noseTip: 1,
  chin: 152,
  leftEyeOuter: 33,
  leftEyeInner: 133,
  rightEyeInner: 362,
  rightEyeOuter: 263,
};

/**
 * Head orientation from face geometry (heuristic estimate in degrees):
 * - yaw: nose tip offset from the eye-line midpoint
 * - roll: tilt of the eye line
 * - pitch: vertical position of the nose tip between eyes and chin
 */
function estimateOrientation(
  landmarks: Array<{ x: number; y: number }>,
): { orientation: FaceOrientation; yaw: number; pitch: number; roll: number } {
  if (landmarks.length <= ORIENTATION.rightEyeOuter) {
    return { orientation: 'Forward', yaw: 0, pitch: 0, roll: 0 };
  }

  const nose = landmarks[ORIENTATION.noseTip];
  const chin = landmarks[ORIENTATION.chin];
  const leftEye = midpoint(landmarks[ORIENTATION.leftEyeOuter], landmarks[ORIENTATION.leftEyeInner]);
  const rightEye = midpoint(landmarks[ORIENTATION.rightEyeOuter], landmarks[ORIENTATION.rightEyeInner]);

  const eyeSpan = Math.max(1, distance(leftEye, rightEye));
  const eyeMid = midpoint(leftEye, rightEye);

  // Positive yaw = nose shifted toward the subject's left (image right on raw frames).
  const yaw = clamp(((nose.x - eyeMid.x) / eyeSpan) * 90, -90, 90);
  const roll = clamp((Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * 180) / Math.PI, -90, 90);

  const verticalSpan = Math.max(1, chin.y - eyeMid.y);
  const noseRatio = (nose.y - eyeMid.y) / verticalSpan; // ~0.42 neutral
  const pitch = clamp((noseRatio - 0.42) * 120, -60, 60);

  let orientation: FaceOrientation = 'Forward';
  if (yaw > 18) orientation = 'Left';
  else if (yaw < -18) orientation = 'Right';
  else if (pitch > 14) orientation = 'Down';
  else if (pitch < -14) orientation = 'Up';

  return { orientation, yaw, pitch, roll };
}

/**
 * Face adapter: BlazeFace (FaceDetector) supplies boxes and real confidence
 * scores, FaceLandmarker supplies the 478-point mesh. Both results are matched
 * per frame by IoU, so confidence, boxes and landmarks always agree.
 */
export class FaceDetector implements Detector<RawFace> {
  readonly id = 'face' as const;

  private landmarker: FaceLandmarker | null = null;
  private faceDetector: MediaPipeFaceDetector | null = null;
  private threshold: number;
  private maxFaces: number;
  private backendName = 'CPU';
  private lastTimestamp = -1;

  constructor(options: FaceDetectorOptions) {
    this.threshold = clamp(options.threshold, 0.1, 0.95);
    this.maxFaces = options.maxFaces ?? 5;
  }

  get backend(): string {
    return this.backendName;
  }

  async init(): Promise<void> {
    if (this.landmarker && this.faceDetector) return;

    const fileset = await getVisionFileset();
    const landmarkerPath = assetUrl('models/face_landmarker.task');
    const detectorPath = assetUrl('models/blaze_face_short_range.tflite');
    const delegates: Array<'GPU' | 'CPU'> = ['GPU', 'CPU'];
    let lastError: unknown = null;

    for (const delegate of delegates) {
      try {
        const landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: landmarkerPath, delegate },
          runningMode: 'VIDEO',
          numFaces: this.maxFaces,
          minFaceDetectionConfidence: this.threshold,
          minFacePresenceConfidence: this.threshold,
          minTrackingConfidence: this.threshold,
        });

        let faceDetector: MediaPipeFaceDetector | null = null;
        try {
          faceDetector = await MediaPipeFaceDetector.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: detectorPath, delegate },
            runningMode: 'VIDEO',
            minDetectionConfidence: this.threshold,
            minSuppressionThreshold: 0.3,
          });
        } catch {
          faceDetector = null; // Landmarks still work; confidence falls back to a neutral score.
        }

        this.landmarker = landmarker;
        this.faceDetector = faceDetector;
        this.backendName = delegate;
        this.lastTimestamp = -1;
        return;
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Face models failed to initialize.');
  }

  detect(video: HTMLVideoElement, timestampMs: number): RawFace[] {
    if (!this.landmarker) return [];

    const timestamp = Math.max(Math.round(timestampMs), this.lastTimestamp + 1);
    this.lastTimestamp = timestamp;

    const width = video.videoWidth;
    const height = video.videoHeight;

    const landmarkResult = this.landmarker.detectForVideo(video, timestamp);
    const detectionResult = this.faceDetector?.detectForVideo(video, timestamp);

    const scoredBoxes: ScoredBox[] = (detectionResult?.detections ?? []).map((detection) => {
      const box = detection.boundingBox;
      return {
        box: {
          x: box?.originX ?? 0,
          y: box?.originY ?? 0,
          width: box?.width ?? 0,
          height: box?.height ?? 0,
        },
        score: detection.categories[0]?.score ?? 0,
      };
    });

    const faces: RawFace[] = [];

    for (const normalized of landmarkResult.faceLandmarks) {
      if (normalized.length === 0) continue;

      const landmarks = normalized.map((point) => normalizedToPixels(point, width, height));
      const box = boxFromPoints(landmarks, width, height, 0.04);

      // Match with the detector box for its real confidence score.
      let bestScore: number | null = null;
      let bestOverlap = 0.1;
      for (const candidate of scoredBoxes) {
        const overlap = intersectionOverUnion(box, candidate.box);
        if (overlap > bestOverlap) {
          bestOverlap = overlap;
          bestScore = candidate.score;
        }
      }
      if (this.faceDetector && bestScore === null) continue; // Detector did not confirm this face.

      const { orientation, yaw, pitch, roll } = estimateOrientation(landmarks);

      faces.push({
        box,
        score: bestScore ?? 0.9,
        landmarks,
        orientation,
        yaw,
        pitch,
        roll,
      });
    }

    return faces;
  }

  close(): void {
    this.landmarker?.close();
    this.faceDetector?.close();
    this.landmarker = null;
    this.faceDetector = null;
  }
}
