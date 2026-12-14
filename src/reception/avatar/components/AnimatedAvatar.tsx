/**
 * AnimatedAvatar.tsx
 * Path: src/reception/avatar/components/AnimatedAvatar.tsx
 *
 * The slot the live avatar is moved into. The avatar itself is SimliAvatar,
 * which the kiosk view keeps mounted once and moves between layouts.
 */

import React from 'react';
import '../../styles/avatarStage.css';

export type AvatarState = 'idle' | 'speaking' | 'listening' | 'thinking' | 'success' | 'apologetic';

export const AnimatedAvatar: React.FC<{ state: AvatarState; slotRef?: React.Ref<HTMLDivElement> }> = ({
  state,
  slotRef,
}) => (
  <div className="avatar-stage" data-state={state}>
    <div ref={slotRef} className="avatar-slot" />
  </div>
);

export default AnimatedAvatar;
