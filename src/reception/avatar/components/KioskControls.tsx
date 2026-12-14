/** The home screen's action cards, the caption pill and the portrait button row. */

import React from 'react';
import { Clock, Globe, HelpCircle, MessageSquare, Mic, RotateCcw, Volume2, VolumeX, type LucideIcon } from 'lucide-react';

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

/** Language, sound, restart and help. Shown only on portrait screens. */
export const KioskUtilityRow: React.FC<{
  split: boolean;
  muted: boolean;
  onLanguage: () => void;
  onMute: () => void;
  onRestart: () => void;
  onHelp: () => void;
}> = ({ split, muted, onLanguage, onMute, onRestart, onHelp }) => (
  <div className={`rx-utility${split ? ' is-split' : ''}`} role="group" aria-label="Kiosk controls">
    {(
      [
        ['Toggle language', Globe, onLanguage],
        [muted ? 'Unmute audio' : 'Mute audio', muted ? VolumeX : Volume2, onMute],
        ['Start over', RotateCcw, onRestart],
        ['Call staff', HelpCircle, onHelp],
      ] as const
    ).map(([label, Icon, onClick]) => (
      <button
        key={label}
        type="button"
        aria-label={label}
        title={label}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className="rx-panel rx-solid rx-pill flex items-center justify-center"
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
      </button>
    ))}
  </div>
);
