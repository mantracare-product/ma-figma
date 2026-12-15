/**
 * The portrait transcript, as chat bubbles: the visitor's last words on the
 * right, above what the receptionist is saying on the left. At most those two.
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
  speaking: boolean;
  thinking: boolean;
  text: string;
  userSpeaking: boolean;
  userText: string;
}> = ({ split, name, speaking, thinking, text, userSpeaking, userText }) => {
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
      <div className="rx-bubble">
        <span className="rx-bubble-name">{name}</span>
        {!thinking && <span className="rx-bubble-text line-clamp-3">{text}</span>}
        {/* Listening, speaking or thinking: she always has the floor or an ear. */}
        <span className={`rx-bubble-state${speaking ? ' is-speaking' : ''}`}>
          <Dots />
        </span>
      </div>
    </div>
  );
};
