"use client";
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRole } from '@/features/shared/hooks/useRole';
import { useMounted } from '@/features/shared/hooks/useMounted';
import { readChoice, saveChoice, useAnalyticsChoice } from './consent';
import { composeEvent, pageLabel, parseSource, sendEvent, type Source } from './events';

const endpoint = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '') + '/analytics/event';
export function AnalyticsConsent() {
  const path = usePathname();
  const mounted = useMounted();
  const { isAdmin } = useRole();
  const choice = useAnalyticsChoice();
  const lastPage = useRef<string | null>(null);
  const source = useRef<Source | null>(null);

  useEffect(() => {
    const label = pageLabel(path);
    if (!mounted || isAdmin || choice !== 'granted' || !label) {
      lastPage.current = null;
      if (choice !== 'granted' || isAdmin) source.current = null;
      return;
    }
    // Attributed page event categories only; never a visitor/session identifier.
    source.current ??= parseSource(window.location.search, document.referrer, window.location.hostname);
    const device = () => window.matchMedia('(max-width: 767px)').matches ? 'small-screen' as const : 'large-screen' as const;
    if (lastPage.current !== path) {
      lastPage.current = path;
      void sendEvent(endpoint, composeEvent(readChoice(), isAdmin, path, 'page',
        label, source.current, device()));
    }
    const click = (event: MouseEvent) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const target = event.target.closest('[data-analytics-click]')?.getAttribute('data-analytics-click');
      if (target && source.current) {
        void sendEvent(endpoint, composeEvent(readChoice(), isAdmin, window.location.pathname,
          'click', target, source.current, device()));
      }
    };
    document.addEventListener('click', click, { capture: true });
    return () => document.removeEventListener('click', click, { capture: true });
  }, [path, mounted, isAdmin, choice]);

  if (!mounted || isAdmin || choice !== 'unset' || !pageLabel(path)) return null;
  return (
    <aside aria-label="Optional analytics" className="fixed bottom-4 left-4 right-4 z-50 max-w-lg rounded-xl border border-border bg-background p-4 text-foreground shadow-xl sm:right-auto">
      <h2 className="text-sm font-semibold">Help improve CodeSprint?</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Optional anonymous page and selected button counts help us understand what is useful.
        No advertising or session recording. You can change your choice in{' '}
        <Link href="/cookies" className="underline">Cookie Settings</Link>.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => saveChoice('denied')} className="rounded-lg border border-border px-3 py-2 text-xs font-medium">Keep analytics off</button>
        <button type="button" onClick={() => saveChoice('granted')} className="rounded-lg border border-border px-3 py-2 text-xs font-medium">Allow analytics</button>
      </div>
    </aside>
  );
}
