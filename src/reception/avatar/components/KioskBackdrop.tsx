/** Background layer of a themed kiosk: colour or picture, dim, then the contrast scrim. */

import React, { useMemo } from 'react';
import type { KioskLook } from '../../../config/receptionAppearance';
import { readBackgroundImage } from '../../lib/appearance/backgroundImages';

export const KioskBackdrop: React.FC<{ backdrop: KioskLook['backdrop']; orgId: string }> = ({ backdrop, orgId }) => {
  const image = useMemo(
    () => (backdrop?.imageRef ? readBackgroundImage(orgId, backdrop.imageRef) : null),
    [backdrop?.imageRef, orgId]
  );
  if (!backdrop) return null;

  return (
    <div className="rx-backdrop" aria-hidden="true">
      <div
        className="rx-backdrop-fill"
        style={{
          // A picture that has gone missing leaves a neutral dark fill.
          background: image ? `center / cover no-repeat url("${image}")` : backdrop.css ?? 'var(--emphasis-alt6)',
          // Scaled up a little so blurring does not show a pale border.
          ...(backdrop.blur ? { filter: `blur(${backdrop.blur}px)`, transform: 'scale(1.06)' } : {}),
        }}
      />
      {backdrop.dim > 0 && <div style={{ background: 'black', opacity: backdrop.dim }} />}
      <div style={{ background: backdrop.scrim }} />
    </div>
  );
};
