import type { ModuleId, ThemeMode } from './types';

export const SETTINGS_STORAGE_KEY = 'neurolab.ai-vision.settings.v1';

export interface TunableModuleSettings {
  enabled: boolean;
  /** Minimum confidence / threshold (0..1). */
  threshold: number;
  /** Target inferences per second for this model. */
  frequencyHz: number;
  /** Detection color used for boxes, labels and skeletons. */
  color: string;
}

export interface ObjectModuleSettings extends TunableModuleSettings {
  /** Non-maximum suppression IoU threshold. */
  nmsIou: number;
}

export interface GestureModuleSettings {
  enabled: boolean;
  color: string;
}

export interface VisionSettings {
  theme: ThemeMode;
  mirror: boolean;
  showBoxes: boolean;
  showLandmarks: boolean;
  showConfidence: boolean;
  showIds: boolean;
  face: TunableModuleSettings;
  hand: TunableModuleSettings;
  gesture: GestureModuleSettings;
  object: ObjectModuleSettings;
  pose: TunableModuleSettings;
}

export type TunableModuleId = Exclude<ModuleId, 'gesture'>;

export const DEFAULT_SETTINGS: VisionSettings = {
  theme: 'dark',
  mirror: true,
  showBoxes: true,
  showLandmarks: true,
  showConfidence: true,
  showIds: true,
  face: { enabled: true, threshold: 0.5, frequencyHz: 10, color: '#22d3ee' },
  hand: { enabled: true, threshold: 0.5, frequencyHz: 12, color: '#a78bfa' },
  gesture: { enabled: true, color: '#fbbf24' },
  object: { enabled: true, threshold: 0.35, frequencyHz: 6, color: '#34d399', nmsIou: 0.45 },
  pose: { enabled: true, threshold: 0.5, frequencyHz: 8, color: '#f472b6' },
};

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function readBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function readNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function readColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : fallback;
}

function readTheme(value: unknown, fallback: ThemeMode): ThemeMode {
  return value === 'dark' || value === 'light' ? value : fallback;
}

function readTunable(raw: unknown, defaults: TunableModuleSettings): TunableModuleSettings {
  const source = asRecord(raw);
  return {
    enabled: readBool(source.enabled, defaults.enabled),
    threshold: readNumber(source.threshold, defaults.threshold, 0.1, 0.95),
    frequencyHz: Math.round(readNumber(source.frequencyHz, defaults.frequencyHz, 1, 30)),
    color: readColor(source.color, defaults.color),
  };
}

/** Validate and clamp any stored or partial settings object against the defaults. */
export function sanitizeSettings(input: unknown): VisionSettings {
  const raw = asRecord(input);
  const objectDefaults = DEFAULT_SETTINGS.object;
  const objectSource = asRecord(raw.object);
  const baseObject = readTunable(raw.object, objectDefaults);

  return {
    theme: readTheme(raw.theme, DEFAULT_SETTINGS.theme),
    mirror: readBool(raw.mirror, DEFAULT_SETTINGS.mirror),
    showBoxes: readBool(raw.showBoxes, DEFAULT_SETTINGS.showBoxes),
    showLandmarks: readBool(raw.showLandmarks, DEFAULT_SETTINGS.showLandmarks),
    showConfidence: readBool(raw.showConfidence, DEFAULT_SETTINGS.showConfidence),
    showIds: readBool(raw.showIds, DEFAULT_SETTINGS.showIds),
    face: readTunable(raw.face, DEFAULT_SETTINGS.face),
    hand: readTunable(raw.hand, DEFAULT_SETTINGS.hand),
    gesture: {
      enabled: readBool(asRecord(raw.gesture).enabled, DEFAULT_SETTINGS.gesture.enabled),
      color: readColor(asRecord(raw.gesture).color, DEFAULT_SETTINGS.gesture.color),
    },
    object: {
      ...baseObject,
      nmsIou: readNumber(objectSource.nmsIou, objectDefaults.nmsIou, 0.1, 0.9),
    },
    pose: readTunable(raw.pose, DEFAULT_SETTINGS.pose),
  };
}
