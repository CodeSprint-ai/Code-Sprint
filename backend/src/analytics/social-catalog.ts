type Metric = { key: string; label: string; unit: 'count' | 'signed-count' | 'decimal' | 'percent'; window: 'period' | 'observed' };
const count = (key: string, label: string, window: 'period' | 'observed' = 'period'): Metric => ({key, label, unit: 'count', window});
const signed = (key: string, label: string): Metric => ({key,label,unit:'signed-count',window:'period'});
const decimal = (key: string, label: string, unit: 'decimal' | 'percent'): Metric => ({key,label,unit,window:'period'});
export const SOCIAL_CATALOG = {
  linkedin: {
    label: 'LinkedIn', url: 'https://www.linkedin.com/company/145668430/admin/analytics/visitors/',
    requirement: 'LinkedIn Community Management app approval and authorized organization reporting permission.',
    metrics: [count('views','Page views'), count('uniqueVisitors','Unique visitors'), count('buttonClicks','Custom button clicks'), count('followers','Followers','observed'), count('impressions','Content impressions'), count('engagements','Content engagements')],
  },
  github: {
    label: 'GitHub', url: 'https://github.com/CodeSprint-ai/Code-Sprint/graphs/traffic',
    requirement: 'Fine-grained token scoped to CodeSprint-ai/Code-Sprint, Administration: read-only.',
    metrics: [count('views','Repository views'), count('uniqueVisitors','Unique visitors'), count('clones','Clones'), count('uniqueCloners','Unique cloners')],
  },
  facebook: {
    label: 'Facebook', url: 'https://business.facebook.com/latest/insights/overview?asset_id=1601730413014963',
    requirement: 'Authorized Meta Page token with read_insights and pages_read_engagement, subject to app access.',
    metrics: [count('views','Views'), count('viewers','Viewers'), count('visits','Visits'), signed('netFollowers','Net followers'), count('followers','Followers','observed'), count('interactions','Content interactions'), count('linkClicks','Link clicks')],
  },
  instagram: {
    label: 'Instagram', url: 'https://www.instagram.com/accounts/insights/?timeframe=30',
    requirement: 'Authorized Meta app for the linked Instagram professional account and insights access.',
    metrics: [count('views','Views'), count('viewers','Viewers'), count('profileVisits','Profile visits'), count('followers','Followers','observed'), count('interactions','Content interactions'), count('reach','Reach'), count('linkClicks','Link clicks')],
  },
  youtube: {
    label: 'YouTube', url: 'https://studio.youtube.com/',
    requirement: 'Google OAuth for the correct channel with YouTube Analytics read-only access.',
    metrics: [count('views','Views'), count('uniqueViewers','Unique viewers'), decimal('watchTimeHours','Watch time (hours)','decimal'), count('subscribers','Subscribers','observed'), signed('netSubscribers','Net subscribers'), count('impressions','Impressions'), decimal('ctr','Impressions CTR (%)','percent')],
  },
  gsc: {
    label: 'Google Search Console', url: 'https://search.google.com/search-console?resource_id=sc-domain%3Acode-sprint.com',
    requirement: 'Google OAuth Search Console read-only access to the verified property.',
    metrics: [count('clicks','Search clicks'), count('impressions','Search impressions'), decimal('ctr','Average CTR (%)','percent'), decimal('position','Average position','decimal'), count('indexedPages','Indexed pages','observed'), count('notIndexedPages','Not indexed pages','observed')],
  },
} as const;
export type SocialProvider = keyof typeof SOCIAL_CATALOG;
export const PROVIDERS = Object.keys(SOCIAL_CATALOG) as SocialProvider[];
export const DEMOGRAPHIC_CATEGORIES = {
  country: ['Pakistan','India','United States','United Kingdom','UAE','Saudi Arabia','Canada','Bangladesh','Other','Unknown'],
  age: ['13-17','18-24','25-34','35-44','45-54','55-64','65+','Unknown'],
  gender: ['Female','Male','Other','Unknown'],
  jobFunction: ['Engineering','Information Technology','Research','Education','Sales','Marketing','Business Development','Operations','Finance','Program and Project Management','Other','Unknown'],
  industry: ['Software Development','IT Services and IT Consulting','Higher Education','Education','Financial Services','Manufacturing','Other','Unknown'],
  seniority: ['Entry','Senior','Manager','Director','Executive','Owner','Other','Unknown'],
} as const;
export type DemographicRow = { group: keyof typeof DEMOGRAPHIC_CATEGORIES; category: string; percent: number };
export type SnapshotInput = {
  observedOn: string;
  periodKind: 'exact' | 'last_14_days' | 'last_30_days' | 'unknown';
  periodStart: string | null;
  periodEnd: string | null;
  metrics: Record<string, number>;
  demographicsStatus: 'unknown' | 'withheld' | 'available';
  demographics: DemographicRow[];
};
export type SocialSnapshot = SnapshotInput & { method: 'manual' | 'api'; updatedAt: Date };
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
const exactly = (value: Record<string,unknown>, keys: string[]) =>
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
export function isProvider(value: unknown): value is SocialProvider {
  return typeof value === 'string' && Object.hasOwn(SOCIAL_CATALOG,value);
}
function isoDate(value: unknown): value is string {
  return typeof value === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value+'T00:00:00Z')) &&
    new Date(value+'T00:00:00Z').toISOString().slice(0,10) === value;
}
function validNumber(value: unknown, unit: Metric['unit']) {
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value)>1e12) return false;
  if (unit !== 'signed-count' && value<0) return false;
  if (unit === 'count' || unit === 'signed-count') return Number.isSafeInteger(value);
  return (unit !== 'percent' || value<=100) && Math.abs(value * 100 - Math.round(value*100)) < 0.001;
}
export function parseSnapshot(provider: SocialProvider, value: unknown, today = new Date().toISOString().slice(0,10)): SnapshotInput | null {
  if (!object(value) || !exactly(value,['observedOn','periodKind','periodStart','periodEnd','metrics','demographicsStatus','demographics'])) return null;
  const {observedOn, periodKind, periodStart, periodEnd, metrics, demographicsStatus, demographics}=value;
  if (!isoDate(observedOn) || observedOn>today) return null;
  if (periodKind !== 'exact' && periodKind !== 'last_14_days' && periodKind !== 'last_30_days' && periodKind !== 'unknown') return null;
  if (periodKind === 'exact') {
    if (!isoDate(periodStart) || !isoDate(periodEnd) || periodStart>periodEnd || periodEnd>observedOn ||
      Date.parse(periodEnd)-Date.parse(periodStart)>369*86400000) return null;
  } else if(periodStart!==null || periodEnd!==null) return null;
  if (!object(metrics)) return null;
  const definitions: readonly Metric[] = SOCIAL_CATALOG[provider].metrics;
  const entries=Object.entries(metrics);
  if (entries.length===0 || entries.length>definitions.length || !entries.every(([key,v])=>{
    const definition=definitions.find(m=>m.key===key);
    return definition && validNumber(v,definition.unit);
  })) return null;
  if (demographicsStatus!=='unknown' && demographicsStatus!=='withheld' && demographicsStatus!=='available') return null;
  if (!Array.isArray(demographics) || demographics.length>24 ||
    (demographicsStatus==='available' ? demographics.length===0 : demographics.length!==0)) return null;
  const seen = new Set<string>();
  for (const row of demographics) {
    if (!object(row) || !exactly(row,['group','category','percent']) || typeof row.group!=='string' ||
      !Object.hasOwn(DEMOGRAPHIC_CATEGORIES,row.group)) return null;
    const groups = DEMOGRAPHIC_CATEGORIES[row.group as keyof typeof DEMOGRAPHIC_CATEGORIES] as readonly string[];
    if (typeof row.category!=='string' || !groups.includes(row.category) || !validNumber(row.percent,'percent')) return null;
    const key=row.group+':'+row.category;
    if (seen.has(key)) return null;
    seen.add(key);
  }
  return { observedOn,periodKind,periodStart: periodStart as string|null,periodEnd: periodEnd as string|null,
    metrics: Object.fromEntries(entries) as Record<string,number>,demographicsStatus,demographics: demographics as DemographicRow[] };
}
