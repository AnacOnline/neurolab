import type { CSSProperties, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  /** CSS color used for the icon and accent bar. */
  accent?: string;
  compact?: boolean;
}

export function StatCard({ label, value, hint, icon: Icon, accent, compact = false }: StatCardProps) {
  const style = accent ? ({ '--stat-accent': accent } as CSSProperties) : undefined;
  return (
    <div className={`stat-card${compact ? ' stat-card--compact' : ''}`} style={style}>
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        <span className="stat-card__icon">
          <Icon size={16} aria-hidden="true" />
        </span>
      </div>
      <div className="stat-card__value">{value}</div>
      {hint ? <div className="stat-card__hint">{hint}</div> : null}
    </div>
  );
}
