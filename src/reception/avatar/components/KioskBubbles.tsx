/**
 * The portrait transcript: what the receptionist is saying, as a chat bubble.
 * The visitor's words are not shown, and nothing animates while she talks.
 */

import React from 'react';

export const KioskBubbles: React.FC<{
  split: boolean;
  /** The configured avatar's name. */
  name: string;
  text: string;
}> = ({ split, name, text }) => (
  <div className={`rx-bubbles ${split ? 'is-split' : 'is-home'}`} aria-live="polite">
    <div className="rx-panel rx-solid rx-bubble">
      <span className="rx-bubble-name">{name}</span>
      <span className="rx-bubble-text line-clamp-3">{text}</span>
    </div>
  </div>
);
