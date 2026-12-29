import { Box, Hand, PersonStanding, ScanFace, Sparkles, type LucideIcon } from 'lucide-react';
import type { ModuleId } from '../../vision/types';

export const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  face: ScanFace,
  hand: Hand,
  gesture: Sparkles,
  object: Box,
  pose: PersonStanding,
};
