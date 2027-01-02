"use client";
import { useSyncExternalStore } from 'react';
import type { Choice } from './events';

const KEY = 'codesprint-analytics-consent-v1';
const CHANGE = 'codesprint-analytics-consent-change';
export function readChoice(): Choice {
  try {
    const stored = window.localStorage.getItem(KEY);
    return stored === 'granted' || stored === 'denied' ? stored : 'unset';
  } catch { return 'unset'; }
}
export function saveChoice(choice: Exclude<Choice, 'unset'>) {
  try { window.localStorage.setItem(KEY, choice); }
  catch { return; } // Without stored consent, no collection.
  window.dispatchEvent(new Event(CHANGE));
}
function subscribe(callback: () => void) {
  window.addEventListener(CHANGE, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(CHANGE, callback);
    window.removeEventListener('storage', callback);
  };
}
const serverChoice = (): Choice => 'unset';
export const useAnalyticsChoice = () => useSyncExternalStore(subscribe, readChoice, serverChoice);
