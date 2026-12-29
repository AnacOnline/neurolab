import { useContext } from 'react';
import { VisionContext, type VisionContextValue } from '../app/vision-context';

/** Access the shared VisionEngine and its latest live snapshot. */
export function useVision(): VisionContextValue {
  const context = useContext(VisionContext);
  if (!context) {
    throw new Error('useVision must be used inside <VisionProvider>.');
  }
  return context;
}
