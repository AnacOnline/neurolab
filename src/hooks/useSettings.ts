import { useContext } from 'react';
import { SettingsContext, type SettingsContextValue } from '../app/settings-context';

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used inside <SettingsProvider>.');
  }
  return context;
}
