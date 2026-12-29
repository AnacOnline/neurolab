import { Activity, Cpu, Layers, ScanEye, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge, Button, Card } from '../../components/ui';
import { CameraStage } from '../../components/vision/CameraStage';
import { FaceResults } from '../../components/vision/FaceResults';
import { HandResults } from '../../components/vision/HandResults';
import { LiveStatsGrid } from '../../components/vision/LiveStatsGrid';
import { ModuleToggleChips } from '../../components/vision/ModuleToggleChips';
import { ObjectResults } from '../../components/vision/ObjectResults';
import { OverlayQuickToggles } from '../../components/vision/OverlayQuickToggles';
import { PoseResults } from '../../components/vision/PoseResults';
import { RuntimeList } from '../../components/vision/RuntimeList';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import type { ModuleId } from '../../vision/types';

type ResultTab = 'face' | 'hand' | 'object' | 'pose';

const RESULT_TABS: Array<{ id: ResultTab; label: string; moduleId: ModuleId }> = [
  { id: 'face', label: 'Faces', moduleId: 'face' },
  { id: 'hand', label: 'Hands', moduleId: 'hand' },
  { id: 'object', label: 'Objects', moduleId: 'object' },
  { id: 'pose', label: 'People', moduleId: 'pose' },
];

function ResultPanel({ tab }: { tab: ResultTab }) {
  switch (tab) {
    case 'face':
      return <FaceResults />;
    case 'hand':
      return <HandResults />;
    case 'object':
      return <ObjectResults />;
    case 'pose':
      return <PoseResults />;
  }
}

export function LiveVisionView() {
  const navigate = useNavigate();
  const { snapshot } = useVision();
  const { settings } = useSettings();
  const [tab, setTab] = useState<ResultTab>('face');

  const { stats, camera } = snapshot;
  const running = camera.status === 'running';
  const enabledCount = [settings.face, settings.hand, settings.gesture, settings.object, settings.pose].filter(
    (module) => module.enabled,
  ).length;

  const counts: Record<ResultTab, number> = {
    face: stats.faces,
    hand: stats.hands,
    object: stats.objects,
    pose: stats.people,
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <Badge tone="accent" dot>
            Unified workspace
          </Badge>
        }
        title="Live Vision"
        description="One camera stream, every detector. Enable, disable or tune modules while the preview keeps running — no restart, no server."
        actions={
          <>
            <Badge tone={running ? 'success' : 'neutral'} dot pulse={running}>
              {running ? `${snapshot.fps} FPS · ${snapshot.frameSize.width}×${snapshot.frameSize.height}` : 'Camera idle'}
            </Badge>
            <Button variant="secondary" icon={SlidersHorizontal} onClick={() => navigate('/settings')}>
              Settings
            </Button>
          </>
        }
      />

      <div className="workspace">
        <div className="workspace__primary">
          <CameraStage />

          <Card
            title="Modules & overlay"
            subtitle="Changes apply on the next frame without interrupting the camera."
            actions={<Badge tone={enabledCount > 0 ? 'accent' : 'neutral'}>{enabledCount} / 5 enabled</Badge>}
          >
            <div className="stack-md">
              <ModuleToggleChips />
              <div className="card-divider" />
              <div className="overlay-row">
                <span className="overlay-row__label">Overlay</span>
                <OverlayQuickToggles />
              </div>
            </div>
          </Card>

          <Card
            title="Detected now"
            subtitle="Tracked results from the most recent completed inference of each model."
            icon={<ScanEye size={18} aria-hidden="true" />}
          >
            <div className="tab-bar" role="tablist" aria-label="Detection results">
              {RESULT_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`tab-btn${tab === item.id ? ' is-active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                  <span className="tab-btn__count">{counts[item.id]}</span>
                </button>
              ))}
            </div>
            <div className="tab-panel" role="tabpanel">
              <ResultPanel tab={tab} />
            </div>
          </Card>
        </div>

        <aside className="workspace__side">
          <Card
            title="Live telemetry"
            subtitle="Real counts and timings from the engine snapshot."
            icon={<Activity size={18} aria-hidden="true" />}
          >
            <LiveStatsGrid variant="compact" />
          </Card>

          <Card
            title="Recognized now"
            subtitle="Gestures and object categories in the latest results."
            icon={<Sparkles size={18} aria-hidden="true" />}
          >
            <div className="stack-md">
              <div>
                <p className="mini-heading">Gestures</p>
                {stats.gestures.length > 0 ? (
                  <div className="tag-row">
                    {stats.gestures.map((gesture) => (
                      <span
                        key={gesture}
                        className="accent-chip"
                        style={{ '--chip-color': settings.gesture.color } as CSSProperties}
                      >
                        {gesture}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="muted-text">No gesture recognized right now.</p>
                )}
              </div>
              <div className="card-divider" />
              <div>
                <p className="mini-heading">
                  <Layers size={13} aria-hidden="true" /> Object categories
                </p>
                {stats.categories.length > 0 ? (
                  <div className="tag-row">
                    {stats.categories.map((category) => (
                      <span
                        key={category.name}
                        className="accent-chip"
                        style={{ '--chip-color': settings.object.color } as CSSProperties}
                      >
                        {category.name}
                        <span className="accent-chip__count">×{category.count}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="muted-text">No objects detected right now.</p>
                )}
              </div>
            </div>
          </Card>

          <Card
            title="Runtime"
            subtitle="Per-module backend, latency and inference rate."
            icon={<Cpu size={18} aria-hidden="true" />}
          >
            <RuntimeList />
          </Card>
        </aside>
      </div>
    </div>
  );
}
