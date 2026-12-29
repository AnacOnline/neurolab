import { useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, sanitizeSettings, type VisionSettings } from '../vision/settings';
import { readJson, writeJson } from '../vision/storage';
import {
  SettingsContext,
  type GeneralSettingsPatch,
  type SettingsContextValue,
  type TunableModuleId,
} from './settings-context';

function loadInitialSettings(): VisionSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  return sanitizeSettings(readJson<unknown>(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS));
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<VisionSettings>(loadInitialSettings);

  // Persist every change so preferences survive reloads (local only).
  useEffect(() => {
    writeJson(SETTINGS_STORAGE_KEY, settings);
  }, [settings]);

  // Keep the document theme in sync with the selected mode.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.style.colorScheme = settings.theme;
  }, [settings.theme]);

  const value: SettingsContextValue = {
    settings,
    update: (patch: GeneralSettingsPatch) => {
      setSettings((previous) => sanitizeSettings({ ...previous, ...patch }));
    },
    updateModule: (id: Exclude<TunableModuleId, 'object'>, patch) => {
      setSettings((previous) =>
        sanitizeSettings({
          ...previous,
          [id]: { ...previous[id], ...patch },
        }),
      );
    },
    updateObject: (patch) => {
      setSettings((previous) =>
        sanitizeSettings({
          ...previous,
          object: { ...previous.object, ...patch },
        }),
      );
    },
    updateGesture: (patch) => {
      setSettings((previous) =>
        sanitizeSettings({
          ...previous,
          gesture: { ...previous.gesture, ...patch },
        }),
      );
    },
    reset: () => {
      setSettings(DEFAULT_SETTINGS);
    },
  };

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
