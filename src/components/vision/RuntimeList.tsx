import { RefreshCw } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { MODULE_META, MODULE_ORDER } from '../../vision/moduleMeta';
import type { VisionSettings } from '../../vision/settings';
import type { ModuleId, ModuleLoadState, ModuleRuntimeStats } from '../../vision/types';
import { Badge, Button, type BadgeTone } from '../ui';
import { MODULE_ICONS } from './moduleVisuals';

function isModuleEnabled(id: ModuleId, settings: VisionSettings): boolean {
  return id === 'gesture' ? settings.gesture.enabled : settings[id].enabled;
}

function moduleColor(id: ModuleId, settings: VisionSettings): string {
  if (id === 'gesture') return settings.gesture.color;
  return settings[id].color;
}

interface RuntimeStateView {
  tone: BadgeTone;
  label: string;
}

function describeState(
  id: ModuleId,
  stats: ModuleRuntimeStats,
  enabled: boolean,
  cameraRunning: boolean,
): RuntimeStateView {
  if (!enabled) return { tone: 'neutral', label: 'Disabled' };
  if (!cameraRunning) return { tone: 'neutral', label: 'Standby' };

  const state: ModuleLoadState = stats.state;
  switch (state) {
    case 'loading':
      return { tone: 'warning', label: 'Loading model…' };
    case 'ready':
      return { tone: 'success', label: 'Running' };
    case 'error':
      return { tone: 'danger', label: 'Error' };
    case 'idle':
      return { tone: 'info', label: 'Queued' };
    case 'disabled':
      return { tone: 'neutral', label: 'Unavailable' };
    default:
      return { tone: 'neutral', label: id };
  }
}

export interface RuntimeListProps {
  moduleIds?: ModuleId[];
}

/**
 * Per-module runtime telemetry measured by the engine: load state, backend,
 * smoothed inference latency, inference rate and processed frame count.
 */
export function RuntimeList({ moduleIds = MODULE_ORDER }: RuntimeListProps) {
  const { snapshot, engine } = useVision();
  const { settings } = useSettings();
  const cameraRunning = snapshot.camera.status === 'running';

  return (
    <ul className="runtime-list">
      {moduleIds.map((id) => {
        const meta = MODULE_META[id];
        const stats = snapshot.modules[id];
        const enabled = isModuleEnabled(id, settings);
        const state = describeState(id, stats, enabled, cameraRunning);
        const Icon = MODULE_ICONS[id];
        const color = moduleColor(id, settings);
        const showMetrics = enabled && cameraRunning && stats.state === 'ready';

        return (
          <li key={id} className="runtime-row" style={{ '--module-color': color } as CSSProperties}>
            <div className="runtime-row__main">
              <span className="runtime-row__icon" aria-hidden="true">
                <Icon size={17} />
              </span>
              <div className="runtime-row__info">
                <div className="runtime-row__title-line">
                  <span className="runtime-row__name">{meta.name}</span>
                  <Badge tone={state.tone} dot pulse={state.label === 'Loading model…'}>
                    {state.label}
                  </Badge>
                </div>
                <span className="runtime-row__model">{meta.modelName}</span>
              </div>
            </div>

            {stats.state === 'error' && enabled && stats.lastError ? (
              <div className="runtime-row__error">
                <p>{stats.lastError}</p>
                <Button variant="subtle" size="sm" icon={RefreshCw} onClick={() => engine.retryModule(id)}>
                  Retry
                </Button>
              </div>
            ) : null}

            <div className="runtime-row__metrics">
              <div className="runtime-metric">
                <span className="runtime-metric__label">Backend</span>
                <span className="runtime-metric__value">{showMetrics ? stats.backend : '—'}</span>
              </div>
              <div className="runtime-metric">
                <span className="runtime-metric__label">Latency</span>
                <span className="runtime-metric__value">{showMetrics ? `${stats.latencyMs.toFixed(1)} ms` : '—'}</span>
              </div>
              <div className="runtime-metric">
                <span className="runtime-metric__label">Inference</span>
                <span className="runtime-metric__value">{showMetrics ? `${stats.inferenceFps.toFixed(1)} Hz` : '—'}</span>
              </div>
              <div className="runtime-metric">
                <span className="runtime-metric__label">Frames</span>
                <span className="runtime-metric__value">{showMetrics ? stats.processedFrames.toLocaleString() : '—'}</span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
