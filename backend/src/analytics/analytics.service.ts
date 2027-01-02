import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { AnalyticsEvent, CLICK_LABELS, DEVICES, PAGE_LABELS, SOURCES } from './analytics-events';

// At most one bounded hash per UTC day, with a 90d TTL. No identifier keys.
const DAY_LIMIT = 30000;
const MINUTE_LIMIT = 300;
const RETENTION = 90 * 86400;
const PREFIX = 'codesprint:analytics:v1:';
const RECORD = `
local minute = tonumber(redis.call('GET', KEYS[2]) or '0')
local today = tonumber(redis.call('HGET', KEYS[1], 'total') or '0')
if minute >= tonumber(ARGV[1]) or today >= tonumber(ARGV[2]) then return 0 end
local n = redis.call('INCR', KEYS[2])
if n == 1 then redis.call('EXPIRE', KEYS[2], 120) end
redis.call('HINCRBY', KEYS[1], 'total', 1)
redis.call('HINCRBY', KEYS[1], ARGV[3], 1)
if ARGV[4] ~= '' then
  redis.call('HINCRBY', KEYS[1], ARGV[4], 1)
  redis.call('HINCRBY', KEYS[1], ARGV[5], 1)
end
if today == 0 then redis.call('EXPIRE', KEYS[1], tonumber(ARGV[6])) end
return 1
`;

export function analyticsRange(now: Date = new Date()) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const start = new Date(end.getTime() - 30 * 86400000);
  const dates = Array.from({ length: 30 }, (_, index) =>
    new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10),
  );
  return { start: dates[0], end: end.toISOString().slice(0, 10), dates };
}

// Count records from currently retained learner accounts. No output includes user IDs,
// code, personal records, raw country strings, or security/session metadata.
export const METRICS_SQL = `
WITH members AS (
  SELECT uuid, created_at, is_verified, country
  FROM users WHERE role = 'USER' AND status IN ('active', 'unverified')
), recent_members AS (
  SELECT * FROM members WHERE created_at >= $1::date AND created_at < $2::date
), recent_submissions AS (
  SELECT s.user_id, s.status, s.created_at
  FROM submissions s JOIN members m ON m.uuid = s.user_id
  WHERE s.created_at >= $1::date AND s.created_at < $2::date
), recent_sprints AS (
  SELECT s.user_id, s.created_at FROM sprint_sessions s JOIN members m ON m.uuid = s.user_id
  WHERE s.created_at >= $1::date AND s.created_at < $2::date
), recent_ai AS (
  SELECT a.user_uuid, a.kind FROM ai_usage_ledger a JOIN members m ON m.uuid = a.user_uuid
  WHERE a.status = 'completed' AND a.created_at >= ($1::date::timestamp AT TIME ZONE 'UTC')
    AND a.created_at < ($2::date::timestamp AT TIME ZONE 'UTC')
), active_members AS (
  SELECT user_id FROM recent_submissions
  UNION SELECT user_id FROM recent_sprints
  UNION SELECT user_uuid FROM recent_ai
), countries AS (
  SELECT CASE
    WHEN lower(trim(country)) IN ('pk','pakistan') THEN 'Pakistan'
    WHEN lower(trim(country)) IN ('in','india') THEN 'India'
    WHEN lower(trim(country)) IN ('us','usa','united states','united states of america') THEN 'United States'
    WHEN lower(trim(country)) IN ('gb','uk','united kingdom') THEN 'United Kingdom'
    WHEN lower(trim(country)) IN ('ae','uae','united arab emirates') THEN 'UAE'
    WHEN lower(trim(country)) IN ('sa','saudi arabia') THEN 'Saudi Arabia'
    WHEN lower(trim(country)) IN ('ca','canada') THEN 'Canada'
    WHEN lower(trim(country)) IN ('bd','bangladesh') THEN 'Bangladesh'
    ELSE 'Other / unspecified' END AS label, count(*)::int AS count
  FROM members GROUP BY 1 HAVING count(*) >= 5
), dates AS (SELECT generate_series($1::date, $2::date - 1, interval '1 day')::date AS day),
daily_signups AS (SELECT created_at::date AS day, count(*)::int AS n FROM recent_members GROUP BY 1),
daily_submissions AS (SELECT created_at::date AS day, count(*)::int AS n FROM recent_submissions GROUP BY 1)
SELECT jsonb_build_object(
  'learners', (SELECT count(*)::int FROM members),
  'verifiedLearners', (SELECT count(*)::int FROM members WHERE is_verified),
  'newLearners', (SELECT count(*)::int FROM recent_members),
  'verifiedNewLearners', (SELECT count(*)::int FROM recent_members WHERE is_verified),
  'activeLearners', (SELECT count(*)::int FROM active_members),
  'learnersSubmitting', (SELECT count(DISTINCT user_id)::int FROM recent_submissions),
  'newLearnersSubmitting', (SELECT count(DISTINCT s.user_id)::int FROM recent_submissions s JOIN recent_members m ON s.user_id = m.uuid),
  'submissions', (SELECT count(*)::int FROM recent_submissions),
  'acceptedSubmissions', (SELECT count(*)::int FROM recent_submissions WHERE status = 'ACCEPTED'),
  'sprintsCreated', (SELECT count(*)::int FROM recent_sprints),
  'sprintsCompleted', (SELECT count(*)::int FROM sprint_sessions s JOIN members m ON m.uuid = s.user_id
    WHERE s.status = 'COMPLETED' AND s.completed_at >= $1::date AND s.completed_at < $2::date),
  'aiHintRequests', (SELECT count(*)::int FROM recent_ai WHERE kind = 'hint'),
  'aiAnalyses', (SELECT count(*)::int FROM recent_ai WHERE kind = 'analysis'),
  'waitlistEntries', (SELECT count(*)::int FROM engagement_requests WHERE kind = 'waitlist' AND created_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND created_at < ($2::date::timestamp AT TIME ZONE 'UTC')),
  'contactRequests', (SELECT count(*)::int FROM engagement_requests WHERE kind = 'contact' AND created_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND created_at < ($2::date::timestamp AT TIME ZONE 'UTC'))
) AS metrics,
COALESCE((SELECT jsonb_agg(jsonb_build_object('date', to_char(d.day,'YYYY-MM-DD'), 'signups', COALESCE(u.n,0), 'submissions', COALESCE(s.n,0)) ORDER BY d.day)
          FROM dates d LEFT JOIN daily_signups u USING(day) LEFT JOIN daily_submissions s USING(day)), '[]'::jsonb) AS daily,
COALESCE((SELECT jsonb_agg(jsonb_build_object('label', label, 'count', count) ORDER BY count DESC, label) FROM countries), '[]'::jsonb) AS countries
`;

const sumFields = (days: Record<string, string>[], prefix: string, labels: readonly string[]) =>
  labels.map(label => ({ label, count: days.reduce((sum, day) => {
    const count = Number(day[prefix + label] || '0');
    return sum + (Number.isSafeInteger(count) && count >= 0 ? Math.min(count, DAY_LIMIT) : 0);
  }, 0) })).filter(row => row.count > 0).sort((a,b) => b.count - a.count || a.label.localeCompare(b.label));

export function summarizeCounters(dates: string[], rows: Record<string, string>[]) {
  const pages = sumFields(rows, 'page:', PAGE_LABELS);
  const clicks = sumFields(rows, 'click:', CLICK_LABELS);
  return {
    pages, clicks,
    sources: sumFields(rows, 'source:', SOURCES),
    devices: sumFields(rows, 'device:', DEVICES),
    daily: dates.map((date, i) => ({
      date,
      pageViews: sumFields([rows[i]], 'page:', PAGE_LABELS).reduce((n,r) => n+r.count, 0),
      clicks: sumFields([rows[i]], 'click:', CLICK_LABELS).reduce((n,r) => n+r.count, 0),
    })),
  };
}

@Injectable()
export class AnalyticsService {
  // Additional bounded per-instance protection before reaching shared Redis.
  private minute = -1;
  private minuteCount = 0;

  constructor(private readonly db: DataSource, @Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async record(event: AnalyticsEvent): Promise<boolean> {
    if (this.redis.status !== 'ready') return false;
    const now = new Date();
    const minute = Math.floor(now.getTime() / 60000);
    if (minute !== this.minute) { this.minute = minute; this.minuteCount = 0; }
    if (++this.minuteCount > MINUTE_LIMIT) return false;
    try {
      const day = now.toISOString().slice(0, 10);
      const isPage = event.event === 'page';
      const recorded = await this.redis.eval(RECORD, 2, PREFIX + day,
        PREFIX + 'minute:' + minute, MINUTE_LIMIT, DAY_LIMIT,
        event.event + ':' + event.target,
        isPage ? 'source:' + event.source : '', isPage ? 'device:' + event.device : '', RETENTION);
      return Number(recorded) === 1;
    } catch {
      return false; // Optional analytics must never break account or product workflows.
    }
  }

  async summary() {
    const { start, end, dates } = analyticsRange();
    const [result] = await this.db.query(METRICS_SQL, [start, end]);
    let web: ReturnType<typeof summarizeCounters> | null = null;
    if (this.redis.status === 'ready') {
      try {
        const pipeline = this.redis.pipeline();
        for (const date of dates) pipeline.hgetall(PREFIX + date);
        const values = await pipeline.exec();
        if (values?.length === dates.length && values.every(([err]) => !err)) {
          web = summarizeCounters(dates, values.map(([, data]) => data as Record<string, string>));
        }
      } catch { /* retain authoritative database metrics and report web unavailable */ }
    }
    return { start, endExclusive: end, ...result, web };
  }
}
