import { FilesetResolver } from '@mediapipe/tasks-vision';
import { assetUrl } from './assets';

type VisionFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

let filesetPromise: Promise<VisionFileset> | null = null;

/**
 * Load the MediaPipe WASM fileset once from our locally hosted, version-pinned
 * copy in public/vendor/mediapipe and share it across all MediaPipe detectors.
 */
export function getVisionFileset(): Promise<VisionFileset> {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(assetUrl('vendor/mediapipe'));
  }
  return filesetPromise;
}
