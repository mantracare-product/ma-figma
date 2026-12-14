/**
 * AnimatedAvatar.tsx
 * Path: src/reception/avatar/components/AnimatedAvatar.tsx
 *
 * Stage around the receptionist avatar: ambient glow, the slot the live avatar
 * is mounted into, and the state chip. The avatar itself is SimliAvatar, which
 * the kiosk view keeps mounted once and moves between layouts.
 */

import React from 'react';
import { Volume2, Mic, Sparkles, CheckCircle2, ShieldAlert } from 'lucide-react';
import '../../styles/avatarStage.css';

export type AvatarState = 'idle' | 'speaking' | 'listening' | 'thinking' | 'success' | 'apologetic';

export interface AnimatedAvatarProps {
  state: AvatarState;
  avatarName?: string;
  thinkingMessage?: string;
  className?: string;
  /** Receives the element the live avatar is moved into. */
  slotRef?: React.Ref<HTMLDivElement>;
}

export const GLOW: Record<AvatarState, string> = {
  speaking: 'rgba(20,86,240,.35)',
  listening: 'rgba(59,130,246,.30)',
  thinking: 'rgba(96,165,250,.28)',
  success: 'rgba(16,185,129,.35)',
  apologetic: 'rgba(100,116,139,.22)',
  idle: 'rgba(37,99,235,.15)',
};

export const AnimatedAvatar: React.FC<AnimatedAvatarProps> = ({
  state = 'idle',
  avatarName = 'Aria',
  thinkingMessage = 'Looking up clinic schedule...',
  className = '',
  slotRef,
}) => {
  return (
    <div className={`avatar-stage ${className}`}>
      {/* 1. Presence glow */}
      <div className="avatar-glow" style={{ background: GLOW[state] || GLOW.idle }} />

      {/* 2. Live avatar */}
      <div ref={slotRef} className="avatar-slot" />

      {/* 3. Compact Glass Chip Overlay */}
      <div className="avatar-chip">
        <div className="rx-panel rx-pill rx-solid flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-navy/80 backdrop-blur-xl border border-line-on-emphasis/20 shadow-lg text-fg-on-emphasis pointer-events-none whitespace-nowrap">
          {state === 'speaking' && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-primary-fg-400">
              <Volume2 className="h-3.5 w-3.5 text-primary-fg-400 animate-pulse" strokeWidth={2.2} />
              <span>Speaking</span>
            </span>
          )}
          {state === 'listening' && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-primary-fg-400">
              <Mic className="h-3.5 w-3.5 text-primary-fg-400 animate-bounce" strokeWidth={2.2} />
              <span>Listening</span>
            </span>
          )}
          {state === 'thinking' && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-primary-fg-300">
              <Sparkles className="h-3.5 w-3.5 text-primary-fg-300 animate-spin" strokeWidth={2.2} />
              <span>{thinkingMessage || 'Thinking'}</span>
            </span>
          )}
          {state === 'success' && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-success-fg-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-success-fg-400" strokeWidth={2.2} />
              <span>Verified</span>
            </span>
          )}
          {state === 'apologetic' && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-fg-faint">
              <ShieldAlert className="h-3.5 w-3.5 text-fg-faint" strokeWidth={2.2} />
              <span>Assistance</span>
            </span>
          )}
          {state === 'idle' && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-fg-faint">
              <span className="w-2 h-2 rounded-full bg-success-500-alt animate-pulse" />
              <span>Ready</span>
            </span>
          )}

          <span className="w-1 h-1 rounded-full bg-fg-on-emphasis/30" />

          <div className="flex items-center gap-1">
            <span className="text-xs font-bold text-fg-on-emphasis font-display">{avatarName}</span>
            <span className="text-xs text-fg-faint font-medium">• Virtual AI Receptionist</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnimatedAvatar;
