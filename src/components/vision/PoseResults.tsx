import { CameraOff, PersonStanding } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { EmptyState } from '../ui';
import { boxSize, capitalize, formatSpeed, percent } from './format';

const VISIBILITY_THRESHOLD = 0.5;

export function PoseResults() {
  const { snapshot } = useVision();
  const { settings } = useSettings();
  const people = snapshot.results.pose;
  const cameraRunning = snapshot.camera.status === 'running';
  const color = settings.pose.color;

  if (!cameraRunning) {
    return (
      <EmptyState
        icon={CameraOff}
        title="Camera is off"
        description="Start the camera to see 33-point skeletons, posture estimates and stable person IDs."
      />
    );
  }

  if (!settings.pose.enabled) {
    return (
      <EmptyState
        icon={PersonStanding}
        title="Pose detection is disabled"
        description="Turn the pose module back on to track bodies and classify posture again."
      />
    );
  }

  if (people.length === 0) {
    return (
      <EmptyState
        icon={PersonStanding}
        title="No people detected"
        description="Step back so your shoulders, hips and legs are visible — posture recognition needs most of the body in frame."
      />
    );
  }

  return (
    <ul className="detection-list">
      {people.map((person) => {
        const visibleLandmarks = person.landmarks.filter(
          (point) => (point.visibility ?? 1) >= VISIBILITY_THRESHOLD,
        ).length;

        return (
          <li key={person.id} className="detection-item" style={{ '--item-accent': color } as CSSProperties}>
            <div className="detection-item__top">
              <div className="detection-item__title">
                <span className="detection-item__swatch" aria-hidden="true" />
                <span>Person #{person.id}</span>
                <span className="accent-chip" style={{ '--chip-color': color } as CSSProperties}>
                  {capitalize(person.posture)}
                </span>
              </div>
              <span className="confidence-value">{percent(person.score)}</span>
            </div>
            <div className="confidence-bar" aria-hidden="true">
              <span className="confidence-bar__fill" style={{ width: `${Math.round(person.score * 100)}%` }} />
            </div>
            <dl className="kv-grid">
              <div>
                <dt>Posture</dt>
                <dd>{capitalize(person.posture)}</dd>
              </div>
              <div>
                <dt>Visible landmarks</dt>
                <dd>{visibleLandmarks} / 33</dd>
              </div>
              <div>
                <dt>Box</dt>
                <dd>{boxSize(person.box.width, person.box.height)}</dd>
              </div>
              <div>
                <dt>Motion</dt>
                <dd>{formatSpeed(person.velocity)}</dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
