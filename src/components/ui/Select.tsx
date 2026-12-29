import { ChevronDown } from 'lucide-react';
import { useId } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label?: string;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function Select({
  value,
  onChange,
  options,
  label,
  ariaLabel,
  placeholder,
  disabled = false,
  className,
}: SelectProps) {
  const id = useId();
  return (
    <div className={['select-field', className ?? ''].filter(Boolean).join(' ')}>
      {label ? (
        <label htmlFor={id} className="select-field__label">
          {label}
        </label>
      ) : null}
      <div className={`select${disabled ? ' is-disabled' : ''}`}>
        <select
          id={id}
          className="select__control"
          value={value}
          aria-label={label ? undefined : ariaLabel}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {placeholder && value === '' ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="select__chevron" aria-hidden="true" />
      </div>
    </div>
  );
}
