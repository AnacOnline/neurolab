import { Camera, CameraOff, Menu, Moon, Sun } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { Badge, Button, type BadgeTone } from '../ui';
import { findNavItem } from './navigation';

export interface TopbarProps {
  onOpenSidebar: () => void;
}

function cameraBadge(status: 'idle' | 'starting' | 'running' | 'error'): { tone: BadgeTone; label: string } {
  switch (status) {
    case 'running':
      return { tone: 'success', label: 'Camera live' };
    case 'starting':
      return { tone: 'warning', label: 'Starting camera' };
    case 'error':
      return { tone: 'danger', label: 'Camera error' };
    default:
      return { tone: 'neutral', label: 'Camera off' };
  }
}

export function Topbar({ onOpenSidebar }: TopbarProps) {
  const { pathname } = useLocation();
  const { engine, snapshot } = useVision();
  const { settings, update } = useSettings();
  const navItem = findNavItem(pathname);
  const title = navItem?.label ?? 'NeuroLab';
  const badge = cameraBadge(snapshot.camera.status);
  const running = snapshot.camera.status === 'running';
  const starting = snapshot.camera.status === 'starting';

  const toggleTheme = () => update({ theme: settings.theme === 'dark' ? 'light' : 'dark' });

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button type="button" className="icon-btn topbar__menu" aria-label="Open navigation" onClick={onOpenSidebar}>
          <Menu size={20} aria-hidden="true" />
        </button>
        <div className="topbar__title-wrap">
          <span className="topbar__title">{title}</span>
          {navItem?.description ? <span className="topbar__description">{navItem.description}</span> : null}
        </div>
      </div>

      <div className="topbar__actions">
        <Badge tone={badge.tone} dot pulse={running || starting} className="topbar__status">
          {badge.label}
        </Badge>
        <Button
          variant={running ? 'secondary' : 'primary'}
          size="sm"
          icon={running ? CameraOff : Camera}
          loading={starting}
          className="topbar__camera-btn"
          onClick={() => {
            if (running) engine.stopCamera();
            else void engine.startCamera();
          }}
        >
          {running ? 'Stop camera' : starting ? 'Starting' : 'Start camera'}
        </Button>
        <button
          type="button"
          className="icon-btn topbar__theme"
          aria-label={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={toggleTheme}
        >
          {settings.theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
