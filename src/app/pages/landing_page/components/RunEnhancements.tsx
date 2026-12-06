'use client';

import { useEffect } from 'react';
import { ENHANCE_TYPE } from './home/InlineScript';

/** Runs each <InlineScript> once, after React has hydrated the page. */
export default function RunEnhancements() {
  useEffect(() => {
    document.querySelectorAll<HTMLScriptElement>(`script[type="${ENHANCE_TYPE}"]:not([data-ran])`).forEach((s) => {
      s.setAttribute('data-ran', '');
      try {
        new Function(s.textContent || '')();
      } catch (err) {
        console.error('Enhancement script failed', err);
      }
    });
  }, []);
  return null;
}
