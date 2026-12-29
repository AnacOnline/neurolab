/** Small measurement helpers shared by the engine and the dashboard. */

/** Exponential moving average. */
export class Ema {
  private alpha: number;
  private value: number | null = null;

  constructor(alpha = 0.25) {
    this.alpha = alpha;
  }

  push(sample: number): number {
    if (!Number.isFinite(sample)) return this.value ?? 0;
    if (this.value === null) {
      this.value = sample;
    } else {
      this.value = this.value + this.alpha * (sample - this.value);
    }
    return this.value;
  }

  get(): number {
    return this.value ?? 0;
  }

  reset(): void {
    this.value = null;
  }
}

/**
 * Counts events over a sliding window and reports a smoothed rate per second.
 * Used for render FPS (events = frames) and inference rate (events = completed runs).
 */
export class RateMeter {
  private windowMs: number;
  private count = 0;
  private windowStart = 0;
  private rate = 0;

  constructor(windowMs = 1000) {
    this.windowMs = windowMs;
  }

  tick(now: number): number {
    if (this.windowStart === 0) {
      this.windowStart = now;
      this.count = 1;
      return this.rate;
    }
    this.count += 1;
    const elapsed = now - this.windowStart;
    if (elapsed >= this.windowMs) {
      const measured = (this.count * 1000) / elapsed;
      this.rate = this.rate === 0 ? measured : this.rate * 0.5 + measured * 0.5;
      this.count = 0;
      this.windowStart = now;
    }
    return this.rate;
  }

  get value(): number {
    return this.rate;
  }

  reset(): void {
    this.count = 0;
    this.windowStart = 0;
    this.rate = 0;
  }
}

export function roundTo(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
