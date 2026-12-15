/** The home screen's action cards and the landscape caption pill. */

import React from 'react';
import { Clock, MessageSquare, Mic, type LucideIcon } from 'lucide-react';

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
  userSpeaking: boolean;
  wave: boolean;
}> = ({ split, state, title, text, userSpeaking, wave }) => (
  <div className={`rx-panel rx-solid rx-caption${split ? ' is-split' : ''}`} role="status" aria-live="polite">
    <span className="rx-accent rx-caption-icon">
      {userSpeaking || state === 'listening' ? (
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
          <span key={i} className={`wave-bar${userSpeaking ? ' !bg-success-400' : ''}`} style={{ '--i': i } as React.CSSProperties} />
        ))}
      </span>
    )}
  </div>
);
