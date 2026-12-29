import type { Velocity } from '../../vision/types';

export function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function percent(score: number): string {
  return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}%`;
}

/** Signed angle formatting, e.g. "+12°" / "-4°". */
export function signedDegrees(value: number): string {
  const rounded = Math.round(value);
  return `${rounded > 0 ? '+' : ''}${rounded}°`;
}

export function formatSpeed(velocity: Velocity): string {
  const pixelsPerSecond = Math.hypot(velocity.dx, velocity.dy);
  return `${Math.round(pixelsPerSecond)} px/s`;
}

export function boxSize(width: number, height: number): string {
  return `${Math.round(width)}×${Math.round(height)} px`;
}
