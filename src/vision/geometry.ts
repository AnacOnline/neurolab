import type { Box, Point } from './types';

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Angle at `vertex` formed by points a-vertex-c, in degrees (0..180). */
export function angleAt(a: Point, vertex: Point, c: Point): number {
  const abx = a.x - vertex.x;
  const aby = a.y - vertex.y;
  const cbx = c.x - vertex.x;
  const cby = c.y - vertex.y;
  const magnitude = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (magnitude === 0) return 0;
  const cosine = (abx * cbx + aby * cby) / magnitude;
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI;
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 };
}

/** Axis-aligned bounding box around points, expanded by a padding ratio and clamped to the frame. */
export function boxFromPoints(points: Point[], frameWidth: number, frameHeight: number, paddingRatio = 0.06): Box {
  if (points.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  const rawWidth = Math.max(1, maxX - minX);
  const rawHeight = Math.max(1, maxY - minY);
  const padding = Math.max(rawWidth, rawHeight) * paddingRatio;

  const x = Math.max(0, minX - padding);
  const y = Math.max(0, minY - padding);
  const right = Math.min(frameWidth, maxX + padding);
  const bottom = Math.min(frameHeight, maxY + padding);

  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
}

/** Convert a MediaPipe normalized landmark ({x, y in 0..1}) to video pixels. */
export function normalizedToPixels(
  landmark: { x: number; y: number; z?: number; visibility?: number },
  frameWidth: number,
  frameHeight: number,
): Point {
  return {
    x: landmark.x * frameWidth,
    y: landmark.y * frameHeight,
    z: landmark.z,
    visibility: landmark.visibility,
  };
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}
