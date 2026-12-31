import { Grip, Hand, ScanFace, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge, Button, Card, ToggleField } from '../../components/ui';
import { CameraStage } from '../../components/vision/CameraStage';
import { HandResults } from '../../components/vision/HandResults';
import { RuntimeList } from '../../components/vision/RuntimeList';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { MODULE_META } from '../../vision/moduleMeta';
import { RUNTIME_VERSIONS } from '../../vision/models';

const GESTURE_GUIDE: Array<{ name: string; rule: string }> = [
  { name: 'Open palm', rule: 'All five fingers extended.' },
  { name: 'Closed fist', rule: 'No fingers extended.' },
  { name: 'Thumbs up', rule: 'Only the thumb, pointing upward.' },
  { name: 'Thumbs down', rule: 'Only the thumb, pointing downward.' },
  { name: 'Peace', rule: 'Index and middle finger extended.' },
  { name: 'Pointing', rule: 'Only the index finger extended.' },
  { name: 'OK', rule: 'Thumb and index tips pinched, other three extended.' },
];

const FEATURES = [
  {
    icon: Hand,
    title: '21 landmarks per hand',
    text: 'Wrist, thumb, index, middle, ring and pinky joints from the MediaPipe hand landmark model (OpenCV DNN in Python).',
  },
  {
    icon: ScanFace,
    title: 'Left / right handedness',
    text: 'Handedness comes straight from the model, evaluated on the unmirrored frame for consistent labels.',
  },
  {
    icon: Sparkles,
    title: '7 geometric gestures',
    text: 'Finger extension is measured relative to the wrist and palm size, then smoothed with a majority vote.',
  },
  {
    icon: Grip,
    title: 'Up to 2 hands',
    text: 'Both hands are tracked independently with stable IDs, finger counts and motion estimates.',
  },
];

export function HandView() {
  const navigate = useNavigate();
  const { snapshot } = useVision();
  const { settings, updateModule, updateGesture } = useSettings();
  const meta = MODULE_META.hand;
  const hand = settings.hand;
  const gesture = settings.gesture;
  const cameraRunning = snapshot.camera.status === 'running';

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <Badge tone="violet" dot>
            {meta.modelName} + gesture rules
          </Badge>
        }
        title="Hand & Gesture"
        description="Track up to two hands with 21 landmarks each, left/right handedness, finger counts and seven geometric gestures."
        actions={
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => navigate('/settings')}>
            Configure
          </Button>
        }
      />

      <div className="workspace">
        <div className="workspace__primary">
          <CameraStage idleHint="Hand and gesture detection share the same camera stream." />

          <Card
            title="Inside the hand pipeline"
            subtitle="Two OpenCV DNN models — palm detection, then hand landmarks — run in Python and feed both hand metrics and the gesture classifier."
            icon={<Hand size={18} aria-hidden="true" />}
          >
            <div className="feature-grid">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="feature-tile">
                    <span className="feature-tile__icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <p className="feature-tile__title">{feature.title}</p>
                    <p className="feature-tile__text">{feature.text}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card
            title="Gesture dictionary"
            subtitle="Displayed gestures are smoothed over the last five samples per tracked hand to avoid flicker."
            icon={<Sparkles size={18} aria-hidden="true" />}
          >
            <div className="gesture-grid">
              {GESTURE_GUIDE.map((item) => (
                <div
                  key={item.name}
                  className="gesture-item"
                  style={{ '--accent': gesture.color } as CSSProperties}
                >
                  <span className="gesture-item__dot" aria-hidden="true" />
                  <div>
                    <p className="gesture-item__name">{item.name}</p>
                    <p className="gesture-item__rule">{item.rule}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <aside className="workspace__side">
          <Card
            title="Hands in frame"
            subtitle="Live tracked hands, finger states and gestures."
            icon={<Hand size={18} aria-hidden="true" />}
            actions={<Badge tone={snapshot.stats.hands > 0 ? 'violet' : 'neutral'}>{snapshot.stats.hands}</Badge>}
          >
            <HandResults />
          </Card>

          <Card
            title="Hand & gesture modules"
            subtitle="The hand model stays loaded while either module is enabled."
            icon={<SlidersHorizontal size={18} aria-hidden="true" />}
          >
            <div className="stack-md">
              <ToggleField
                label="Hand detection"
                description="Landmarks, handedness and finger count."
                checked={hand.enabled}
                onChange={(enabled) => updateModule('hand', { enabled })}
              />
              <ToggleField
                label="Gesture recognition"
                description="Classifies the seven gestures from hand landmarks."
                checked={gesture.enabled}
                onChange={(enabled) => updateGesture({ enabled })}
              />
              <div className="card-divider" />
              <dl className="kv-grid">
                <div>
                  <dt>Confidence</dt>
                  <dd>{hand.threshold.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Frequency</dt>
                  <dd>{hand.frequencyHz} Hz</dd>
                </div>
                <div>
                  <dt>Hand overlay</dt>
                  <dd>
                    <span className="inline-swatch" style={{ background: hand.color }} />
                    {hand.color.toUpperCase()}
                  </dd>
                </div>
                <div>
                  <dt>Gesture overlay</dt>
                  <dd>
                    <span className="inline-swatch" style={{ background: gesture.color }} />
                    {gesture.color.toUpperCase()}
                  </dd>
                </div>
              </dl>
              <div className="card-divider" />
              <RuntimeList moduleIds={['hand', 'gesture']} />
            </div>
          </Card>

          <Card title="Model details" icon={<Grip size={18} aria-hidden="true" />} className="detail-card">
            <dl className="detail-list">
              <div>
                <dt>Palm detector</dt>
                <dd>palm_detection_mediapipe_2023feb.onnx</dd>
              </div>
              <div>
                <dt>Landmark model</dt>
                <dd>handpose_estimation_mediapipe_2023feb.onnx</dd>
              </div>
              <div>
                <dt>Max hands</dt>
                <dd>2 per frame</dd>
              </div>
              <div>
                <dt>Gesture classifier</dt>
                <dd>Rule-based in Python, no extra model</dd>
              </div>
              <div>
                <dt>Runtime</dt>
                <dd>
                  Pyodide {RUNTIME_VERSIONS.pyodide} · Python {RUNTIME_VERSIONS.python} · OpenCV {RUNTIME_VERSIONS.opencv} (WASM)
                </dd>
              </div>
              <div>
                <dt>Gesture latency</dt>
                <dd>
                  {cameraRunning && snapshot.modules.gesture.state === 'ready'
                    ? `${snapshot.modules.gesture.latencyMs.toFixed(2)} ms`
                    : '—'}
                </dd>
              </div>
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}
