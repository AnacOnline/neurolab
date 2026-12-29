import { useSettings } from '../../hooks/useSettings';

/** Compact overlay switches for the Live Vision workspace. */
export function OverlayQuickToggles() {
  const { settings, update } = useSettings();

  const options = [
    { key: 'showBoxes', label: 'Boxes', active: settings.showBoxes, onToggle: () => update({ showBoxes: !settings.showBoxes }) },
    { key: 'showLandmarks', label: 'Landmarks', active: settings.showLandmarks, onToggle: () => update({ showLandmarks: !settings.showLandmarks }) },
    { key: 'showConfidence', label: 'Confidence', active: settings.showConfidence, onToggle: () => update({ showConfidence: !settings.showConfidence }) },
    { key: 'showIds', label: 'Track IDs', active: settings.showIds, onToggle: () => update({ showIds: !settings.showIds }) },
    { key: 'mirror', label: 'Mirror', active: settings.mirror, onToggle: () => update({ mirror: !settings.mirror }) },
  ];

  return (
    <div className="overlay-toggles" role="group" aria-label="Overlay options">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.active}
          className={`overlay-toggle${option.active ? ' is-active' : ''}`}
          onClick={option.onToggle}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
