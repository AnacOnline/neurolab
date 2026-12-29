import { Camera, CameraOff, LoaderCircle, Maximize2, Minimize2, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { Button, Select } from '../ui';

export interface CameraStageProps {
  /** Show the device selector / start-stop / fullscreen toolbar under the stage. */
  showControls?: boolean;
  className?: string;
  /** Extra hint shown in the "camera off" gate. */
  idleHint?: string;
}

interface StageSize {
  width: number;
  height: number;
}

const FULLSCREEN_PAD_X = 48;
const FULLSCREEN_PAD_Y = 156;

/**
 * Live camera stage: shared MediaStream preview, overlay canvas owned by the
 * VisionEngine, camera gate states (off / starting / error), device toolbar
 * and fullscreen support.
 */
export function CameraStage({ showControls = true, className, idleHint }: CameraStageProps) {
  const { engine, snapshot } = useVision();
  const { settings } = useSettings();
  const { camera, frameSize, fps } = snapshot;

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageSize, setStageSize] = useState<StageSize>({ width: 0, height: 0 });

  const stream = camera.stream;
  const running = camera.status === 'running' && Boolean(stream);
  const starting = camera.status === 'starting';
  const aspect = frameSize.width > 0 && frameSize.height > 0 ? frameSize.width / frameSize.height : 16 / 9;

  /* Attach the overlay canvas to the engine and keep its backing store sharp. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    engine.attachCanvas(canvas);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      engine.attachCanvas(null);
    };
  }, [engine]);

  /* Mirror the MediaStream into the visible preview video. Frames stay unmirrored for inference. */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!stream) {
      video.pause();
      video.srcObject = null;
      return;
    }

    video.srcObject = stream;
    const playPromise = video.play();
    if (playPromise) playPromise.catch(() => undefined);

    return () => {
      video.pause();
    };
  }, [stream]);

  /* Track fullscreen changes triggered by the browser (Esc key, etc.). */
  useEffect(() => {
    const stage = stageRef.current;
    const handleChange = () => {
      setIsFullscreen(document.fullscreenElement === stage);
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      if (stage && document.fullscreenElement === stage) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, []);

  /* Observe the stage size so the viewport can be fitted while in fullscreen. */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      const rect = stage.getBoundingClientRect();
      setStageSize({ width: rect.width, height: rect.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const toggleFullscreen = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement === stage) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (stage.requestFullscreen) {
      void stage.requestFullscreen().catch(() => undefined);
    }
  }, []);

  const deviceOptions = useMemo(() => {
    const devices = camera.devices;
    if (devices.length === 0) return [{ value: '', label: 'Default camera' }];
    const activeId = camera.deviceId;
    const options = devices.map((device) => ({ value: device.deviceId, label: device.label }));
    if (activeId && !devices.some((device) => device.deviceId === activeId)) {
      options.unshift({ value: activeId, label: 'Active camera' });
    }
    return options;
  }, [camera.devices, camera.deviceId]);

  const selectedDevice = useMemo(() => {
    const devices = camera.devices;
    if (devices.some((device) => device.deviceId === camera.deviceId)) return camera.deviceId ?? '';
    return devices[0]?.deviceId ?? '';
  }, [camera.devices, camera.deviceId]);

  const viewportStyle: CSSProperties = isFullscreen && stageSize.width > 0
    ? (() => {
        const maxWidth = Math.max(240, stageSize.width - FULLSCREEN_PAD_X);
        const maxHeight = Math.max(180, stageSize.height - FULLSCREEN_PAD_Y);
        let width = maxWidth;
        let height = width / aspect;
        if (height > maxHeight) {
          height = maxHeight;
          width = height * aspect;
        }
        return { width: `${Math.round(width)}px`, height: `${Math.round(height)}px` };
      })()
    : { aspectRatio: `${aspect}` };

  const renderGate = () => {
    if (camera.status === 'starting') {
      return (
        <div className="camera-gate" role="status" aria-live="polite">
          <span className="camera-gate__icon camera-gate__icon--pulse" aria-hidden="true">
            <LoaderCircle size={26} className="spin" />
          </span>
          <h3 className="camera-gate__title">Waiting for camera…</h3>
          <p className="camera-gate__text">Allow camera access in the browser prompt. The video stream stays on this device.</p>
          <Button variant="secondary" icon={CameraOff} onClick={() => engine.stopCamera()}>
            Cancel
          </Button>
        </div>
      );
    }

    if (camera.status === 'error' && camera.error) {
      return (
        <div className="camera-gate camera-gate--error" role="alert">
          <span className="camera-gate__icon camera-gate__icon--error" aria-hidden="true">
            <TriangleAlert size={26} />
          </span>
          <h3 className="camera-gate__title">{camera.error.title}</h3>
          <p className="camera-gate__text">{camera.error.message}</p>
          <p className="camera-gate__hint">{camera.error.hint}</p>
          <div className="camera-gate__actions">
            <Button
              variant="primary"
              icon={Camera}
              onClick={() => void engine.startCamera(camera.deviceId ?? undefined)}
            >
              Try again
            </Button>
            <Button variant="subtle" onClick={() => void engine.refreshDevices()}>
              Refresh devices
            </Button>
          </div>
        </div>
      );
    }

    if (!running) {
      return (
        <div className="camera-gate">
          <span className="camera-gate__icon" aria-hidden="true">
            <Camera size={26} />
          </span>
          <h3 className="camera-gate__title">Camera is off</h3>
          <p className="camera-gate__text">
            Start your camera to run every enabled model locally in this browser.
            {idleHint ? ` ${idleHint}` : ''}
          </p>
          {typeof window !== 'undefined' && window.isSecureContext === false ? (
            <p className="camera-gate__hint">Camera access requires HTTPS or http://localhost.</p>
          ) : null}
          <Button variant="primary" size="lg" icon={Camera} onClick={() => void engine.startCamera()}>
            Start camera
          </Button>
          <p className="camera-gate__privacy">
            <ShieldCheck size={14} aria-hidden="true" />
            Frames stay on this device — nothing is uploaded.
          </p>
        </div>
      );
    }

    return null;
  };

  return (
    <div ref={stageRef} className={['camera-stage', className ?? ''].filter(Boolean).join(' ')}>
      <div
        className="camera-stage__viewport"
        style={viewportStyle}
        onDoubleClick={() => {
          if (running) toggleFullscreen();
        }}
      >
        <video
          ref={videoRef}
          className={`camera-stage__video${settings.mirror ? ' is-mirrored' : ''}`}
          muted
          playsInline
          autoPlay
          aria-label="Live camera preview"
        />
        <canvas ref={canvasRef} className="camera-stage__overlay" aria-hidden="true" />

        {running ? (
          <div className="camera-stage__hud" aria-hidden="true">
            <span className="stage-chip stage-chip--live">
              <span className="stage-chip__dot" />
              LIVE
            </span>
            <span className="stage-chip">
              {frameSize.width}×{frameSize.height} · {fps} FPS
            </span>
          </div>
        ) : null}

        {renderGate()}
      </div>

      {isFullscreen ? (
        <button type="button" className="camera-stage__exit" onClick={toggleFullscreen}>
          <Minimize2 size={15} aria-hidden="true" />
          Exit fullscreen
        </button>
      ) : null}

      {showControls ? (
        <div className="camera-stage__controls">
          <Select
            ariaLabel="Camera device"
            value={selectedDevice}
            options={deviceOptions}
            disabled={starting || camera.devices.length === 0}
            className="camera-stage__select"
            onChange={(deviceId) => void engine.selectCamera(deviceId)}
          />
          <div className="camera-stage__control-actions">
            {running ? (
              <Button variant="secondary" icon={CameraOff} onClick={() => engine.stopCamera()}>
                Stop
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={Camera}
                loading={starting}
                onClick={() => void engine.startCamera()}
              >
                {camera.status === 'error' ? 'Retry' : starting ? 'Starting' : 'Start camera'}
              </Button>
            )}
            <Button
              variant="secondary"
              iconOnly
              icon={isFullscreen ? Minimize2 : Maximize2}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              disabled={!running}
              onClick={toggleFullscreen}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
