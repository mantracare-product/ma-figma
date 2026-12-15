/**
 * The portrait transcript: what the receptionist is saying, with the visitor's
 * last words in a smaller bubble above it. At most those two.
 */

import React, { useEffect, useState } from 'react';

/** How long the visitor's words stay up. */
const USER_BUBBLE_MS = 4000;

const Dots = () => (
  <span className="rx-dots" aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
);

export const KioskBubbles: React.FC<{
  split: boolean;
  /** The configured avatar's name. */
  name: string;
  status: string;
  speaking: boolean;
  thinking: boolean;
  text: string;
  userSpeaking: boolean;
  userText: string;
}> = ({ split, name, status, speaking, thinking, text, userSpeaking, userText }) => {
  const [said, setSaid] = useState('');

  useEffect(() => {
    if (userText) setSaid(userText);
  }, [userText]);

  useEffect(() => {
    if (!said || userSpeaking) return;
    const timer = setTimeout(() => setSaid(''), USER_BUBBLE_MS);
    return () => clearTimeout(timer);
  }, [said, userSpeaking]);

  return (
    <div className={`rx-bubbles ${split ? 'is-split' : 'is-home'}`} aria-live="polite">
      {(userSpeaking || said) && (
        <div key={userSpeaking ? 'typing' : said} className={`rx-bubble-user${userSpeaking ? '' : ' is-fading'}`}>
          {userSpeaking ? <Dots /> : <span className="line-clamp-2">{said}</span>}
        </div>
      )}
      <div className="rx-panel rx-solid rx-bubble">
        <span className="rx-bubble-label">
          {name}
          <span className={`rx-bubble-dot${speaking ? ' is-speaking' : ''}`} />
          {status}
        </span>
        {thinking ? <Dots /> : <span className="rx-bubble-text line-clamp-3">{text}</span>}
      </div>
    </div>
  );
};
