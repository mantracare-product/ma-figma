/**
 * Background layer of a themed kiosk: a solid colour straight away, the picture
 * once it has loaded, then dim and scrim.
 */

import React, { useEffect, useMemo, useState } from 'react';
import type { KioskLook } from '../../../config/receptionAppearance';
import { readBackgroundImage } from '../../lib/appearance/backgroundImages';

export const KioskBackdrop: React.FC<{ backdrop: KioskLook['backdrop']; orgId: string }> = ({ backdrop, orgId }) => {
  const source = useMemo(
    () => (backdrop?.imageRef ? readBackgroundImage(orgId, backdrop.imageRef) : backdrop?.src ?? null),
    [backdrop?.imageRef, backdrop?.src, orgId]
  );
  const [loaded, setLoaded] = useState<{ source: string; ok: boolean } | null>(null);
  useEffect(() => setLoaded(null), [source]);
  if (!backdrop) return null;

  const state = loaded && loaded.source === source ? loaded : null;

  return (
    <div className="rx-backdrop" aria-hidden="true">
      <div style={{ background: backdrop.color }} />
      {source && state?.ok !== false && (
        <img
          key={source}
          src={source}
          alt=""
          className="rx-backdrop-image"
          style={{
            opacity: state ? 1 : 0,
            // Scaled up a little so blurring does not show a pale border.
            ...(backdrop.blur ? { filter: `blur(${backdrop.blur}px)`, transform: 'scale(1.06)' } : {}),
          }}
          // An image already in the browser cache may finish before React listens.
          ref={(img) => {
            if (img?.complete && img.naturalWidth && !state) setLoaded({ source, ok: true });
          }}
          onLoad={() => setLoaded({ source, ok: true })}
          onError={() => {
            console.warn('[kiosk] Background image could not be loaded:', backdrop.src ?? backdrop.imageRef);
            setLoaded({ source, ok: false });
          }}
        />
      )}
      {backdrop.dim > 0 && <div style={{ background: 'black', opacity: backdrop.dim }} />}
      <div style={{ background: backdrop.scrim }} />
    </div>
  );
};
