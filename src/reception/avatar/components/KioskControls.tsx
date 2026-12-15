/** The home screen's action cards and the landscape caption pill. */

import React from 'react';
import { Clock, MessageSquare, Mic, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export const ActionCard: React.FC<{
  icon: LucideIcon;
  label: string;
  sublabel: string;
  side: 'left' | 'right';
  row: 1 | 2;
  onClick: () => void;
}> = ({ icon: Icon, label, sublabel, side, row, onClick }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`rx-panel rx-card rx-card-${side} rx-card-row-${row}`}
  >
    <span className="rx-accent rx-card-icon">
      <Icon className="w-6 h-6" aria-hidden="true" />
    </span>
    <span className="min-w-0 text-left">
      <span className="rx-card-label block font-bold">{label}</span>
      <span className="rx-card-sub block">{sublabel}</span>
    </span>
  </button>
);

export const KioskCaption: React.FC<{
  split: boolean;
  state: 'listening' | 'speaking' | 'thinking';
  title: string;
  text: string;
  wave: boolean;
}> = ({ split, state, title, text, wave }) => (
  <div className={`rx-panel rx-solid rx-caption${split ? ' is-split' : ''}`} role="status" aria-live="polite">
    <span className="rx-accent rx-caption-icon">
      {state === 'listening' ? (
        <Mic className="w-4 h-4" aria-hidden="true" />
      ) : state === 'thinking' ? (
        <Clock className="w-4 h-4 animate-spin" aria-hidden="true" />
      ) : (
        <MessageSquare className="w-4 h-4" aria-hidden="true" />
      )}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-[10px] font-bold uppercase tracking-wider">{title}</span>
      <span className="text-sm font-medium leading-tight line-clamp-2">{text}</span>
    </span>
    {wave && (
      <span className="flex shrink-0 items-center gap-1 h-4" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <span key={i} className="wave-bar" style={{ '--i': i } as React.CSSProperties} />
        ))}
      </span>
    )}
  </div>
);

/**
 * A selectable service, department, room or provider: icon top-left, name and a
 * meta line under it, a small hint at the bottom. Laid out three to a row.
 */
export const ChoiceCard: React.FC<{
  icon: ReactNode;
  title: string;
  meta?: ReactNode;
  foot: ReactNode;
  selected?: boolean;
  onClick: () => void;
}> = ({ icon, title, meta, foot, selected, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className={`rx-choice group cursor-pointer rounded-2xl border-2 text-left transition-all duration-200 active:scale-[0.99] ${
      selected
        ? 'border-brand bg-primary-50/70 shadow-md ring-2 ring-primary-500/20'
        : 'border-line/90 bg-surface hover:border-primary-400 hover:bg-surface-subtle/60 shadow-xs'
    }`}
  >
    <span className="rx-choice-icon flex items-center justify-center rounded-xl border border-primary-200/80 bg-primary-50 text-primary-fg-600">
      {icon}
    </span>
    <span className="rx-choice-name font-display text-fg">{title}</span>
    {meta && <span className="rx-choice-meta text-fg-muted">{meta}</span>}
    <span className="rx-choice-foot text-fg-subtle group-hover:text-brand-fg">{foot}</span>
  </button>
);
