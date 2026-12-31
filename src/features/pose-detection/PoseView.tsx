import { Activity, Bone, PersonStanding, SlidersHorizontal, Users } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge, Button, Card, ToggleField } from '../../components/ui';
import { CameraStage } from '../../components/vision/CameraStage';
import { PoseResults } from '../../components/vision/PoseResults';
import { RuntimeList } from '../../components/vision/RuntimeList';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { MODULE_META } from '../../vision/moduleMeta';
import { RUNTIME_VERSIONS } from '../../vision/models';

const FEATURES = [
  {
    icon: PersonStanding,
    title: '33 landmarks per person',
    text: 'Nose, eyes, ears, shoulders, elbows, wrists, hips, knees, ankles and feet with visibility scores.',
  },
  {
    icon: Users,
    title: 'Multi-person tracking',
    text: 'Up to four people per frame, each with an independent stable ID and motion estimate.',
  },
  {
    icon: Bone,
    title: 'Skeleton overlay',
    text: 'Connections are drawn only between landmarks the model reports as visible, so the overlay stays clean.',
  },
  {
    icon: Activity,
    title: 'Posture heuristics',
    text: 'Torso orientation and limb positions classify standing, sitting, lying, crouching and raised arms.',
  },
];

const POSTURE_GUIDE: Array<{ name: string; rule: string }> = [
  { name: 'Standing', rule: 'Torso upright with knees and ankles below the hips.' },
  { name: 'Sitting', rule: 'Thigh roughly horizontal with the lower leg pointing down.' },
  { name: 'Lying', rule: 'Shoulder and hip midpoints at nearly the same height.' },
  { name: 'Crouching', rule: 'Hips lowered close to ankle level with bent legs.' },
  { name: 'Arms raised', rule: 'Both wrists above shoulder height.' },
  { name: 'Hand raised', rule: 'One wrist clearly above shoulder height.' },
];

export function PoseView() {
  const navigate = useNavigate();
  const { snapshot } = useVision();
  const { settings, updateModule } = useSettings();
  const meta = MODULE_META.pose;
  const pose = settings.pose;
  const runtime = snapshot.modules.pose;
  const cameraRunning = snapshot.camera.status === 'running';

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <Badge tone="warning" dot>
            {meta.modelName}
          </Badge>
        }
        title="Pose Detection"
        description="33 body landmarks per person with skeleton rendering, multi-person tracking and heuristic posture recognition."
        actions={
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => navigate('/settings')}>
            Configure
          </Button>
        }
      />

      <div className="workspace">
        <div className="workspace__primary">
          <CameraStage idleHint="Pose detection starts automatically once the stream is live." />

          <Card
            title="Inside the pose pipeline"
            subtitle="A person detector and a 33-keypoint pose model run in Python via OpenCV DNN."
            icon={<PersonStanding size={18} aria-hidden="true" />}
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
            title="Posture reference"
            subtitle="Heuristics use the torso, shoulder and hip midpoints plus landmark visibility."
            icon={<Bone size={18} aria-hidden="true" />}
          >
            <div className="gesture-grid">
              {POSTURE_GUIDE.map((item) => (
                <div key={item.name} className="gesture-item" style={{ '--accent': pose.color } as CSSProperties}>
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
            title="People in frame"
            subtitle="Live tracked people, posture and landmark visibility."
            icon={<PersonStanding size={18} aria-hidden="true" />}
            actions={<Badge tone={snapshot.stats.people > 0 ? 'warning' : 'neutral'}>{snapshot.stats.people}</Badge>}
          >
            <PoseResults />
          </Card>

          <Card
            title="Pose module"
            subtitle="Control the pipeline and inspect its runtime."
            icon={<SlidersHorizontal size={18} aria-hidden="true" />}
          >
            <div className="stack-md">
              <ToggleField
                label="Pose detection"
                description="Toggle live without restarting the camera."
                checked={pose.enabled}
                onChange={(enabled) => updateModule('pose', { enabled })}
              />
              <div className="card-divider" />
              <dl className="kv-grid">
                <div>
                  <dt>Confidence</dt>
                  <dd>{pose.threshold.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Frequency</dt>
                  <dd>{pose.frequencyHz} Hz</dd>
                </div>
                <div>
                  <dt>Overlay</dt>
                  <dd>
                    <span className="inline-swatch" style={{ background: pose.color }} />
                    {pose.color.toUpperCase()}
                  </dd>
                </div>
                <div>
                  <dt>Backend</dt>
                  <dd>{cameraRunning && runtime.state === 'ready' ? runtime.backend : '—'}</dd>
                </div>
              </dl>
              <div className="card-divider" />
              <RuntimeList moduleIds={['pose']} />
            </div>
          </Card>

          <Card title="Model details" icon={<Bone size={18} aria-hidden="true" />} className="detail-card">
            <dl className="detail-list">
              <div>
                <dt>Person detector</dt>
                <dd>person_detection_mediapipe_2023mar.onnx</dd>
              </div>
              <div>
                <dt>Pose model</dt>
                <dd>pose_estimation_mediapipe_2023mar.onnx</dd>
              </div>
              <div>
                <dt>Landmarks</dt>
                <dd>33 per person</dd>
              </div>
              <div>
                <dt>Max people</dt>
                <dd>4 per frame</dd>
              </div>
              <div>
                <dt>Runtime</dt>
                <dd>
                  Pyodide {RUNTIME_VERSIONS.pyodide} · Python {RUNTIME_VERSIONS.python} · OpenCV {RUNTIME_VERSIONS.opencv} (WASM)
                </dd>
              </div>
              <div>
                <dt>Confidence score</dt>
                <dd>Pose model confidence</dd>
              </div>
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}
