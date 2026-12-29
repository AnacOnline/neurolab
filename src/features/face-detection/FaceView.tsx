import { Compass, Crosshair, Fingerprint, ScanFace, SlidersHorizontal, Users } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge, Button, Card, ToggleField } from '../../components/ui';
import { CameraStage } from '../../components/vision/CameraStage';
import { FaceResults } from '../../components/vision/FaceResults';
import { RuntimeList } from '../../components/vision/RuntimeList';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { MODULE_META } from '../../vision/moduleMeta';

const FEATURES = [
  {
    icon: Crosshair,
    title: '478-point face mesh',
    text: 'Face Landmarker returns dense 3D landmarks for eyes, brows, lips, iris and the face oval.',
  },
  {
    icon: Compass,
    title: 'Head orientation',
    text: 'Yaw, pitch and roll are estimated from the eye line, nose tip and chin geometry in degrees.',
  },
  {
    icon: Users,
    title: 'Multi-face',
    text: 'Up to five faces per frame are tracked, each with a real BlazeFace detection score.',
  },
  {
    icon: Fingerprint,
    title: 'Stable track IDs',
    text: 'Greedy IoU + center matching keeps a stable ID and motion estimate for each face.',
  },
];

export function FaceView() {
  const navigate = useNavigate();
  const { snapshot } = useVision();
  const { settings, updateModule } = useSettings();
  const meta = MODULE_META.face;
  const face = settings.face;
  const runtime = snapshot.modules.face;
  const cameraRunning = snapshot.camera.status === 'running';

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <Badge tone="info" dot>
            {meta.modelName}
          </Badge>
        }
        title="Face Detection"
        description="Multi-face detection with dense 478-landmark meshes, head orientation estimates and persistent track IDs — all on-device."
        actions={
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => navigate('/settings')}>
            Configure
          </Button>
        }
      />

      <div className="workspace">
        <div className="workspace__primary">
          <CameraStage idleHint="Face detection starts automatically once the stream is live." />

          <Card
            title="Inside the face pipeline"
            subtitle="Two lightweight MediaPipe models work together on every processed frame."
            icon={<ScanFace size={18} aria-hidden="true" />}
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
        </div>

        <aside className="workspace__side">
          <Card
            title="Faces in frame"
            subtitle="Live tracked faces from the latest inference."
            icon={<ScanFace size={18} aria-hidden="true" />}
            actions={<Badge tone={snapshot.stats.faces > 0 ? 'info' : 'neutral'}>{snapshot.stats.faces}</Badge>}
          >
            <FaceResults />
          </Card>

          <Card
            title="Face module"
            subtitle="Control the pipeline and inspect its runtime."
            icon={<SlidersHorizontal size={18} aria-hidden="true" />}
          >
            <div className="stack-md">
              <ToggleField
                label="Face detection"
                description="Toggle live without restarting the camera."
                checked={face.enabled}
                onChange={(enabled) => updateModule('face', { enabled })}
              />
              <div className="card-divider" />
              <dl className="kv-grid">
                <div>
                  <dt>Confidence</dt>
                  <dd>{face.threshold.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Frequency</dt>
                  <dd>{face.frequencyHz} Hz</dd>
                </div>
                <div>
                  <dt>Overlay</dt>
                  <dd>
                    <span className="inline-swatch" style={{ background: face.color }} />
                    {face.color.toUpperCase()}
                  </dd>
                </div>
                <div>
                  <dt>Backend</dt>
                  <dd>{cameraRunning && runtime.state === 'ready' ? runtime.backend : '—'}</dd>
                </div>
              </dl>
              <div className="card-divider" />
              <RuntimeList moduleIds={['face']} />
            </div>
          </Card>

          <Card title="Model details" icon={<Compass size={18} aria-hidden="true" />} className="detail-card">
            <dl className="detail-list">
              <div>
                <dt>Landmark model</dt>
                <dd>face_landmarker.task</dd>
              </div>
              <div>
                <dt>Detector model</dt>
                <dd>blaze_face_short_range.tflite</dd>
              </div>
              <div>
                <dt>Max faces</dt>
                <dd>5 per frame</dd>
              </div>
              <div>
                <dt>Runtime</dt>
                <dd>MediaPipe Tasks Vision 1.5.0 · GPU → CPU</dd>
              </div>
              <div>
                <dt>Assets</dt>
                <dd>Local, same-origin, version-pinned</dd>
              </div>
            </dl>
            <p className="fine-print">
              Orientation angles are heuristic estimates from landmark geometry, not biometric identity data.{' '}
              <span className="inline-swatch" style={{ background: face.color } as CSSProperties} />
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
