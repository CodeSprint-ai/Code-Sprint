"use client";
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/features/shared/api/api';
import { useRole } from '@/features/shared/hooks/useRole';
import { useMounted } from '@/features/shared/hooks/useMounted';

type Count = { label: string; count: number };
type Metrics = {
  learners: number; verifiedLearners: number; newLearners: number;
  verifiedNewLearners: number; activeLearners: number; learnersSubmitting: number;
  newLearnersSubmitting: number; submissions: number; acceptedSubmissions: number;
  sprintsCreated: number; sprintsCompleted: number; aiHintRequests: number;
  aiAnalyses: number; waitlistEntries: number; contactRequests: number;
};
type Summary = {
  start: string; endExclusive: string; metrics: Metrics;
  daily: { date: string; signups: number; submissions: number }[];
  countries: Count[];
  web: null | {
    pages: Count[]; clicks: Count[]; sources: Count[]; devices: Count[];
    daily: { date: string; pageViews: number; clicks: number }[];
  };
};
const panel = 'rounded-xl border border-border bg-background p-4';
const format = (n: number) => n.toLocaleString();
const total = (data: Count[]) => data.reduce((n,d) => n + d.count, 0);
function Counts({ title, data, empty = 'No counts yet.' }: { title: string; data: Count[]; empty?: string }) {
  const max = Math.max(1, ...data.map(row => row.count));
  return (
    <section className={panel}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {!data.length ? <p className="text-xs text-muted-foreground">{empty}</p> : (
        <ul className="space-y-3">
          {data.map(row => <li key={row.label} className="text-xs">
            <div className="flex justify-between gap-3"><span>{row.label}</span><strong>{format(row.count)}</strong></div>
            <div aria-hidden className="mt-1 h-2 rounded bg-muted">
              <div className="h-2 rounded bg-emerald-500" style={{ width: `${row.count / max * 100}%` }} />
            </div>
          </li>)}
        </ul>)}
    </section>
  );
}
export default function ProductAnalyticsPage() {
  const { isAdmin } = useRole();
  const mounted = useMounted();
  const query = useQuery({
    queryKey: ['admin-product-analytics'],
    queryFn: async () => (await api.get<Summary>('/analytics/summary')).data,
    enabled: mounted && isAdmin, staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  if (!mounted) return <p className="p-6">Loading…</p>;
  if (!isAdmin) return <p className="p-6">Product analytics is available to administrators only.</p>;
  const data = query.data;
  const m = data?.metrics;
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Product analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">First-party, aggregate insights. Current UTC day and previous 29 days.</p>
          {data && <p className="mt-1 text-xs text-muted-foreground">{data.start} through {data.daily[data.daily.length - 1]?.date} UTC</p>}
        </div>
        <button type="button" className="rounded border border-border px-3 py-2 text-sm" onClick={() => void query.refetch()} disabled={query.isFetching}>Refresh</button>
      </header>
      {query.isPending && <p>Loading metrics…</p>}
      {query.isError && <p role="alert" className="text-sm text-red-500">Could not load analytics. Try refreshing.</p>}
      {m && data && <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['Current learners', m.learners], ['Currently verified', m.verifiedLearners],
            ['New retained learners', m.newLearners], ['Active learners', m.activeLearners],
            ['Submissions', m.submissions], ['Accepted submissions', m.acceptedSubmissions],
            ['Learners submitting', m.learnersSubmitting], ['Pro waitlist entries', m.waitlistEntries],
            ['Sprints created', m.sprintsCreated], ['Sprints completed', m.sprintsCompleted],
            ['Completed AI hint requests', m.aiHintRequests], ['Completed AI analyses', m.aiAnalyses],
          ].map(([title, value]) => <section key={title} className={panel}>
            <p className="text-xs text-muted-foreground">{title}</p><p className="mt-2 text-2xl font-semibold">{format(value as number)}</p>
          </section>)}
        </div>
        <section className={panel}>
          <h2 className="font-semibold">New learner activation</h2>
          <p className="mt-1 text-xs text-muted-foreground">Current retained accounts created during this period. These are separate milestone counts, not an attributed click funnel. Active means a submission, sprint creation, or completed AI request within the window.</p>
          <div className="mt-3"><Counts title="New account milestones" data={[
            {label: 'Created', count: m.newLearners}, {label: 'Currently verified', count: m.verifiedNewLearners},
            {label: 'Submitted code', count: m.newLearnersSubmitting},
          ]}/></div>
        </section>
        <section className={panel}>
          <h2 className="font-semibold">Daily learner activity</h2>
          <div className="mt-3 max-h-80 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead><tr><th className="p-2">UTC date</th><th className="p-2">New accounts</th><th className="p-2">Submissions</th></tr></thead>
              <tbody>{data.daily.slice().reverse().map(row => <tr className="border-t border-border" key={row.date}><td className="p-2">{row.date}</td><td className="p-2">{format(row.signups)}</td><td className="p-2">{format(row.submissions)}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
        <Counts title="Self-reported learner countries (current accounts)" data={data.countries} empty="No categories with at least 5 learners. Small groups are hidden."/>
        <section className={panel}>
          <h2 className="font-semibold">Optional website engagement</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Counters start after release and consent. Counts are anonymous events, not unique visitors,
            session histories or attributed conversions. Source and screen-size counts are page events.
            Counts can be incomplete due to declined consent, ad blockers, rate caps, or Redis expiry/eviction.
          </p>
          {!data.web ? <p className="mt-3 text-sm">Optional web counters currently unavailable; account metrics above remain available.</p> : <>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className={panel}><p className="text-xs">Consented page events</p><p className="text-2xl font-semibold">{format(total(data.web.pages))}</p></div>
              <div className={panel}><p className="text-xs">Consented button events</p><p className="text-2xl font-semibold">{format(total(data.web.clicks))}</p></div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <Counts title="Page labels" data={data.web.pages}/><Counts title="Button labels" data={data.web.clicks}/>
              <Counts title="Source categories" data={data.web.sources}/><Counts title="Screen-size categories" data={data.web.devices}/>
            </div>
            <div className="mt-4 max-h-72 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead><tr><th className="p-2">UTC date</th><th className="p-2">Page events</th><th className="p-2">Button events</th></tr></thead>
                <tbody>{data.web.daily.slice().reverse().map(row => <tr className="border-t border-border" key={row.date}><td className="p-2">{row.date}</td><td className="p-2">{format(row.pageViews)}</td><td className="p-2">{format(row.clicks)}</td></tr>)}</tbody>
              </table>
            </div>
          </>}
        </section>
        <p className="text-xs text-muted-foreground">Current learner metrics exclude administrators, suspended or deleted accounts. AI counts reflect completed allowance ledger requests, not all possible AI interactions. Records may be deleted under normal retention rules.</p>
      </>}
      <section className={panel}>
        <h2 className="font-semibold">Other CodeSprint channels</h2>
        <p className="my-2 text-xs text-muted-foreground">Native dashboards are separate and require the appropriate platform account. No account-level data is imported into CodeSprint.</p>
        <ul className="grid gap-2 text-sm">
          <li><a className="underline" href="https://www.linkedin.com/company/145668430/admin/analytics/visitors/" target="_blank" rel="noreferrer">LinkedIn page visitors and demographics</a></li>
          <li><a className="underline" href="https://www.linkedin.com/company/145668430/admin/analytics/updates/" target="_blank" rel="noreferrer">LinkedIn content insights</a></li>
          <li><a className="underline" href="https://github.com/CodeSprint-ai/Code-Sprint/graphs/traffic" target="_blank" rel="noreferrer">GitHub repository traffic</a></li>
          <li><a className="underline" href="https://business.facebook.com/latest/insights/overview?asset_id=1601730413014963" target="_blank" rel="noreferrer">Facebook / Meta insights</a></li>
          <li><a className="underline" href="https://www.instagram.com/accounts/insights/?timeframe=30" target="_blank" rel="noreferrer">Instagram professional account insights</a></li>
          <li><a className="underline" href="https://search.google.com/search-console?resource_id=sc-domain%3Acode-sprint.com" target="_blank" rel="noreferrer">Google Search Console</a></li>
          <li><Link className="underline" href="/admin/inbox">Support and waitlist inbox</Link></li>
        </ul>
      </section>
    </div>
  );
}
