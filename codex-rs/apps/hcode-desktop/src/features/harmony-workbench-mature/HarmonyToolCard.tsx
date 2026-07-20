import type { ReactNode } from 'react';

export function HarmonyToolCard({ title, eyebrow, actions, children, tone = 'default' }: { title: string; eyebrow: string; actions?: ReactNode; children: ReactNode; tone?: 'default' | 'accent' }) {
  return <section className="harmony-card" data-tone={tone}>
    <header><div><small>{eyebrow}</small><h3>{title}</h3></div>{actions}</header>
    <div className="harmony-card__body">{children}</div>
  </section>;
}

export function ResultBlock({ value, empty = '等待操作' }: { value: unknown; empty?: string }) {
  if (value == null) return <div className="harmony-empty">{empty}</div>;
  return <pre className="harmony-result">{typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</pre>;
}
