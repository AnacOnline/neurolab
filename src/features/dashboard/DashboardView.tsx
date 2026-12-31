import {
  ArrowRight,
  Camera,
  Cpu,
  Database,
  Lock,
  ScanEye,
  ShieldCheck,
  Sparkles,
  Square,
  Timer,
  Video,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandMark } from '../../components/layout/BrandMark';
import { Badge, Button, Card, Switch, type BadgeTone } from '../../components/ui';
import { LiveStatsGrid } from '../../components/vision/LiveStatsGrid';
import { MODULE_ICONS } from '../../components/vision/moduleVisuals';
import { RuntimeList } from '../../components/vision/RuntimeList';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { MODULE_META } from '../../vision/moduleMeta';
import type { ModuleId, ModuleRuntimeStats } from '../../vision/types';

interface DashboardModule {
  id: ModuleId;
  enabled: boolean;
  color: string;
  toggle: () => void;
}

function moduleBadge(
  enabled: boolean,
  cameraRunning: boolean,
  stats: ModuleRuntimeStats,
): { tone: BadgeTone; label: string; pulse: boolean } {
  if (!enabled) return { tone: 'neutral', label: 'Disabled', pulse: false };
  if (!cameraRunning) return { tone: 'neutral', label: 'Standby', pulse: false };
  switch (stats.state) {
    case 'loading':
      return { tone: 'warning', label: 'Loading model…', pulse: true };
    case 'ready':
      return { tone: 'success', label: `${stats.backend} · ${stats.latencyMs.toFixed(1)} ms`, pulse: false };
    case 'error':
      return { tone: 'danger', label: 'Model error', pulse: false };
    case 'idle':
      return { tone: 'info', label: 'Queued', pulse: false };
    default:
      return { tone: 'neutral', label: 'Unavailable', pulse: false };
  }
}

const PRIVACY_POINTS: Array<{ icon: LucideIcon; title: string; text: string }> = [
  { icon: ShieldCheck, title: 'Frames stay local', text: 'Webcam frames are processed inside this browser tab and never uploaded.' },
  { icon: Lock, title: 'No cloud AI, no recording', text: 'Every model asset is served from this site. Nothing is recorded by default.' },
  { icon: Database, title: 'Local preferences only', text: 'Settings live in localStorage; optional local profiles use IndexedDB in the future.' },
  { icon: Zap, title: 'Python in your browser', text: 'All detection, tracking, gesture and posture logic runs in Python via Pyodide (WebAssembly) inside a Web Worker.' },
];

export function DashboardView() {
  const { engine, snapshot } = useVision();
  const { settings, updateModule, updateObject, updateGesture } = useSettings();
  const navigate = useNavigate();

  const { camera, frameSize, fps, modules } = snapshot;
  const running = camera.status === 'running';
  const starting = camera.status === 'starting';

  const enabledModels = [settings.face, settings.hand, settings.object, settings.pose].filter((module) => module.enabled).length;
  const totalModules = 5;
  const activeModules = [settings.face, settings.hand, settings.gesture, settings.object, settings.pose].filter(
    (module) => module.enabled,
  ).length;

  const moduleCards: DashboardModule[] = [
    {
      id: 'face',
      enabled: settings.face.enabled,
      color: settings.face.color,
      toggle: () => updateModule('face', { enabled: !settings.face.enabled }),
    },
    {
      id: 'hand',
      enabled: settings.hand.enabled,
      color: settings.hand.color,
      toggle: () => updateModule('hand', { enabled: !settings.hand.enabled }),
    },
    {
      id: 'gesture',
      enabled: settings.gesture.enabled,
      color: settings.gesture.color,
      toggle: () => updateGesture({ enabled: !settings.gesture.enabled }),
    },
    {
      id: 'object',
      enabled: settings.object.enabled,
      color: settings.object.color,
      toggle: () => updateObject({ enabled: !settings.object.enabled }),
    },
    {
      id: 'pose',
      enabled: settings.pose.enabled,
      color: settings.pose.color,
      toggle: () => updateModule('pose', { enabled: !settings.pose.enabled }),
    },
  ];

  return (
    <div className="page dashboard-page">
      <section className="hero">
        <div className="hero__glow hero__glow--one" aria-hidden="true" />
        <div className="hero__glow hero__glow--two" aria-hidden="true" />
        <div className="hero__content">
          <div className="hero__eyebrow">
            <Badge tone="accent" dot>
              Real models · local inference
            </Badge>
            <span className="hero__eyebrow-text">Python + OpenCV in your browser</span>
          </div>
          <h1 className="hero__title">
            Your camera,
            <br />
            <span className="gradient-text">understood locally.</span>
          </h1>
          <p className="hero__text">
            NeuroLab AI Vision turns a single webcam stream into a real-time perception workspace — faces, hands,
            gestures, 80 object classes and full-body pose — with every frame processed on this device in Python.
          </p>
          <div className="hero__actions">
            {running ? (
              <Button variant="primary" size="lg" icon={Square} onClick={() => engine.stopCamera()}>
                Stop camera
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon={Camera} loading={starting} onClick={() => void engine.startCamera()}>
                {camera.status === 'error' ? 'Retry camera' : starting ? 'Starting camera…' : 'Start camera'}
              </Button>
            )}
            <Button variant="secondary" size="lg" icon={ScanEye} onClick={() => navigate('/live')}>
              Open Live Vision
            </Button>
          </div>
          <div className="hero__meta">
            <span className="hero__meta-item">
              <Cpu size={14} aria-hidden="true" />
              {enabledModels}/4 models enabled
            </span>
            <span className="hero__meta-item">
              <Video size={14} aria-hidden="true" />
              {running ? `${frameSize.width}×${frameSize.height} · ${fps} FPS` : 'Camera idle'}
            </span>
            <span className="hero__meta-item">
              <ShieldCheck size={14} aria-hidden="true" />
              Nothing leaves this device
            </span>
          </div>
        </div>

        <div className="hero__visual" aria-hidden="true">
          <div className="hero-orbit">
            <span className="hero-orbit__ring hero-orbit__ring--outer" />
            <span className="hero-orbit__ring hero-orbit__ring--mid" />
            <span className="hero-orbit__ring hero-orbit__ring--inner" />
            <span className="hero-orbit__core">
              <BrandMark size={58} />
            </span>
            <span className="hero-orbit__node hero-orbit__node--a" style={{ background: settings.face.color }} />
            <span className="hero-orbit__node hero-orbit__node--b" style={{ background: settings.hand.color }} />
            <span className="hero-orbit__node hero-orbit__node--c" style={{ background: settings.object.color }} />
            <span className="hero-orbit__node hero-orbit__node--d" style={{ background: settings.pose.color }} />
          </div>
          <div className="hero__visual-cards">
            <div className="hero-mini-card">
              <span className="hero-mini-card__label">Engine state</span>
              <span className="hero-mini-card__value">
                {running ? 'Streaming' : camera.status === 'error' ? 'Camera error' : starting ? 'Requesting camera' : 'Standby'}
              </span>
            </div>
            <div className="hero-mini-card">
              <span className="hero-mini-card__label">Active modules</span>
              <span className="hero-mini-card__value">
                {activeModules} / {totalModules}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="overview-heading">
        <div className="section__head">
          <div>
            <h2 id="overview-heading" className="section__title">
              Live overview
            </h2>
            <p className="section__subtitle">Measured from the render loop and each model pipeline — zeros simply mean nothing is detected yet.</p>
          </div>
          <Badge tone={running ? 'success' : 'neutral'} dot pulse={running}>
            {running ? 'Updating live' : 'Camera idle'}
          </Badge>
        </div>
        <LiveStatsGrid />
      </section>

      <section className="section" aria-labelledby="modules-heading">
        <div className="section__head">
          <div>
            <h2 id="modules-heading" className="section__title">
              Detection modules
            </h2>
            <p className="section__subtitle">Toggle any module at any time — the camera stays on and only that pipeline restarts.</p>
          </div>
          <Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => navigate('/settings')}>
            Tune thresholds
          </Button>
        </div>

        <div className="module-grid">
          {moduleCards.map((item) => {
            const meta = MODULE_META[item.id];
            const Icon = MODULE_ICONS[item.id];
            const badge = moduleBadge(item.enabled, running, modules[item.id]);
            return (
              <article
                key={item.id}
                className={`module-card${item.enabled ? '' : ' is-off'}`}
                style={{ '--accent': item.color } as CSSProperties}
              >
                <div className="module-card__top">
                  <span className="module-card__icon" aria-hidden="true">
                    <Icon size={21} />
                  </span>
                  <Switch
                    checked={item.enabled}
                    onChange={item.toggle}
                    label={`${item.enabled ? 'Disable' : 'Enable'} ${meta.name}`}
                  />
                </div>
                <div className="module-card__body">
                  <h3 className="module-card__title">{meta.name}</h3>
                  <p className="module-card__model">{meta.modelName}</p>
                  <p className="module-card__description">{meta.description}</p>
                </div>
                <div className="module-card__footer">
                  <Badge tone={badge.tone} dot pulse={badge.pulse}>
                    {badge.label}
                  </Badge>
                  <button type="button" className="text-link" onClick={() => navigate(meta.route)}>
                    Open view
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="dashboard-lower">
        <Card
          title="Engine runtime"
          subtitle="Per-pipeline state, backend, smoothed latency and inference rate."
          icon={<Cpu size={18} aria-hidden="true" />}
          actions={
            <Badge tone={running ? 'success' : 'neutral'} dot pulse={running}>
              {running ? `${fps} FPS render` : 'Standby'}
            </Badge>
          }
          className="runtime-card"
        >
          <RuntimeList />
        </Card>

        <Card
          title="Private by architecture"
          subtitle="A local-first lab means there is no server to send your camera to."
          icon={<ShieldCheck size={18} aria-hidden="true" />}
          className="privacy-card"
        >
          <ul className="privacy-list">
            {PRIVACY_POINTS.map((point) => {
              const Icon = point.icon;
              return (
                <li key={point.title} className="privacy-list__item">
                  <span className="privacy-list__icon" aria-hidden="true">
                    <Icon size={16} />
                  </span>
                  <div>
                    <p className="privacy-list__title">{point.title}</p>
                    <p className="privacy-list__text">{point.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="privacy-card__footer">
            <div className="privacy-card__chips">
              <span className="mini-chip">
                <Timer size={13} aria-hidden="true" /> 1-30 Hz max rate per module
              </span>
              <span className="mini-chip">
                <Sparkles size={13} aria-hidden="true" /> 7 gestures
              </span>
            </div>
            <Button variant="subtle" size="sm" iconRight={ArrowRight} onClick={() => navigate('/about')}>
              How it works
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
