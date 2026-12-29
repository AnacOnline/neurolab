import { useId, type CSSProperties } from 'react';

export interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  /** Formatted value label shown on the right, e.g. "0.50" or "12 Hz". */
  displayValue?: string;
  hint?: string;
  disabled?: boolean;
}

export function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step,
  displayValue,
  hint,
  disabled = false,
}: SliderProps) {
  const id = useId();
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const style = { '--range-progress': `${Math.min(100, Math.max(0, percent))}%` } as CSSProperties;

  return (
    <div className={`slider-field${disabled ? ' is-disabled' : ''}`}>
      <div className="slider-field__head">
        <label htmlFor={id} className="slider-field__label">
          {label}
        </label>
        <output htmlFor={id} className="slider-field__value">
          {displayValue ?? value}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={style}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint ? <p className="slider-field__hint">{hint}</p> : null}
    </div>
  );
}
