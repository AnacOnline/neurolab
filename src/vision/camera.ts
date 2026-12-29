/** Webcam access helpers built on the MediaDevices API. */

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

export interface CameraIssue {
  code:
    | 'unsupported'
    | 'permission-denied'
    | 'not-found'
    | 'in-use'
    | 'overconstrained'
    | 'insecure'
    | 'disconnected'
    | 'unknown';
  title: string;
  message: string;
  hint: string;
}

/** Translate browser camera errors into actionable, human friendly messages. */
export function describeCameraError(error: unknown): CameraIssue {
  const name = error instanceof Error ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return {
        code: 'permission-denied',
        title: 'Camera permission denied',
        message: 'The browser blocked access to your camera.',
        hint: 'Allow camera access from the site settings (lock icon in the address bar), then try again.',
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        code: 'not-found',
        title: 'No camera found',
        message: 'No webcam or capture device is connected.',
        hint: 'Connect a camera, then refresh the device list.',
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        code: 'in-use',
        title: 'Camera is busy',
        message: 'The camera is already in use by another application or tab.',
        hint: 'Close other apps using the camera (video calls, other browser tabs), then try again.',
      };
    case 'OverconstrainedError':
      return {
        code: 'overconstrained',
        title: 'Camera settings not supported',
        message: 'The selected camera does not support the requested video settings.',
        hint: 'Choose another camera from the device list.',
      };
    case 'SecurityError':
      return {
        code: 'insecure',
        title: 'Secure connection required',
        message: 'Camera access requires HTTPS or localhost.',
        hint: 'Open the app through https:// or http://localhost.',
      };
    case 'NotSupportedError':
      return {
        code: 'unsupported',
        title: 'Camera API not supported',
        message: 'This browser does not expose the MediaDevices camera API.',
        hint: 'Use a recent version of Chrome, Edge or Firefox.',
      };
    default:
      return {
        code: 'unknown',
        title: 'Could not start the camera',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'An unexpected error occurred while accessing the camera.',
        hint: 'Check camera permissions and try again.',
      };
  }
}

export const CAMERA_DISCONNECTED_ISSUE: CameraIssue = {
  code: 'disconnected',
  title: 'Camera disconnected',
  message: 'The video stream ended unexpectedly (device unplugged or taken by another app).',
  hint: 'Reconnect the camera and start it again.',
};

export function isCameraSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Owns the active MediaStream. One instance lives inside the vision engine.
 */
export class CameraController {
  private stream: MediaStream | null = null;
  private endedHandler: (() => void) | null = null;

  get activeStream(): MediaStream | null {
    return this.stream;
  }

  onTrackEnded(handler: (() => void) | null): void {
    this.endedHandler = handler;
  }

  /** List available video input devices (labels appear once permission is granted). */
  async listDevices(): Promise<CameraDeviceInfo[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter((device) => device.kind === 'videoinput' && device.deviceId !== '')
        .map((device, index) => ({
          deviceId: device.deviceId,
          label: device.label || `Camera ${index + 1}`,
        }));
    } catch {
      return [];
    }
  }

  /**
   * Request a webcam stream. Requests 720p and lets the browser pick the
   * closest available format; the selected device is used verbatim when given.
   */
  async start(deviceId?: string | null): Promise<MediaStream> {
    if (!isCameraSupported()) {
      const error = new Error('Camera API unsupported');
      error.name = 'NotSupportedError';
      throw error;
    }

    this.stop();

    const video: MediaTrackConstraints = {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30 },
    };
    if (deviceId) {
      video.deviceId = { exact: deviceId };
    } else {
      video.facingMode = { ideal: 'user' };
    }

    const stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    this.stream = stream;

    const track = stream.getVideoTracks()[0];
    track?.addEventListener('ended', () => {
      // Only react to natural endings: stop() removes our own stream first.
      if (this.stream === stream) {
        this.stream = null;
        this.endedHandler?.();
      }
    });

    return stream;
  }

  /** Stop all tracks and release the camera. */
  stop(): void {
    if (!this.stream) return;
    const stream = this.stream;
    this.stream = null;
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }
}
