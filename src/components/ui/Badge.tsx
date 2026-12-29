import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'violet';

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
}

export function Badge({ tone = 'neutral', children, dot = false, pulse = false, className }: BadgeProps) {
  return (
    <span className={['badge', `badge--${tone}`, className ?? ''].filter(Boolean).join(' ')}>
      {dot ? <span className={pulse ? 'badge__dot badge__dot--pulse' : 'badge__dot'} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
