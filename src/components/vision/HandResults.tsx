import { CameraOff, Hand, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { Badge, EmptyState } from '../ui';
import { boxSize, formatSpeed, percent } from './format';

const FINGER_LABELS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

export function HandResults() {
  const { snapshot } = useVision();
  const { settings } = useSettings();
  const hands = snapshot.results.hand;
  const cameraRunning = snapshot.camera.status === 'running';
  const handColor = settings.hand.color;
  const gestureColor = settings.gesture.color;

  if (!cameraRunning) {
    return (
      <EmptyState
        icon={CameraOff}
        title="Camera is off"
        description="Start the camera to see live hands, finger counts and recognized gestures."
      />
    );
  }

  if (!settings.hand.enabled && !settings.gesture.enabled) {
    return (
      <EmptyState
        icon={Hand}
        title="Hand and gesture modules are disabled"
        description="Enable hand detection, gesture recognition, or both to see live results."
      />
    );
  }

  if (hands.length === 0) {
    return (
      <EmptyState
        icon={Hand}
        title="No hands detected"
        description="Hold one or two hands inside the frame. Open your palm toward the camera and keep it well lit."
      />
    );
  }

  return (
    <ul className="detection-list">
      {hands.map((hand) => (
        <li key={hand.id} className="detection-item" style={{ '--item-accent': handColor } as CSSProperties}>
          <div className="detection-item__top">
            <div className="detection-item__title">
              <span className="detection-item__swatch" aria-hidden="true" />
              <span>{hand.handedness === 'Unknown' ? 'Hand' : `${hand.handedness} hand`} #{hand.id}</span>
              <Badge tone="neutral">{hand.handedness}</Badge>
              {settings.gesture.enabled && hand.gesture !== 'None' ? (
                <span className="accent-chip" style={{ '--chip-color': gestureColor } as CSSProperties}>
                  <Sparkles size={12} aria-hidden="true" />
                  {hand.gesture}
                </span>
              ) : null}
            </div>
            <span className="confidence-value">{percent(hand.score)}</span>
          </div>
          <div className="confidence-bar" aria-hidden="true">
            <span className="confidence-bar__fill" style={{ width: `${Math.round(hand.score * 100)}%` }} />
          </div>

          <div className="finger-row" aria-label={`${hand.fingers} fingers extended`}>
            {FINGER_LABELS.map((label, index) => {
              const extended = Boolean(hand.fingerStates[index]);
              return (
                <span
                  key={label}
                  className={`finger-pip${extended ? ' is-up' : ''}`}
                  title={`${label}: ${extended ? 'extended' : 'curled'}`}
                >
                  <span className="finger-pip__dot" aria-hidden="true" />
                  {label}
                </span>
              );
            })}
          </div>

          <dl className="kv-grid">
            <div>
              <dt>Fingers</dt>
              <dd>{hand.fingers} / 5</dd>
            </div>
            <div>
              <dt>Gesture</dt>
              <dd>{settings.gesture.enabled ? hand.gesture : 'Disabled'}</dd>
            </div>
            <div>
              <dt>Box</dt>
              <dd>{boxSize(hand.box.width, hand.box.height)}</dd>
            </div>
            <div>
              <dt>Motion</dt>
              <dd>{formatSpeed(hand.velocity)}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}
