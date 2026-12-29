import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Icon shown in a tile next to the title. */
  icon?: ReactNode;
  actions?: ReactNode;
  /** Remove body padding (for tables, lists touching the card edges). */
  flush?: boolean;
  children?: ReactNode;
}

export function Card({ title, subtitle, icon, actions, flush = false, className, children, ...rest }: CardProps) {
  const hasHeader = Boolean(title || subtitle || actions || icon);
  return (
    <section className={['card', className ?? ''].filter(Boolean).join(' ')} {...rest}>
      {hasHeader ? (
        <header className="card__header">
          {icon ? <div className="card__icon">{icon}</div> : null}
          <div className="card__heading">
            {title ? <h2 className="card__title">{title}</h2> : null}
            {subtitle ? <p className="card__subtitle">{subtitle}</p> : null}
          </div>
          {actions ? <div className="card__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className={flush ? 'card__body card__body--flush' : 'card__body'}>{children}</div>
    </section>
  );
}

interface AccentCardProps extends CardProps {
  /** Any CSS color; exposed to CSS as --accent. */
  accent?: string;
}

/** Card with a colored accent (used for detection modules). */
export function AccentCard({ accent, className, style, ...rest }: AccentCardProps) {
  const mergedStyle = { ...style, ...(accent ? { '--accent': accent } : {}) } as CSSProperties;
  return <Card className={['accent-card', className ?? ''].filter(Boolean).join(' ')} style={mergedStyle} {...rest} />;
}
