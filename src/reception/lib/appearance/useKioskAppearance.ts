/**
 * The appearance this kiosk should show: the terminal's from the reception
 * settings, or the last good one if the settings cannot be read. In the settings
 * preview (an iframe) the unsaved draft arrives by postMessage instead.
 */

import { useEffect, useMemo, useState } from 'react';
import { normalizeAppearance, resolveAppearance, type KioskAppearance } from '../../../config/receptionAppearance';
import type { ReceptionConfig } from '../../types/reception';

export const PREVIEW_MESSAGE = 'kiosk-appearance-preview';
export const PREVIEW_READY_MESSAGE = 'kiosk-appearance-ready';
export type PreviewView = 'home' | 'split';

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
  storage: Pick<Storage, 'getItem' | 'setItem'>
): KioskAppearance {
  const key = cacheKey(orgId, terminalId);
  if (config) {
    const resolved = resolveAppearance(config, terminalId);
    try {
      storage.setItem(key, JSON.stringify(resolved));
    } catch {
      // Storage full or blocked: the kiosk still draws, it just has no cache.
    }
    return resolved;
  }
  try {
    return normalizeAppearance(JSON.parse(storage.getItem(key) ?? 'null'));
  } catch {
    return normalizeAppearance(null);
  }
}

export function useKioskAppearance(config: Partial<ReceptionConfig> | null): {
  appearance: KioskAppearance;
  orgId: string;
  /** Set only in the settings preview. */
  previewView: PreviewView | null;
} {
  const { orgId, terminalId } = useMemo(() => {
    const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
    return { orgId: query.get('org') ?? 'org_mantracare_default', terminalId: query.get('terminal') };
  }, []);
  const stored = useMemo(
    () =>
      typeof window === 'undefined'
        ? normalizeAppearance(null)
        : loadAppearance(config, orgId, terminalId, window.localStorage),
    [config, orgId, terminalId]
  );
  const [draft, setDraft] = useState<KioskAppearance | undefined>(undefined);
  const [previewView, setPreviewView] = useState<PreviewView | null>(null);

  useEffect(() => {
    if (!isPreviewFrame()) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== PREVIEW_MESSAGE) return;
      setDraft(normalizeAppearance(event.data.appearance));
      setPreviewView(event.data.view === 'split' ? 'split' : 'home');
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: PREVIEW_READY_MESSAGE }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return { appearance: draft ?? stored, orgId, previewView };
}
