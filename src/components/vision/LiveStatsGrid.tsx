import { Activity, Box, Cpu, Gauge, Hand, Layers, PersonStanding, ScanFace, Sparkles, Timer } from 'lucide-react';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import type { ModuleRuntimeStats } from '../../vision/types';
import { StatCard } from '../ui';

function averageLatency(modules: ModuleRuntimeStats[]): number | null {
  const latencies = modules.filter((module) => module.state === 'ready' && module.latencyMs > 0).map((module) => module.latencyMs);
  if (latencies.length === 0) return null;
  return latencies.reduce((total, value) => total + value, 0) / latencies.length;
}

export interface LiveStatsGridProps {
  /** "full" = 10 dashboard stats, "compact" = 6 workspace tiles. */
  variant?: 'full' | 'compact';
}

/**
 * Live statistics computed from real engine snapshots. Every value is zero or
 * a dash when nothing is running — no simulated numbers are shown.
 */
export function LiveStatsGrid({ variant = 'full' }: LiveStatsGridProps) {
  const { snapshot } = useVision();
  const { settings } = useSettings();
  const { stats, modules, fps, camera, results } = snapshot;
  const cameraRunning = camera.status === 'running';

  const modelIds = ['face', 'hand', 'object', 'pose'] as const;
  const enabledModels = modelIds.filter((id) => settings[id].enabled);
  const readyModels = enabledModels.filter((id) => modules[id].state === 'ready');
  const loadingModels = enabledModels.filter((id) => modules[id].state === 'loading');
  const errorModels = enabledModels.filter((id) => modules[id].state === 'error');

  const modelHint = !cameraRunning
    ? '0 ready · camera off'
    : [
        `${readyModels.length} ready`,
        loadingModels.length > 0 ? `${loadingModels.length} loading` : '',
        errorModels.length > 0 ? `${errorModels.length} error` : '',
      ]
        .filter(Boolean)
        .join(' · ');

  const latency = averageLatency(modelIds.map((id) => modules[id]));
  const processedFrames = modelIds.reduce((total, id) => total + modules[id].processedFrames, 0);

  const gestureHint =
    stats.gestures.length > 0
      ? stats.gestures.slice(0, 2).join(' · ')
      : cameraRunning && settings.gesture.enabled
        ? 'No gesture detected'
        : 'Gesture module idle';

  const categoryHint =
    stats.categories.length > 0
      ? stats.categories
          .slice(0, 2)
          .map((category) => `${category.name} ×${category.count}`)
          .join(' · ')
      : cameraRunning && settings.object.enabled
        ? 'No objects detected'
        : 'Object module idle';

  const primaryCards = (
    <>
      <StatCard label="Faces" value={stats.faces} hint={`${results.face.length} tracked`} icon={ScanFace} accent={settings.face.color} compact={variant === 'compact'} />
      <StatCard label="Hands" value={stats.hands} hint={`${results.hand.length} tracked`} icon={Hand} accent={settings.hand.color} compact={variant === 'compact'} />
      <StatCard label="Objects" value={stats.objects} hint={`${stats.categories.length} categories`} icon={Box} accent={settings.object.color} compact={variant === 'compact'} />
      <StatCard label="People" value={stats.people} hint={`${results.pose.length} tracked`} icon={PersonStanding} accent={settings.pose.color} compact={variant === 'compact'} />
    </>
  );

  if (variant === 'compact') {
    return (
      <div className="stats-grid stats-grid--compact">
        {primaryCards}
        <StatCard
          label="Gestures"
          value={stats.gestures.length}
          hint={gestureHint}
          icon={Sparkles}
          accent={settings.gesture.color}
          compact
        />
        <StatCard
          label="Render FPS"
          value={fps}
          hint={cameraRunning ? `${snapshot.frameSize.width}×${snapshot.frameSize.height} stream` : 'Camera off'}
          icon={Gauge}
          accent="#38bdf8"
          compact
        />
      </div>
    );
  }

  return (
    <div className="stats-grid">
      {primaryCards}
      <StatCard
        label="Gestures"
        value={stats.gestures.length}
        hint={gestureHint}
        icon={Sparkles}
        accent={settings.gesture.color}
      />
      <StatCard
        label="Categories"
        value={stats.categories.length}
        hint={categoryHint}
        icon={Layers}
        accent="#60a5fa"
      />
      <StatCard
        label="Active models"
        value={`${enabledModels.length}/4`}
        hint={modelHint}
        icon={Cpu}
        accent="#a78bfa"
      />
      <StatCard
        label="Render FPS"
        value={fps}
        hint={cameraRunning ? `${snapshot.frameSize.width}×${snapshot.frameSize.height} stream` : 'Camera off'}
        icon={Gauge}
        accent="#38bdf8"
      />
      <StatCard
        label="Avg latency"
        value={latency === null ? '—' : `${latency.toFixed(1)} ms`}
        hint="across ready models"
        icon={Timer}
        accent="#fbbf24"
      />
      <StatCard
        label="Processed frames"
        value={processedFrames.toLocaleString()}
        hint="since camera start"
        icon={Activity}
        accent="#34d399"
      />
    </div>
  );
}
