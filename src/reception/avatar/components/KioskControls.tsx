/** The home screen's action cards and the caption pill shared by both views. */

import React from 'react';
import { Clock, MessageSquare, Mic, type LucideIcon } from 'lucide-react';

export const ActionCard: React.FC<{
  icon: LucideIcon;
  label: string;
  sublabel: string;
  side: 'left' | 'right';
  /** Distance from the top of the 720 high stage. */
  top: number;
  onClick: () => void;
}> = ({ icon: Icon, label, sublabel, side, top, onClick }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`rx-panel rx-card rx-card-${side}`}
    style={{ top }}
  >
    <span className="rx-accent rx-card-icon">
      <Icon className="w-6 h-6" aria-hidden="true" />
    </span>
    <span className="min-w-0 text-left">
      <span className="block text-lg font-bold leading-tight">{label}</span>
      <span className="block text-xs leading-snug">{sublabel}</span>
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
      <span className="block text-sm font-medium leading-tight line-clamp-2">{text}</span>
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
