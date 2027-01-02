import { INestApplication, Injectable } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { sign } from 'jsonwebtoken';
import request=require('supertest');
import { SocialAnalyticsController } from './social-analytics.controller';
import { SocialAnalyticsService } from './social-analytics.service';
import { parseSnapshot } from './social-catalog';
import { githubTrafficSnapshot } from './github-traffic';
import { RolesGuard } from '../auth/guard/role.guard';
import { JwtAuthGuard } from '../auth/guard/jwt.guard';

const sample={observedOn:'2026-04-01',periodKind:'exact',periodStart:'2026-03-01',periodEnd:'2026-03-31',
  metrics:{views:12345,uniqueVisitors:234},demographicsStatus:'available',demographics:[{group:'country',category:'Canada',percent:23.45}]};
const token='test-only-social-analytics-jwt';
@Injectable()
class TestStrategy extends PassportStrategy(Strategy){
  constructor(){super({jwtFromRequest:ExtractJwt.fromAuthHeaderAsBearerToken(),secretOrKey:token});}
  validate(payload:{role:string}){return {role:payload.role};}
}
describe('social analytics protected HTTP endpoints',()=>{
  let app:INestApplication;
  const service={
    getChannels:jest.fn(async()=>({channels:[]})),
    saveManual:jest.fn(async()=>({saved:true})),
    refreshGithub:jest.fn(async()=>({saved:true})),
  };
  beforeAll(async()=>{
    const module=await Test.createTestingModule({
      imports:[PassportModule.register({defaultStrategy:'jwt'})],controllers:[SocialAnalyticsController],
      providers:[TestStrategy,{provide:SocialAnalyticsService,useValue:service},
        {provide:APP_GUARD,useClass:JwtAuthGuard},{provide:APP_GUARD,useClass:RolesGuard}],
    }).compile();app=module.createNestApplication();await app.init();
  });
  afterAll(async()=>app.close());
  beforeEach(()=>jest.clearAllMocks());
  it('denies logged-out and non-admin reads, manual writes and refreshes',async()=>{
    for(const [method,path] of [['get','/analytics/social'],['post','/analytics/social/linkedin'],['post','/analytics/social/github/refresh']] as const){
      const endpoint=()=>request(app.getHttpServer())[method](path);
      await endpoint().expect(401);
      await endpoint().set('Authorization','Bearer '+sign({role:'USER'},token)).expect(403);
    }
    expect(service.getChannels).not.toHaveBeenCalled();expect(service.saveManual).not.toHaveBeenCalled();expect(service.refreshGithub).not.toHaveBeenCalled();
  });
  it('permits authorized admin only and rejects unknown providers',async()=>{
    const auth='Bearer '+sign({role:'ADMIN'},token);
    const server=app.getHttpServer();
    await request(server).get('/analytics/social').set('Authorization',auth).expect(200, {channels:[]}).expect('Cache-Control','no-store');
    await request(server).post('/analytics/social/linkedin').set('Authorization',auth).send(sample).expect(200);
    expect(service.saveManual).toHaveBeenCalledWith('linkedin',sample);
    await request(server).post('/analytics/social/arbitrary').set('Authorization',auth).send(sample).expect(400);
    await request(server).post('/analytics/social/github/refresh').set('Authorization',auth).expect(200);
    expect(service.refreshGithub).toHaveBeenCalledTimes(1);
  });
});
describe('social snapshot validation',()=>{
  it('accepts only allowed aggregate numbers including actual zero and fixed demographics',()=>{
    expect(parseSnapshot('linkedin',sample)).toEqual(sample);
    expect(parseSnapshot('linkedin',{...sample,metrics:{views:0}})?.metrics).toEqual({views:0});
    expect(parseSnapshot('facebook',{...sample,metrics:{netFollowers:-42}})?.metrics).toEqual({netFollowers:-42});
  });
  it('rejects private fields, invented labels, unknown statuses, invalid dates and metrics',()=>{
    for(const bad of [
      {...sample,email:'fake@example.invalid'}, {...sample,metrics:{views:1,email:4}}, {...sample,metrics:{views:-1}},
      {...sample,metrics:{views:1.23}}, {...sample,metrics:{views:1e13}}, {...sample,metrics:{views:'2'}},
      {...sample,observedOn:'2099-01-01'}, {...sample,observedOn:'2026-02-30'}, {...sample,periodEnd:'2026-05-01'},
      {...sample,periodKind:'unknown'}, {...sample,periodKind:'magic'},
      {...sample,demographicsStatus:'withheld'}, {...sample,demographics:[{group:'country',category:'Private name',percent:10}]},
      {...sample,demographics:[{group:'gender',category:'Unknown',percent:100.1}]},
      {...sample,demographics:[...sample.demographics,...sample.demographics]},
    ]) expect(parseSnapshot('linkedin',bad)).toBeNull();
  });
  it('uses exact point-in-time metric independently of unknown report period',()=>{
    const value={...sample,periodKind:'unknown',periodStart:null,periodEnd:null,metrics:{clicks:0,indexedPages:123456},demographicsStatus:'unknown',demographics:[]};
    expect(parseSnapshot('gsc',value)).toEqual(value);
  });
});
describe('official GitHub read-only sync adapter',()=>{
  it('uses fixed HTTPS endpoints, no redirects, bounded timeout, returns aggregate only',async()=>{
    const calls: Array<{url:string;options:RequestInit}>=[];
    const send=(async (url:string,options:RequestInit)=>{
      calls.push({url,options});return {ok:true,json:async()=>({count:123456,uniques:1234,privateField:'never returned'})} as Response;
    }) as typeof fetch;
    const result=await githubTrafficSnapshot('synthetic-secret-not-real',send,new Date('2026-04-01T00:00:00Z'));
    expect(calls.map(c=>c.url)).toEqual([
      'https://api.github.com/repos/CodeSprint-ai/Code-Sprint/traffic/views',
      'https://api.github.com/repos/CodeSprint-ai/Code-Sprint/traffic/clones',
    ]);
    for (const c of calls){
      expect(c.options.method).toBe('GET');expect(c.options.redirect).toBe('error');
      expect(c.options.signal).toBeInstanceOf(AbortSignal);expect(c.options.cache).toBe('no-store');
      expect((c.options.headers as Record<string,string>).Authorization).toBe('Bearer synthetic-secret-not-real');
    }
    expect(result.metrics).toEqual({views:123456,uniqueVisitors:1234,clones:123456,uniqueCloners:1234});
    expect(JSON.stringify(result)).not.toContain('synthetic-secret');
    expect(JSON.stringify(result)).not.toContain('privateField');
    expect(result.periodKind).toBe('last_14_days');
  });
  it('rejects partial upstream failure and invalid totals',async()=>{
    const bad=(async()=>({ok:false,json:async()=>({secret:'never surfaced'})} as Response)) as typeof fetch;
    await expect(githubTrafficSnapshot('fixture',bad)).rejects.toThrow('GitHub traffic unavailable');
    const invalid=(async()=>({ok:true,json:async()=>({count:1,uniques:2})} as Response)) as typeof fetch;
    await expect(githubTrafficSnapshot('fixture',invalid)).rejects.toThrow('Invalid GitHub aggregate response');
  });
});
