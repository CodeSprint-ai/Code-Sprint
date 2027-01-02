// These are labels, not URLs. Never accept a free-form path or property.
export const PAGE_LABELS = [
  'home', 'about', 'pricing', 'platform', 'problem-bank', 'coding-workspace',
  'ai-tutor', 'learning-roadmap', 'sprints', 'calendar', 'badges', 'guides',
  'contact', 'signup', 'login', 'dashboard', 'problems', 'roadmap', 'sprint',
  'contest', 'submissions', 'usage',
] as const;
export const CLICK_LABELS = [
  'hero-signup', 'hero-workspace', 'nav-signup', 'nav-login', 'nav-pricing',
  'nav-practice', 'nav-dashboard', 'footer-signup', 'home-pricing',
  'pricing-free', 'pricing-waitlist', 'pricing-monthly', 'pricing-annual',
  'nav-problems', 'nav-roadmap', 'nav-sprint', 'nav-contest', 'nav-submissions',
  'nav-usage', 'home-aitutor', 'home-resource-roadmap', 'home-resource-sprints',
  'home-resource-calendar',
] as const;
export const SOURCES = [
  'direct', 'linkedin', 'github', 'google', 'facebook', 'instagram', 'youtube', 'other',
] as const;
export const DEVICES = ['small-screen', 'large-screen'] as const;

export type AnalyticsEvent = {
  consent: 'analytics-v1';
  event: 'page' | 'click';
  target: string;
  source: (typeof SOURCES)[number];
  device: (typeof DEVICES)[number];
};
export function isAnalyticsEvent(body: unknown): body is AnalyticsEvent {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const event = body as Record<string, unknown>;
  const keys = Object.keys(event);
  return keys.length === 5 && keys.every((key) =>
    ['consent', 'event', 'target', 'source', 'device'].includes(key),
  ) &&
    event.consent === 'analytics-v1' &&
    typeof event.target === 'string' &&
    ((event.event === 'page' && (PAGE_LABELS as readonly string[]).includes(event.target)) ||
      (event.event === 'click' && (CLICK_LABELS as readonly string[]).includes(event.target))) &&
    typeof event.source === 'string' &&
    (SOURCES as readonly string[]).includes(event.source) &&
    typeof event.device === 'string' &&
    (DEVICES as readonly string[]).includes(event.device);
}
