import { Database, Eye, Moon, Palette, RotateCcw, ShieldCheck, Sun } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  ColorField,
  SegmentedControl,
  Slider,
  Switch,
  ToggleField,
} from '../../components/ui';
import { MODULE_ICONS } from '../../components/vision/moduleVisuals';
import { useSettings } from '../../hooks/useSettings';
import { MODULE_META } from '../../vision/moduleMeta';
import { SETTINGS_STORAGE_KEY } from '../../vision/settings';
import type { ModuleId, ThemeMode } from '../../vision/types';

interface ModuleSettingsCardProps {
  id: ModuleId;
  color: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  children: ReactNode;
}

function ModuleSettingsCard({ id, color, enabled, onToggle, children }: ModuleSettingsCardProps) {
  const meta = MODULE_META[id];
  const Icon = MODULE_ICONS[id];
  return (
    <article
      className={`settings-module${enabled ? '' : ' is-off'}`}
      style={{ '--accent': color } as CSSProperties}
    >
      <header className="settings-module__header">
        <span className="settings-module__icon" aria-hidden="true">
          <Icon size={19} />
        </span>
        <div className="settings-module__heading">
          <h3 className="settings-module__title">{meta.name}</h3>
          <p className="settings-module__model">{meta.modelName}</p>
        </div>
        <Switch checked={enabled} onChange={onToggle} label={`${enabled ? 'Disable' : 'Enable'} ${meta.name}`} />
      </header>
      <div className="settings-module__body">{children}</div>
    </article>
  );
}

const THEME_OPTIONS = [
  { value: 'dark' as ThemeMode, label: 'Dark', icon: Moon },
  { value: 'light' as ThemeMode, label: 'Light', icon: Sun },
];

export function SettingsView() {
  const { settings, update, updateModule, updateObject, updateGesture, reset } = useSettings();

  return (
    <div className="page settings-page">
      <PageHeader
        eyebrow={
          <Badge tone="accent" dot>
            Saved automatically in this browser
          </Badge>
        }
        title="Settings"
        description="Tune appearance, overlay elements, confidence thresholds and detection frequency. Every change applies live while the camera keeps running."
        actions={
          <Button variant="secondary" icon={RotateCcw} onClick={reset}>
            Reset defaults
          </Button>
        }
      />

      <section className="settings-section" aria-labelledby="appearance-heading">
        <div className="section__head">
          <div>
            <h2 id="appearance-heading" className="section__title">
              Appearance & overlays
            </h2>
            <p className="section__subtitle">Control the workspace theme, camera mirroring and what gets drawn on the stage.</p>
          </div>
        </div>

        <div className="settings-two-col">
          <Card
            title="Appearance"
            subtitle="Theme preference is stored locally and restored on reload."
            icon={<Palette size={18} aria-hidden="true" />}
          >
            <div className="stack-md">
              <div className="setting-row">
                <div className="toggle-field__text">
                  <span className="toggle-field__label">Theme</span>
                  <span className="toggle-field__description">Dark is tuned for camera work; light works well in bright rooms.</span>
                </div>
                <SegmentedControl
                  ariaLabel="Color theme"
                  options={THEME_OPTIONS}
                  value={settings.theme}
                  onChange={(theme) => update({ theme })}
                />
              </div>
              <div className="card-divider" />
              <ToggleField
                label="Mirror camera preview"
                description="Mirrors the preview and overlay like a selfie view. Inference always runs on the raw, unmirrored frame."
                checked={settings.mirror}
                onChange={(mirror) => update({ mirror })}
              />
            </div>
          </Card>

          <Card
            title="Overlay elements"
            subtitle="Boxes, landmarks and labels are drawn on a canvas above the preview."
            icon={<Eye size={18} aria-hidden="true" />}
          >
            <div className="stack-sm">
              <ToggleField
                label="Bounding boxes"
                description="Rounded boxes with labels for faces, hands and objects, plus pose bounds."
                checked={settings.showBoxes}
                onChange={(showBoxes) => update({ showBoxes })}
              />
              <div className="card-divider" />
              <ToggleField
                label="Landmarks & skeletons"
                description="5 face key points, 21 hand points, 33 pose joints and their connections."
                checked={settings.showLandmarks}
                onChange={(showLandmarks) => update({ showLandmarks })}
              />
              <div className="card-divider" />
              <ToggleField
                label="Confidence scores"
                description="Append the model score (or visibility estimate for pose) to each label."
                checked={settings.showConfidence}
                onChange={(showConfidence) => update({ showConfidence })}
              />
              <div className="card-divider" />
              <ToggleField
                label="Track IDs"
                description="Show the stable tracker ID assigned to each face, hand, object or person."
                checked={settings.showIds}
                onChange={(showIds) => update({ showIds })}
              />
            </div>
          </Card>
        </div>
      </section>

      <section className="settings-section" aria-labelledby="modules-heading">
        <div className="section__head">
          <div>
            <h2 id="modules-heading" className="section__title">
              Detection modules
            </h2>
            <p className="section__subtitle">
              Changing a threshold or frequency resets only that pipeline's tracker on its next scheduled frame — the camera is never restarted.
            </p>
          </div>
          <Badge tone="neutral">1–30 Hz per pipeline</Badge>
        </div>

        <div className="settings-modules-grid">
          <ModuleSettingsCard
            id="face"
            color={settings.face.color}
            enabled={settings.face.enabled}
            onToggle={(enabled) => updateModule('face', { enabled })}
          >
            <ColorField
              label="Overlay color"
              value={settings.face.color}
              onChange={(color) => updateModule('face', { color })}
            />
            <Slider
              label="Confidence threshold"
              value={settings.face.threshold}
              onChange={(threshold) => updateModule('face', { threshold })}
              min={0.1}
              max={0.95}
              step={0.05}
              displayValue={settings.face.threshold.toFixed(2)}
              hint="Minimum score for both the face detector and the landmark model."
            />
            <Slider
              label="Detection frequency"
              value={settings.face.frequencyHz}
              onChange={(frequencyHz) => updateModule('face', { frequencyHz })}
              min={1}
              max={30}
              step={1}
              displayValue={`${settings.face.frequencyHz} Hz`}
              hint="Target inferences per second for the face pipeline."
            />
          </ModuleSettingsCard>

          <ModuleSettingsCard
            id="hand"
            color={settings.hand.color}
            enabled={settings.hand.enabled}
            onToggle={(enabled) => updateModule('hand', { enabled })}
          >
            <ColorField
              label="Overlay color"
              value={settings.hand.color}
              onChange={(color) => updateModule('hand', { color })}
            />
            <Slider
              label="Confidence threshold"
              value={settings.hand.threshold}
              onChange={(threshold) => updateModule('hand', { threshold })}
              min={0.1}
              max={0.95}
              step={0.05}
              displayValue={settings.hand.threshold.toFixed(2)}
              hint="Used for hand detection, presence and tracking confidence."
            />
            <Slider
              label="Detection frequency"
              value={settings.hand.frequencyHz}
              onChange={(frequencyHz) => updateModule('hand', { frequencyHz })}
              min={1}
              max={30}
              step={1}
              displayValue={`${settings.hand.frequencyHz} Hz`}
              hint="Also sets the rate of gesture recognition, which reuses these landmarks."
            />
          </ModuleSettingsCard>

          <ModuleSettingsCard
            id="gesture"
            color={settings.gesture.color}
            enabled={settings.gesture.enabled}
            onToggle={(enabled) => updateGesture({ enabled })}
          >
            <ColorField
              label="Gesture label color"
              value={settings.gesture.color}
              onChange={(color) => updateGesture({ color })}
            />
            <p className="settings-note">
              Gesture recognition is rule-based and adds no model of its own: it reuses the hand landmarks and runs at the
              hand detection frequency. Enabling gestures keeps the hand pipeline loaded even if hand drawing is hidden.
            </p>
            <div className="settings-note settings-note--soft">
              <strong>7 gestures:</strong> open palm, closed fist, thumbs up, thumbs down, peace, pointing and OK. Labels
              are majority-smoothed over five samples per tracked hand.
            </div>
          </ModuleSettingsCard>

          <ModuleSettingsCard
            id="object"
            color={settings.object.color}
            enabled={settings.object.enabled}
            onToggle={(enabled) => updateObject({ enabled })}
          >
            <ColorField
              label="Overlay color"
              value={settings.object.color}
              onChange={(color) => updateObject({ color })}
            />
            <Slider
              label="Confidence threshold"
              value={settings.object.threshold}
              onChange={(threshold) => updateObject({ threshold })}
              min={0.1}
              max={0.95}
              step={0.05}
              displayValue={settings.object.threshold.toFixed(2)}
              hint="Minimum class score for a NanoDet detection to be kept."
            />
            <Slider
              label="NMS IoU threshold"
              value={settings.object.nmsIou}
              onChange={(nmsIou) => updateObject({ nmsIou })}
              min={0.1}
              max={0.9}
              step={0.05}
              displayValue={settings.object.nmsIou.toFixed(2)}
              hint="Class-wise non-maximum suppression overlap threshold."
            />
            <Slider
              label="Detection frequency"
              value={settings.object.frequencyHz}
              onChange={(frequencyHz) => updateObject({ frequencyHz })}
              min={1}
              max={30}
              step={1}
              displayValue={`${settings.object.frequencyHz} Hz`}
              hint="Maximum rate for the NanoDet pipeline in the Python worker."
            />
          </ModuleSettingsCard>

          <ModuleSettingsCard
            id="pose"
            color={settings.pose.color}
            enabled={settings.pose.enabled}
            onToggle={(enabled) => updateModule('pose', { enabled })}
          >
            <ColorField
              label="Overlay color"
              value={settings.pose.color}
              onChange={(color) => updateModule('pose', { color })}
            />
            <Slider
              label="Confidence threshold"
              value={settings.pose.threshold}
              onChange={(threshold) => updateModule('pose', { threshold })}
              min={0.1}
              max={0.95}
              step={0.05}
              displayValue={settings.pose.threshold.toFixed(2)}
              hint="Minimum pose detection, presence and tracking confidence."
            />
            <Slider
              label="Detection frequency"
              value={settings.pose.frequencyHz}
              onChange={(frequencyHz) => updateModule('pose', { frequencyHz })}
              min={1}
              max={30}
              step={1}
              displayValue={`${settings.pose.frequencyHz} Hz`}
              hint="Target inferences per second for the pose pipeline."
            />
          </ModuleSettingsCard>
        </div>
      </section>

      <section className="settings-section" aria-labelledby="storage-heading">
        <div className="section__head">
          <div>
            <h2 id="storage-heading" className="section__title">
              Data & privacy
            </h2>
            <p className="section__subtitle">Preferences are tiny, local and never transmitted anywhere.</p>
          </div>
        </div>
        <Card
          title="Local storage & reset"
          subtitle="Restoring defaults overwrites the saved settings below with the built-in values."
          icon={<ShieldCheck size={18} aria-hidden="true" />}
          actions={
            <Button variant="secondary" icon={RotateCcw} onClick={reset}>
              Reset to defaults
            </Button>
          }
        >
          <dl className="detail-list detail-list--columns">
            <div>
              <dt>Storage key</dt>
              <dd>{SETTINGS_STORAGE_KEY}</dd>
            </div>
            <div>
              <dt>Storage location</dt>
              <dd>This browser only · localStorage</dd>
            </div>
            <div>
              <dt>Camera frames</dt>
              <dd>Never stored, never uploaded</dd>
            </div>
            <div>
              <dt>Recording</dt>
              <dd>Off by default — no recording feature</dd>
            </div>
            <div>
              <dt>Profiles</dt>
              <dd>Not implemented; optional local IndexedDB profiles later</dd>
            </div>
            <div>
              <dt>Model assets</dt>
              <dd>Same-origin files from public/models & public/vendor</dd>
            </div>
          </dl>
          <div className="settings-footnote">
            <Database size={14} aria-hidden="true" />
            <span>Settings are sanitized and clamped every time they load, so a corrupted value cannot break the app.</span>
          </div>
        </Card>
      </section>
    </div>
  );
}
