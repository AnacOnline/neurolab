import type { Box, Velocity } from './types';

export interface TrackerOptions {
  /** Frames a track survives without a matching detection. */
  maxMisses?: number;
  /** Minimum IoU to accept a match. */
  minIou?: number;
  /** Maximum normalized center distance for a fallback match (0..1). */
  maxCenterDistance?: number;
}

interface Track {
  id: number;
  box: Box;
  vx: number;
  vy: number;
  misses: number;
  age: number;
}

function center(box: Box): { x: number; y: number } {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Intersection over union of two boxes (0..1). */
export function intersectionOverUnion(a: Box, b: Box): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const interWidth = Math.max(0, x2 - x1);
  const interHeight = Math.max(0, y2 - y1);
  const intersection = interWidth * interHeight;
  const union = a.width * a.height + b.width * b.height - intersection;
  return union > 0 ? intersection / union : 0;
}

interface CandidatePair {
  detection: number;
  track: number;
  score: number;
}

/**
 * Lightweight multi-object tracker: greedy IoU matching with a center-distance
 * fallback, exponential smoothing of boxes and velocity, and stable IDs.
 * One instance is used per detection pipeline.
 */
export class Tracker {
  private tracks: Track[] = [];
  private nextId = 1;
  private maxMisses: number;
  private minIou: number;
  private maxCenterDistance: number;

  constructor(options: TrackerOptions = {}) {
    this.maxMisses = options.maxMisses ?? 15;
    this.minIou = options.minIou ?? 0.2;
    this.maxCenterDistance = options.maxCenterDistance ?? 0.3;
  }

  reset(): void {
    this.tracks = [];
    this.nextId = 1;
  }

  /**
   * Associate detections with existing tracks.
   * @param detections Raw detections with boxes in video pixel coordinates.
   * @param dtSeconds Elapsed time since the previous update (for velocity).
   */
  update<T extends { box: Box }>(detections: T[], dtSeconds = 0.1): Array<T & { id: number; velocity: Velocity }> {
    const dt = Math.min(1, Math.max(0.01, dtSeconds));
    const pairs: CandidatePair[] = [];

    for (let d = 0; d < detections.length; d += 1) {
      const detBox = detections[d].box;
      const detCenter = center(detBox);
      for (let t = 0; t < this.tracks.length; t += 1) {
        const track = this.tracks[t];
        const overlap = intersectionOverUnion(detBox, track.box);
        let score = 0;

        if (overlap >= this.minIou) {
          score = 1 + overlap;
        } else {
          const trackCenter = center(track.box);
          const size = Math.max(detBox.width, detBox.height, track.box.width, track.box.height, 1);
          const distance = Math.hypot(detCenter.x - trackCenter.x, detCenter.y - trackCenter.y);
          const maxDistance = size * this.maxCenterDistance;
          if (distance <= maxDistance) {
            score = (1 - distance / maxDistance) * 0.9;
          }
        }

        if (score > 0) {
          pairs.push({ detection: d, track: t, score });
        }
      }
    }

    pairs.sort((a, b) => b.score - a.score);

    const detectionToTrack = new Map<number, number>();
    const usedTrackIndexes = new Set<number>();
    const matchedTrackIds = new Set<number>();

    for (const pair of pairs) {
      if (detectionToTrack.has(pair.detection) || usedTrackIndexes.has(pair.track)) continue;
      detectionToTrack.set(pair.detection, pair.track);
      usedTrackIndexes.add(pair.track);
      matchedTrackIds.add(this.tracks[pair.track].id);
    }

    const results: Array<T & { id: number; velocity: Velocity }> = new Array(detections.length);
    const createdIds = new Set<number>();

    for (let d = 0; d < detections.length; d += 1) {
      const detection = detections[d];
      const trackIndex = detectionToTrack.get(d);

      if (trackIndex === undefined) {
        const track: Track = {
          id: this.nextId,
          box: { ...detection.box },
          vx: 0,
          vy: 0,
          misses: 0,
          age: 1,
        };
        this.nextId += 1;
        this.tracks.push(track);
        createdIds.add(track.id);
        results[d] = { ...detection, id: track.id, velocity: { dx: 0, dy: 0 } };
        continue;
      }

      const track = this.tracks[trackIndex];
      const previousCenter = center(track.box);
      const nextCenter = center(detection.box);

      const instantVx = (nextCenter.x - previousCenter.x) / dt;
      const instantVy = (nextCenter.y - previousCenter.y) / dt;
      track.vx = track.age === 1 ? instantVx : track.vx * 0.6 + instantVx * 0.4;
      track.vy = track.age === 1 ? instantVy : track.vy * 0.6 + instantVy * 0.4;

      // Smooth the stored box slightly so jitter in detection does not jump tracks.
      const blend = 0.65;
      track.box = {
        x: track.box.x + (detection.box.x - track.box.x) * blend,
        y: track.box.y + (detection.box.y - track.box.y) * blend,
        width: track.box.width + (detection.box.width - track.box.width) * blend,
        height: track.box.height + (detection.box.height - track.box.height) * blend,
      };
      track.misses = 0;
      track.age += 1;

      results[d] = {
        ...detection,
        id: track.id,
        velocity: { dx: track.vx, dy: track.vy },
      };
    }

    // Age tracks that were not matched nor created this frame, then drop stale ones.
    for (const track of this.tracks) {
      if (!matchedTrackIds.has(track.id) && !createdIds.has(track.id)) {
        track.misses += 1;
      }
    }
    this.tracks = this.tracks.filter((track) => track.misses <= this.maxMisses);

    return results;
  }

  /** Number of currently alive tracks (mostly for debugging and stats). */
  get size(): number {
    return this.tracks.length;
  }
}
