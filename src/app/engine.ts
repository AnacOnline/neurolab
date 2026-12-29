import { VisionEngine } from '../vision/vision-engine';

let engineSingleton: VisionEngine | null = null;

/** One engine per browser tab, shared by every view through VisionProvider. */
export function getVisionEngine(): VisionEngine {
  if (!engineSingleton) {
    engineSingleton = new VisionEngine();
    if (import.meta.hot) {
      import.meta.hot.dispose(() => {
        engineSingleton?.dispose();
        engineSingleton = null;
      });
    }
  }
  return engineSingleton;
}
