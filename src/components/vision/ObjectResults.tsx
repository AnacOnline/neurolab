import { Box, CameraOff } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { EmptyState } from '../ui';
import { boxSize, capitalize, formatSpeed, percent } from './format';

export function ObjectResults() {
  const { snapshot } = useVision();
  const { settings } = useSettings();
  const objects = snapshot.results.object;
  const cameraRunning = snapshot.camera.status === 'running';
  const color = settings.object.color;

  if (!cameraRunning) {
    return (
      <EmptyState
        icon={CameraOff}
        title="Camera is off"
        description="Start the camera to detect up to 80 everyday object classes with NanoDet."
      />
    );
  }

  if (!settings.object.enabled) {
    return (
      <EmptyState
        icon={Box}
        title="Object detection is disabled"
        description="Turn the object module back on to run NanoDet in the Python worker again."
      />
    );
  }

  if (objects.length === 0) {
    return (
      <EmptyState
        icon={Box}
        title="No objects detected"
        description="Point the camera at everyday items such as a cup, laptop, bottle or chair, then hold them steady in the frame."
      />
    );
  }

  return (
    <ul className="detection-list">
      {objects.map((object) => (
        <li key={object.id} className="detection-item" style={{ '--item-accent': color } as CSSProperties}>
          <div className="detection-item__top">
            <div className="detection-item__title">
              <span className="detection-item__swatch" aria-hidden="true" />
              <span className="detection-item__class">{capitalize(object.className)}</span>
              <span className="detection-item__tag">#{object.id}</span>
            </div>
            <span className="confidence-value">{percent(object.score)}</span>
          </div>
          <div className="confidence-bar" aria-hidden="true">
            <span className="confidence-bar__fill" style={{ width: `${Math.round(object.score * 100)}%` }} />
          </div>
          <dl className="kv-grid">
            <div>
              <dt>COCO class</dt>
              <dd>
                {object.classId + 1} / 80
              </dd>
            </div>
            <div>
              <dt>Box</dt>
              <dd>{boxSize(object.box.width, object.box.height)}</dd>
            </div>
            <div>
              <dt>Motion</dt>
              <dd>{formatSpeed(object.velocity)}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}
