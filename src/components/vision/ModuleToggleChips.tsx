import type { CSSProperties } from 'react';
import { useSettings } from '../../hooks/useSettings';
import type { ModuleId } from '../../vision/types';
import { MODULE_ICONS } from './moduleVisuals';

interface ChipDescriptor {
  id: ModuleId;
  label: string;
  enabled: boolean;
  color: string;
  toggle: () => void;
}

/** Quick on/off chips for every detection module; changes apply live without restarting the camera. */
export function ModuleToggleChips({ className }: { className?: string }) {
  const { settings, updateModule, updateObject, updateGesture } = useSettings();

  const chips: ChipDescriptor[] = [
    {
      id: 'face',
      label: 'Face',
      enabled: settings.face.enabled,
      color: settings.face.color,
      toggle: () => updateModule('face', { enabled: !settings.face.enabled }),
    },
    {
      id: 'hand',
      label: 'Hand',
      enabled: settings.hand.enabled,
      color: settings.hand.color,
      toggle: () => updateModule('hand', { enabled: !settings.hand.enabled }),
    },
    {
      id: 'gesture',
      label: 'Gesture',
      enabled: settings.gesture.enabled,
      color: settings.gesture.color,
      toggle: () => updateGesture({ enabled: !settings.gesture.enabled }),
    },
    {
      id: 'object',
      label: 'Object',
      enabled: settings.object.enabled,
      color: settings.object.color,
      toggle: () => updateObject({ enabled: !settings.object.enabled }),
    },
    {
      id: 'pose',
      label: 'Pose',
      enabled: settings.pose.enabled,
      color: settings.pose.color,
      toggle: () => updateModule('pose', { enabled: !settings.pose.enabled }),
    },
  ];

  return (
    <div className={`module-chips${className ? ` ${className}` : ''}`} role="group" aria-label="Detection modules">
      {chips.map((chip) => {
        const Icon = MODULE_ICONS[chip.id];
        const style = { '--chip-color': chip.color } as CSSProperties;
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={chip.enabled}
            title={`${chip.enabled ? 'Disable' : 'Enable'} ${chip.label.toLowerCase()} detection (applies live)`}
            className={`module-chip${chip.enabled ? ' is-active' : ''}`}
            style={style}
            onClick={chip.toggle}
          >
            <span className="module-chip__dot" aria-hidden="true" />
            <Icon size={14} aria-hidden="true" />
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
