import { BadGatewayException, BadRequestException, ConflictException, Inject, Injectable, HttpException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { DEMOGRAPHIC_CATEGORIES, PROVIDERS, SOCIAL_CATALOG, SocialProvider, SnapshotInput, parseSnapshot } from './social-catalog';
import { githubTrafficSnapshot } from './github-traffic';

type SnapshotRow = {
  provider: SocialProvider;
  observedOn:string; periodKind:SnapshotInput['periodKind']; periodStart:string|null; periodEnd:string|null;
  metrics:SnapshotInput['metrics']; demographicsStatus: SnapshotInput['demographicsStatus']; demographics:SnapshotInput['demographics'];
  method:'manual'|'api'; updatedAt:Date;
};
const SELECT = `provider, observed_on::text AS "observedOn", period_kind AS "periodKind",
 period_start::text AS "periodStart",period_end::text AS "periodEnd",metrics,
 demographics_status AS "demographicsStatus",demographics,method,updated_at AS "updatedAt"`;
@Injectable()
export class SocialAnalyticsService {
  constructor(private readonly db: DataSource, private readonly config: ConfigService, @Inject('REDIS_CLIENT') private readonly redis: Redis) {}
  private githubToken() {
    return this.config.get<string>('GITHUB_ANALYTICS_TOKEN')?.trim() || '';
  }
  async getChannels() {
    const rows: SnapshotRow[] = await this.db.query('SELECT '+SELECT+' FROM analytics_social_snapshots');
    return {
      demographicsCategories: DEMOGRAPHIC_CATEGORIES,
      channels:PROVIDERS.map(provider=>{
        const row=rows.find(r=>r.provider===provider);
        const snapshot=row?parseSnapshot(provider,{observedOn:row.observedOn,periodKind:row.periodKind,periodStart:row.periodStart,periodEnd:row.periodEnd,
          metrics:row.metrics,demographicsStatus:row.demographicsStatus,demographics:row.demographics}):null;
        return {provider,...SOCIAL_CATALOG[provider],
          connection: provider==='github' && this.githubToken() ? 'configured':'not-connected',
          canSync:provider==='github' && !!this.githubToken(),
          snapshot:snapshot&&row?{...snapshot,method:row.method,updatedAt:row.updatedAt}:null};
      }),
    };
  }
  async saveManual(provider: SocialProvider, raw: unknown) {
    const value=parseSnapshot(provider,raw);
    if(!value)throw new BadRequestException('Invalid channel totals, dates or demographic categories.');
    return this.save(provider,value,'manual');
  }
  private async save(provider:SocialProvider, value:SnapshotInput, method:'manual'|'api') {
    const rows:SnapshotRow[]=await this.db.query(`INSERT INTO analytics_social_snapshots
      (provider,observed_on,period_kind,period_start,period_end,metrics,demographics_status,demographics,method)
      VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,$9)
      ON CONFLICT(provider) DO UPDATE SET observed_on=excluded.observed_on,period_kind=excluded.period_kind,
      period_start=excluded.period_start,period_end=excluded.period_end,metrics=excluded.metrics,
      demographics_status=excluded.demographics_status,demographics=excluded.demographics,
      method=excluded.method,updated_at=now()
      WHERE excluded.observed_on >= analytics_social_snapshots.observed_on
      RETURNING `+SELECT,[provider,value.observedOn,value.periodKind,value.periodStart,value.periodEnd,JSON.stringify(value.metrics),
      value.demographicsStatus,JSON.stringify(value.demographics),method]);
    if(!rows.length)throw new ConflictException('A newer observation is already saved. Refresh before replacing it.');
    return {saved:true};
  }
  async refreshGithub(){
    const token=this.githubToken();
    if(!token)throw new BadRequestException('GitHub analytics is not connected.');
    // Distributed fixed refresh lock. Refuse refresh when cache is inaccessible,
    // rather than making unbounded remote calls or disturbing saved snapshots.
    if(this.redis.status!=='ready')throw new BadGatewayException('Refresh temporarily unavailable; saved snapshot retained.');
    let acquired: string|null;
    try {acquired=await this.redis.set('codesprint:analytics:github-refresh:v1','1','EX',60,'NX');}
    catch {throw new BadGatewayException('Refresh temporarily unavailable; saved snapshot retained.');}
    if(!acquired)throw new HttpException('Please wait one minute before refreshing GitHub traffic again.',429);
    let latest: SnapshotInput;
    try {latest=await githubTrafficSnapshot(token);}
    catch {throw new BadGatewayException('GitHub traffic refresh failed; saved snapshot retained.');}
    return this.save('github',latest,'api');
  }
}
