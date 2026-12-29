import { createContext } from 'react';
import type {
  GestureModuleSettings,
  ObjectModuleSettings,
  TunableModuleSettings,
  VisionSettings,
} from '../vision/settings';

export type TunableModuleId = 'face' | 'hand' | 'object' | 'pose';

/** Top-level settings that are not nested under a module. */
export type GeneralSettingsPatch = Partial<
  Pick<VisionSettings, 'theme' | 'mirror' | 'showBoxes' | 'showLandmarks' | 'showConfidence' | 'showIds'>
>;

export interface SettingsContextValue {
  settings: VisionSettings;
  /** Patch top-level settings (theme, mirror, overlay flags). */
  update: (patch: GeneralSettingsPatch) => void;
  /** Patch a tunable module (face, hand, pose). */
  updateModule: (id: Exclude<TunableModuleId, 'object'>, patch: Partial<TunableModuleSettings>) => void;
  /** Patch object detection (also accepts NMS IoU). */
  updateObject: (patch: Partial<ObjectModuleSettings>) => void;
  /** Patch gesture recognition. */
  updateGesture: (patch: Partial<GestureModuleSettings>) => void;
  /** Restore defaults. */
  reset: () => void;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);
