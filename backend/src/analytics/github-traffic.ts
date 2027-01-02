import { SnapshotInput, parseSnapshot } from './social-catalog';
const BASE='https://api.github.com/repos/CodeSprint-ai/Code-Sprint/traffic/';
type Traffic = { count: number; uniques: number };
function parseTraffic(value: unknown): Traffic {
  if (!value || typeof value!=='object') throw new Error('Invalid GitHub aggregate response');
  const {count,uniques}=value as Traffic;
  if (!Number.isSafeInteger(count)||!Number.isSafeInteger(uniques)||count<0||uniques<0||uniques>count||count>1e12) throw new Error('Invalid GitHub aggregate response');
  return {count,uniques};
}
export async function githubTrafficSnapshot(token: string, send: typeof fetch = fetch, now=new Date()): Promise<SnapshotInput> {
  const get = async (resource: 'views'|'clones') => {
    const response=await send(BASE+resource,{
      method:'GET', redirect:'error', signal: AbortSignal.timeout(8000),
      headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'CodeSprint-Analytics'},
      cache:'no-store',
    });
    if (!response.ok) throw new Error('GitHub traffic unavailable');
    return parseTraffic(await response.json());
  };
  const [views,clones]=await Promise.all([get('views'),get('clones')]);
  const snapshot=parseSnapshot('github',{
    observedOn:now.toISOString().slice(0,10),
    periodKind:'last_14_days',periodStart:null,periodEnd:null,
    metrics:{views:views.count,uniqueVisitors:views.uniques,clones:clones.count,uniqueCloners:clones.uniques},
    demographicsStatus:'unknown',demographics:[],
  },now.toISOString().slice(0,10));
  if(!snapshot)throw new Error('Invalid GitHub snapshot');
  return snapshot;
}
