import { useId } from 'react';

export interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  disabled?: boolean;
}

export function ColorField({ label, value, onChange, hint, disabled = false }: ColorFieldProps) {
  const id = useId();
  return (
    <div className={`color-field${disabled ? ' is-disabled' : ''}`}>
      <div className="color-field__text">
        <label htmlFor={id} className="color-field__label">
          {label}
        </label>
        {hint ? <p className="color-field__hint">{hint}</p> : null}
      </div>
      <div className="color-field__control">
        <span className="color-field__hex">{value.toUpperCase()}</span>
        <span className="color-field__swatch" style={{ background: value }}>
          <input
            id={id}
            type="color"
            value={value}
            disabled={disabled}
            aria-label={`${label} color`}
            onChange={(event) => onChange(event.target.value)}
          />
        </span>
      </div>
    </div>
  );
}
