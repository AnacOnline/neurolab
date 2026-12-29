import { useId } from 'react';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

/** Standalone switch. Pass aria-label via `label` when used without visible text. */
export function Switch({ checked, onChange, label, disabled = false, size = 'md' }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`switch switch--${size}${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__thumb" aria-hidden="true" />
    </button>
  );
}

export interface ToggleFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

/** Labelled setting row with a switch on the right. */
export function ToggleField({ checked, onChange, label, description, disabled = false }: ToggleFieldProps) {
  const id = useId();
  return (
    <div className={`toggle-field${disabled ? ' is-disabled' : ''}`}>
      <div className="toggle-field__text">
        <span id={id} className="toggle-field__label">
          {label}
        </span>
        {description ? <span className="toggle-field__description">{description}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        className={`switch${checked ? ' is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" aria-hidden="true" />
      </button>
    </div>
  );
}
