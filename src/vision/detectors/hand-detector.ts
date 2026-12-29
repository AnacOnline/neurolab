import { HandLandmarker } from '@mediapipe/tasks-vision';
import { assetUrl } from '../assets';
import { boxFromPoints, normalizedToPixels } from '../geometry';
import { getVisionFileset } from '../mediapipe';
import { clamp } from '../performance';
import type { Handedness, RawHand } from '../types';
import type { Detector } from './Detector';

export interface HandDetectorOptions {
  threshold: number;
  maxHands?: number;
}

/**
 * MediaPipe Hand Landmarker adapter.
 * Returns raw hand landmarks, handedness and a landmark-derived bounding box.
 */
export class HandDetector implements Detector<RawHand> {
  readonly id = 'hand' as const;

  private landmarker: HandLandmarker | null = null;
  private threshold: number;
  private maxHands: number;
  private backendName = 'CPU';
  private lastTimestamp = -1;

  constructor(options: HandDetectorOptions) {
    this.threshold = clamp(options.threshold, 0.1, 0.95);
    this.maxHands = options.maxHands ?? 2;
  }

  get backend(): string {
    return this.backendName;
  }

  async init(): Promise<void> {
    if (this.landmarker) return;

    const fileset = await getVisionFileset();
    const modelAssetPath = assetUrl('models/hand_landmarker.task');
    const delegates: Array<'GPU' | 'CPU'> = ['GPU', 'CPU'];
    let lastError: unknown = null;

    for (const delegate of delegates) {
      try {
        const landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          numHands: this.maxHands,
          minHandDetectionConfidence: this.threshold,
          minHandPresenceConfidence: this.threshold,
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

    throw lastError instanceof Error ? lastError : new Error('Hand Landmarker failed to initialize.');
  }

  detect(video: HTMLVideoElement, timestampMs: number): RawHand[] {
    if (!this.landmarker) return [];

    // MediaPipe graph timestamps must strictly increase.
    const timestamp = Math.max(Math.round(timestampMs), this.lastTimestamp + 1);
    this.lastTimestamp = timestamp;

    const width = video.videoWidth;
    const height = video.videoHeight;
    const result = this.landmarker.detectForVideo(video, timestamp);

    const hands: RawHand[] = [];

    for (let i = 0; i < result.landmarks.length; i += 1) {
      const landmarks = result.landmarks[i].map((point) => normalizedToPixels(point, width, height));
      if (landmarks.length === 0) continue;

      // MediaPipe 1.5+ reports handedness for the subject's hands when frames are
      // passed unmirrored (our source video is never mirrored), so no swap is needed.
      const category = result.handedness[i]?.[0];
      const rawLabel = category?.categoryName;
      const handedness: Handedness = rawLabel === 'Left' || rawLabel === 'Right' ? rawLabel : 'Unknown';

      hands.push({
        box: boxFromPoints(landmarks, width, height, 0.06),
        score: clamp(category?.score ?? 0.5, 0, 1),
        landmarks,
        handedness,
      });
    }

    return hands;
  }

  close(): void {
    this.landmarker?.close();
    this.landmarker = null;
  }
}
