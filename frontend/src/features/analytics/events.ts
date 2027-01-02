// Keep these fixed labels in sync with the backend's analytics-events.ts.
// Exact path mapping only: query strings, unknown paths and dynamic IDs are never sent.
const PAGES: Record<string, string> = {
  '/': 'home', '/about': 'about', '/pricing': 'pricing', '/platform': 'platform',
  '/platform/problem-bank': 'problem-bank', '/platform/coding-workspace': 'coding-workspace',
  '/platform/ai-tutor': 'ai-tutor', '/platform/learning-roadmap': 'learning-roadmap',
  '/sprints': 'sprints', '/calendar': 'calendar', '/badges': 'badges',
  '/guides/dsa-practice-for-beginners': 'guides', '/contact': 'contact',
  '/auth/signup': 'signup', '/auth/login': 'login', '/dashboard': 'dashboard',
  '/problems': 'problems', '/roadmap': 'roadmap', '/sprint': 'sprint',
  '/contest': 'contest', '/submission': 'submissions', '/usage': 'usage',
};
export const CLICK_LABELS = [
  'hero-signup', 'hero-workspace', 'nav-signup', 'nav-login', 'nav-pricing',
  'nav-practice', 'nav-dashboard', 'footer-signup', 'home-pricing',
  'pricing-free', 'pricing-waitlist', 'pricing-monthly', 'pricing-annual',
  'nav-problems', 'nav-roadmap', 'nav-sprint', 'nav-contest', 'nav-submissions',
  'nav-usage', 'home-aitutor', 'home-resource-roadmap', 'home-resource-sprints',
  'home-resource-calendar',
] as const;
export type Choice = 'granted' | 'denied' | 'unset';
export type Source = 'direct' | 'linkedin' | 'github' | 'google' | 'facebook' | 'instagram' | 'youtube' | 'other';
export type Device = 'small-screen' | 'large-screen';
const SOURCE_NAMES = ['linkedin','github','google','facebook','instagram','youtube'] as const;
const knownSource = (source: string) => SOURCE_NAMES.find(name => name === source.toLowerCase());

export function pageLabel(path: string) {
  return Object.hasOwn(PAGES, path) ? PAGES[path] : null;
}
export function parseSource(search: string, referrer: string, ownHost: string): Source {
  // Extract a known category only. Do not propagate arbitrary UTM values or full referrers.
  const tag = new URLSearchParams(search).get('utm_source');
  const knownTag = tag ? knownSource(tag) : undefined;
  if (knownTag) return knownTag;
  if (!referrer) return 'direct';
  try {
    const url = new URL(referrer);
    const host = url.hostname.toLowerCase();
    if (host === ownHost) return 'direct';
    for (const name of SOURCE_NAMES) {
      const domain = name + '.com';
      if (host === domain || host.endsWith('.' + domain)) return name;
    }
    if (host === 'lnkd.in' || host.endsWith('.lnkd.in')) return 'linkedin';
    if (host === 'youtu.be') return 'youtube';
    return 'other';
  } catch { return 'other'; }
}

export function composeEvent(choice: Choice, isAdmin: boolean, path: string,
  event: 'page' | 'click', target: string, source: Source, device: Device) {
  const page = pageLabel(path);
  if (choice !== 'granted' || isAdmin || !page) return null;
  if (event === 'page' ? target !== page : !(CLICK_LABELS as readonly string[]).includes(target)) return null;
  return { consent: 'analytics-v1', event, target, source, device };
}

export async function sendEvent(endpoint: string, body: ReturnType<typeof composeEvent>, send: typeof fetch = fetch) {
  if (!body) return;
  try {
    await send(endpoint, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
      body: JSON.stringify(body), signal: AbortSignal.timeout(3000),
    });
  } catch { /* optional analytics cannot interrupt the application */ }
}
