import { CameraOff, ScanFace } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { Badge, EmptyState } from '../ui';
import { boxSize, formatSpeed, percent, signedDegrees } from './format';

export function FaceResults() {
  const { snapshot } = useVision();
  const { settings } = useSettings();
  const faces = snapshot.results.face;
  const cameraRunning = snapshot.camera.status === 'running';
  const color = settings.face.color;

  if (!cameraRunning) {
    return (
      <EmptyState
        icon={CameraOff}
        title="Camera is off"
        description="Start the camera to see live face boxes, landmarks, orientation and track IDs."
      />
    );
  }

  if (!settings.face.enabled) {
    return (
      <EmptyState
        icon={ScanFace}
        title="Face detection is disabled"
        description="Turn the face module back on to resume detection without restarting the camera."
      />
    );
  }

  if (faces.length === 0) {
    return (
      <EmptyState
        icon={ScanFace}
        title="No faces detected"
        description="Look toward the camera in good lighting. If detection is unreliable, lower the confidence threshold in Settings."
      />
    );
  }

  return (
    <ul className="detection-list">
      {faces.map((face) => (
        <li key={face.id} className="detection-item" style={{ '--item-accent': color } as CSSProperties}>
          <div className="detection-item__top">
            <div className="detection-item__title">
              <span className="detection-item__swatch" aria-hidden="true" />
              <span>Face #{face.id}</span>
              <Badge tone="info">{face.orientation}</Badge>
              <span className="detection-item__tag">478 landmarks</span>
            </div>
            <span className="confidence-value">{percent(face.score)}</span>
          </div>
          <div className="confidence-bar" aria-hidden="true">
            <span className="confidence-bar__fill" style={{ width: `${Math.round(face.score * 100)}%` }} />
          </div>
          <dl className="kv-grid">
            <div>
              <dt>Yaw</dt>
              <dd>{signedDegrees(face.yaw)}</dd>
            </div>
            <div>
              <dt>Pitch</dt>
              <dd>{signedDegrees(face.pitch)}</dd>
            </div>
            <div>
              <dt>Roll</dt>
              <dd>{signedDegrees(face.roll)}</dd>
            </div>
            <div>
              <dt>Box</dt>
              <dd>{boxSize(face.box.width, face.box.height)}</dd>
            </div>
            <div>
              <dt>Motion</dt>
              <dd>{formatSpeed(face.velocity)}</dd>
            </div>
            <div>
              <dt>Landmarks</dt>
              <dd>{face.landmarks.length} pts</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}
