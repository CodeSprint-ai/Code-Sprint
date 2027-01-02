"use client";
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/features/shared/api/api';

type Unit='count'|'signed-count'|'decimal'|'percent';
type Metric={key:string;label:string;unit:Unit;window:'observed'|'period'};
type Period='exact'|'last_14_days'|'last_30_days'|'unknown';
type DemographicStatus='unknown'|'withheld'|'available';
type Demographic={group:string;category:string;percent:number};
type Snapshot={
  observedOn:string;periodKind:Period;periodStart:string|null;periodEnd:string|null;
  metrics:Record<string,number>;demographicsStatus:DemographicStatus;demographics:Demographic[];
  method:'manual'|'api';updatedAt:string;
};
type Channel={
  provider:string;label:string;url:string;requirement:string;metrics:Metric[];
  connection:'configured'|'not-connected';canSync:boolean;snapshot:Snapshot|null;
};
type Overview={channels:Channel[];demographicsCategories:Record<string,string[]>};
const panel='rounded-xl border border-border bg-background p-4';
const action='rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50';
const input='w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground';
const today=()=>new Date().toISOString().slice(0,10);
const groupNames:Record<string,string>={country:'Country',age:'Age group',gender:'Gender',jobFunction:'Job function',industry:'Industry',seniority:'Seniority'};
function range(s:Snapshot) {
  if(s.periodKind==='exact')return `${s.periodStart} to ${s.periodEnd}`;
  if(s.periodKind==='last_14_days')return 'Trailing 14 days (provider report)';
  if(s.periodKind==='last_30_days')return 'Trailing 30 days (provider report)';
  return 'Reporting period not available';
}
const formatMetric=(value:number,unit:Unit) => value.toLocaleString(undefined,{maximumFractionDigits:2})+(unit==='percent'?'%':'');
function ChannelCard({channel,onEdit,onSync,syncing}:{channel:Channel;onEdit:()=>void;onSync:()=>void;syncing:boolean}){
  const s=channel.snapshot;
  return <article className={panel}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-base font-semibold">{channel.label}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{channel.connection==='configured'?'API credential configured':'Automatic sync not connected'}</p>
      </div>
      <span className="rounded-full border border-border px-2 py-1 text-xs">{!s?'No snapshot':s.method==='manual'?'Manual snapshot':'API-synced snapshot'}</span>
    </div>
    {s?<div className="mt-2 text-xs leading-relaxed text-muted-foreground">
      <p>Observed: {s.observedOn} · {range(s)}</p>
      <p>Saved: {new Date(s.updatedAt).toLocaleString()}</p>
    </div>:<p className="mt-2 text-xs text-muted-foreground">No verified values saved yet. Missing values are not zero.</p>}
    <dl className="mt-3 grid grid-cols-2 gap-2">
      {channel.metrics.map(metric=>{
        const value=s?.metrics[metric.key];
        return <div className="rounded-lg border border-border p-2" key={metric.key}>
          <dt className="text-xs text-muted-foreground">{metric.label}</dt>
          <dd className="text-xl font-semibold">{typeof value==='number'?formatMetric(value,metric.unit):'—'}</dd>
          {metric.window==='observed'&&<span className="text-[10px] text-muted-foreground">At observation</span>}
        </div>;
      })}
    </dl>
    {channel.provider==='github'&&<p className="mt-2 text-xs text-muted-foreground">Clone totals may include CI or automated activity, not actual learners.</p>}
    <div className="mt-3 text-xs">
      <p className="font-medium">Audience demographics</p>
      {!s||s.demographicsStatus==='unknown'?<p className="mt-1 text-muted-foreground">Not available in the saved source snapshot.</p>:s.demographicsStatus==='withheld'?<p className="mt-1 text-muted-foreground">Source withheld demographics; no estimates shown.</p>:
        <dl className="mt-2 space-y-2">{s.demographics.map(row=><div key={row.group+row.category}>
          <div className="flex justify-between gap-2"><dt>{groupNames[row.group]||row.group} · {row.category}</dt><dd>{row.percent}%</dd></div>
          <div aria-hidden className="mt-1 h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-emerald-500" style={{width:`${row.percent}%`}}/></div>
        </div>)}</dl>}
    </div>
    <p className="mt-3 text-xs text-muted-foreground">{channel.requirement}</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button className={action} onClick={onEdit} type="button">{s?'Replace snapshot':'Enter snapshot'}</button>
      {channel.canSync&&<button className={action} onClick={onSync} disabled={syncing} type="button">{syncing?'Refreshing…':'Refresh GitHub'}</button>}
      <a href={channel.url} target="_blank" rel="noreferrer" className="text-xs underline">Open source</a>
    </div>
  </article>;
}
type FormRow={group:string;category:string;percent:string};
function SnapshotForm({channel,categories,onCancel,onSaved}:{channel:Channel;categories:Overview['demographicsCategories'];onCancel:()=>void;onSaved:()=>void}){
  const previous=channel.snapshot;
  const [observedOn,setObservedOn]=useState(previous?.observedOn||today());
  const [periodKind,setPeriodKind]=useState<Period>(previous?.periodKind||'unknown');
  const [periodStart,setPeriodStart]=useState(previous?.periodStart||'');
  const [periodEnd,setPeriodEnd]=useState(previous?.periodEnd||'');
  const [metrics,setMetrics]=useState<Record<string,string>>(Object.fromEntries(channel.metrics.map(m=>[m.key,previous?.metrics[m.key]!==undefined?String(previous.metrics[m.key]):''])));
  const [status,setStatus]=useState<DemographicStatus>(previous?.demographicsStatus||'unknown');
  const [rows,setRows]=useState<FormRow[]>(previous?.demographics.map(row=>({...row,percent:String(row.percent)}))||[]);
  const [error,setError]=useState('');
  const mutation=useMutation({
    mutationFn:async (snapshot:unknown)=>api.post('/analytics/social/'+channel.provider,snapshot),
    onSuccess:onSaved,
    onError:()=>setError('Could not save. Check the dates, allowed metrics and duplicate demographic groups; a newer snapshot may already exist.'),
  });
  const groupKeys=Object.keys(categories);
  const add=()=>{const first=groupKeys[0];if(first&&rows.length<24)setRows([...rows,{group:first,category:categories[first][0],percent:''}]);};
  return <section className={panel} id="social-snapshot-editor" tabIndex={-1} aria-label={channel.label+' snapshot form'}>
    <h3 className="font-semibold">Enter {channel.label} source snapshot</h3>
    <p className="mt-1 text-xs text-muted-foreground">Replace the entire snapshot with verified aggregate data from the native dashboard. Leave missing metrics blank. Do not guess, mix reporting periods or enter individual personal data.</p>
    <form className="mt-4 space-y-4" onSubmit={e=>{
      e.preventDefault();setError('');
      const values=Object.fromEntries(Object.entries(metrics).filter(([,v])=>v.trim()!=='').map(([key,v])=>[key,Number(v)]));
      if(!Object.keys(values).length){setError('Enter at least one verified metric.');return;}
      if(status==='available'&&(!rows.length||rows.some(row=>row.percent.trim()===''))){setError('Add at least one complete reported demographic category.');return;}
      mutation.mutate({
        observedOn,periodKind,periodStart:periodKind==='exact'?periodStart:null,periodEnd:periodKind==='exact'?periodEnd:null,
        metrics:values,demographicsStatus:status,demographics:status==='available'?rows.map(row=>({...row,percent:Number(row.percent)})):[],
      });
    }}>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-xs font-medium">Observed date (UTC)
          <input className={input} type="date" required value={observedOn} max={today()} onChange={e=>setObservedOn(e.target.value)}/>
        </label>
        <label className="text-xs font-medium">Reporting period
          <select className={input} value={periodKind} onChange={e=>setPeriodKind(e.target.value as Period)}>
            <option value="unknown">Unknown / source not stated</option><option value="exact">Exact date range</option><option value="last_14_days">Trailing 14 days</option><option value="last_30_days">Trailing 30 days</option>
          </select>
        </label>
        {periodKind==='exact'&&<>
          <label className="text-xs font-medium">Period start (inclusive)<input className={input} type="date" required value={periodStart} max={observedOn} onChange={e=>setPeriodStart(e.target.value)}/></label>
          <label className="text-xs font-medium">Period end (inclusive)<input className={input} type="date" required value={periodEnd} min={periodStart||undefined} max={observedOn} onChange={e=>setPeriodEnd(e.target.value)}/></label>
        </>}
      </div>
      <fieldset><legend className="mb-2 text-sm font-medium">Source metrics</legend>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">{channel.metrics.map(m=><label key={m.key} className="text-xs">{m.label}{m.window==='observed'?' (at observation)':''}
          <input className={input} type="number" min={m.unit==='signed-count'?-1e12:0} max={m.unit==='percent'?100:1e12} step={m.unit==='decimal'||m.unit==='percent'?0.01:1} placeholder="Unavailable" value={metrics[m.key]||''} onChange={e=>setMetrics({...metrics,[m.key]:e.target.value})}/>
        </label>)}</div>
      </fieldset>
      <fieldset><legend className="text-sm font-medium">Audience demographics</legend>
        <label className="text-xs">Source report status
          <select className={input} value={status} onChange={e=>setStatus(e.target.value as DemographicStatus)}>
            <option value="unknown">Not available / not checked</option><option value="withheld">Source withheld data</option><option value="available">Verified aggregate percentages available</option>
          </select>
        </label>
        {status==='available'&&<div className="mt-2 space-y-2">
          <p className="text-xs text-muted-foreground">Only provider-reported percentages from fixed categories. Do not derive small or suppressed groups.</p>
          {rows.map((row,i)=><div className="grid gap-2 sm:grid-cols-4" key={i}>
            <label className="text-xs">Axis<select className={input} value={row.group} onChange={e=>setRows(rows.map((r,j)=>j===i?{...r,group:e.target.value,category:categories[e.target.value][0]}:r))}>{groupKeys.map(group=><option key={group} value={group}>{groupNames[group]||group}</option>)}</select></label>
            <label className="text-xs">Category<select className={input} value={row.category} onChange={e=>setRows(rows.map((r,j)=>j===i?{...r,category:e.target.value}:r))}>{(categories[row.group]||[]).map(cat=><option key={cat}>{cat}</option>)}</select></label>
            <label className="text-xs">Percent<input className={input} type="number" required min={0} max={100} step={0.01} value={row.percent} onChange={e=>setRows(rows.map((r,j)=>j===i?{...r,percent:e.target.value}:r))}/></label>
            <button className={action} type="button" onClick={()=>setRows(rows.filter((_,j)=>j!==i))}>Remove</button>
          </div>)}
          <button className={action} type="button" onClick={add} disabled={rows.length>=24}>Add reported demographic</button>
        </div>}
      </fieldset>
      {error&&<p role="alert" className="text-sm text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button className={action} type="button" onClick={onCancel}>Cancel</button>
        <button className={action} type="submit" disabled={mutation.isPending}>{mutation.isPending?'Saving…':'Save private snapshot'}</button>
      </div>
    </form>
  </section>;
}
export function SocialAnalytics(){
  const client=useQueryClient();
  const query=useQuery({queryKey:['admin-social-analytics'],queryFn:async()=>(await api.get<Overview>('/analytics/social')).data,staleTime:60_000,retry:false,refetchOnWindowFocus:false});
  const [editing,setEditing]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    if(editing) {
      const editor=document.getElementById('social-snapshot-editor');
      editor?.focus({preventScroll:true});
      editor?.scrollIntoView({block:'start'});
    }
  },[editing]);
  const sync=useMutation({
    mutationFn:async()=>api.post('/analytics/social/github/refresh'),
    onSuccess:()=>{setNotice('GitHub snapshot refreshed.');void client.invalidateQueries({queryKey:['admin-social-analytics']});},
    onError:()=>setNotice('GitHub refresh unavailable or rate-limited. Last saved snapshot is unchanged.'),
  });
  const selected=query.data?.channels.find(c=>c.provider===editing);
  return <section className="space-y-3">
    <header>
      <h2 className="text-2xl font-semibold">Channel reach & engagement</h2>
      <p className="mt-1 text-xs text-muted-foreground">Website metrics above are first-party. Native platform snapshots below show their own reporting periods and provenance. Values across platforms are not deduplicated or added together, and missing values are never treated as zero.</p>
    </header>
    {notice&&<p role="status" className="text-xs">{notice}</p>}
    {query.isPending&&<p className="text-xs">Loading channel metrics…</p>}
    {query.isError&&<p role="alert" className="text-xs">Channel data unavailable. <button className="underline" onClick={()=>void query.refetch()}>Retry</button></p>}
    {selected&&query.data&&<SnapshotForm key={selected.provider} channel={selected} categories={query.data.demographicsCategories} onCancel={()=>setEditing(null)} onSaved={()=>{setEditing(null);setNotice('Private channel snapshot saved.');void client.invalidateQueries({queryKey:['admin-social-analytics']});}}/>}
    <div className="grid gap-3 lg:grid-cols-2">
      {query.data?.channels.map(channel=><ChannelCard channel={channel} key={channel.provider} onEdit={()=>{setEditing(channel.provider);setNotice('');}} onSync={()=>{setNotice('');sync.mutate();}} syncing={sync.isPending}/>)}
    </div>
  </section>;
}
