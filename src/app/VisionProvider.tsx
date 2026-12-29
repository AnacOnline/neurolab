import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useSettings } from '../hooks/useSettings';
import { getVisionEngine } from './engine';
import { VisionContext } from './vision-context';

/**
 * Bridges the framework-agnostic VisionEngine to React:
 * - pushes settings changes into the engine,
 * - exposes the latest immutable snapshot through useSyncExternalStore.
 */
export function VisionProvider({ children }: { children: ReactNode }) {
  const [engine] = useState(getVisionEngine);
  const { settings } = useSettings();
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);

  useEffect(() => {
    engine.setSettings(settings);
  }, [engine, settings]);

  return <VisionContext.Provider value={{ engine, snapshot }}>{children}</VisionContext.Provider>;
}
