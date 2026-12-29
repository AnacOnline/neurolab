import { createContext } from 'react';
import type { VisionEngine, VisionSnapshot } from '../vision/vision-engine';

export interface VisionContextValue {
  engine: VisionEngine;
  snapshot: VisionSnapshot;
}

export const VisionContext = createContext<VisionContextValue | null>(null);
