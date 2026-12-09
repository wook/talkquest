import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { npcById } from '../content/npcs';

export function Button({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return <button type="button" className={`btn btn-${variant} ${className}`} {...rest} />;
}

export function Card({ children, className = '', title, as: As = 'section' }: { children: ReactNode; className?: string; title?: ReactNode; as?: 'section' | 'div' | 'article' }) {
  return (
    <As className={`card ${className}`}>
      {title ? <h2 className="card-title">{title}</h2> : null}
      {children}
    </As>
  );
}

/** simple 2D NPC face: color + initial, no external images */
export function NpcAvatar({ id, size = 56, mood = 'smile' }: { id: string; size?: number; mood?: 'smile' | 'think' }) {
  const n = npcById(id);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${n.nameKo}(${n.id})`} className="npc-avatar">
      <circle cx="32" cy="32" r="30" fill={n.color} />
      <circle cx="32" cy="30" r="18" fill="#fde7cf" />
      <circle cx="25" cy="28" r="2.4" fill="#3b2f2a" />
      <circle cx="39" cy="28" r="2.4" fill="#3b2f2a" />
      {mood === 'smile' ? (
        <path d="M24 35 Q32 42 40 35" stroke="#3b2f2a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M26 37 L38 36" stroke="#3b2f2a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      )}
      <text x="32" y="60" textAnchor="middle" fontSize="9" fill="#fff" fontWeight="700">
        {n.id}
      </text>
    </svg>
  );
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'info' | 'muted' }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
