/**
 * The appearance this kiosk should show: the terminal's from the reception
 * settings, or the last good one if the settings cannot be read. In the settings
 * preview (an iframe) the unsaved draft arrives by postMessage instead.
 */

import { useEffect, useMemo, useState } from 'react';
import { resolveAppearance, validateAppearance, type KioskAppearance } from '../../../config/receptionAppearance';
import type { ReceptionConfig } from '../../types/reception';

export const PREVIEW_MESSAGE = 'kiosk-appearance-preview';
export const PREVIEW_READY_MESSAGE = 'kiosk-appearance-ready';

export function isPreviewFrame(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('preview') === '1' && window.parent !== window;
}

const cacheKey = (orgId: string, terminalId: string | null) => `kiosk_appearance:${orgId}:${terminalId ?? 'default'}`;

/** `config` is null when the settings are missing or unreadable. */
export function loadAppearance(
  config: Partial<ReceptionConfig> | null,
  orgId: string,
  terminalId: string | null,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
): KioskAppearance | null {
  const key = cacheKey(orgId, terminalId);
  try {
    if (config) {
      const resolved = resolveAppearance(config, terminalId);
      if (resolved) storage.setItem(key, JSON.stringify(resolved));
      else storage.removeItem(key);
      return resolved;
    }
    const cached = validateAppearance(JSON.parse(storage.getItem(key) ?? 'null'));
    return cached.ok ? cached.value : null;
  } catch {
    return config ? resolveAppearance(config, terminalId) : null;
  }
}

export function useKioskAppearance(config: Partial<ReceptionConfig> | null): {
  appearance: KioskAppearance | null;
  orgId: string;
} {
  const { orgId, terminalId } = useMemo(() => {
    const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
    return { orgId: query.get('org') ?? 'org_mantracare_default', terminalId: query.get('terminal') };
  }, []);
  const stored = useMemo(
    () => (typeof window === 'undefined' ? null : loadAppearance(config, orgId, terminalId, window.localStorage)),
    [config, orgId, terminalId]
  );
  const [draft, setDraft] = useState<KioskAppearance | null | undefined>(undefined);

  useEffect(() => {
    if (!isPreviewFrame()) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== PREVIEW_MESSAGE) return;
      const result = validateAppearance(event.data.appearance);
      setDraft(result.ok ? result.value : null);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: PREVIEW_READY_MESSAGE }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return { appearance: draft === undefined ? stored : draft, orgId };
}
