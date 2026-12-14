/**
 * singleAriaAvatar.test.tsx
 * Path: src/reception/__tests__/singleAriaAvatar.test.tsx
 *
 * The stage renders exactly ONE slot for the live avatar and no media of its own.
 */

import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { AnimatedAvatar, type AvatarState } from '../avatar/components/AnimatedAvatar';
import { SimliAvatar } from '../avatar/components/SimliAvatar';
import { DEFAULT_AVATAR_ID, findAvatar } from '../../config/avatars';

describe('Avatar stage rendering', () => {
  const states: AvatarState[] = ['idle', 'speaking', 'listening', 'thinking', 'success', 'apologetic'];

  states.forEach((state) => {
    it(`renders one avatar slot and no media when state is '${state}'`, () => {
      const html = renderToString(<AnimatedAvatar state={state} />);
      expect(html.match(/class="avatar-slot"/g)).toHaveLength(1);
      expect(html).not.toMatch(/<(video|img|canvas)[\s>]/);
    });
  });

  it('shows the selected portrait, never a blank frame, before a session starts', () => {
    const avatar = findAvatar(DEFAULT_AVATAR_ID)!;
    const html = renderToString(<SimliAvatar avatar={avatar} />);
    expect(html).toContain(`src="${avatar.thumbnail}"`);
    expect(html.match(/<video[\s>]/g)).toHaveLength(1);
    expect(html.match(/<canvas[\s>]/g)).toHaveLength(1);
  });
});
