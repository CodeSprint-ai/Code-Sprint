import { INestApplication, Injectable } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { sign } from 'jsonwebtoken';
import request = require('supertest');
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService, analyticsRange, summarizeCounters } from './analytics.service';
import { isAnalyticsEvent } from './analytics-events';
import { RolesGuard } from '../auth/guard/role.guard';
import { JwtAuthGuard } from '../auth/guard/jwt.guard';

const secret = 'synthetic-analytics-jwt-secret-not-used-anywhere';
@Injectable()
class TestJwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: secret });
  }
  validate(payload: { role: string }) { return { role: payload.role }; }
}
const sample = { consent: 'analytics-v1', event: 'page', target: 'home', source: 'linkedin', device: 'small-screen' };

describe('analytics endpoint security', () => {
  let app: INestApplication;
  const service = { record: jest.fn(async () => true), summary: jest.fn(async () => ({ metrics: { learners: 9 } })) };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
      controllers: [AnalyticsController],
      providers: [
        TestJwtStrategy,
        { provide: AnalyticsService, useValue: service },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => jest.clearAllMocks());
  it('requires JWT and ADMIN role for aggregate summary', async () => {
    const server = app.getHttpServer();
    await request(server).get('/analytics/summary').expect(401);
    await request(server).get('/analytics/summary').set('Authorization', 'Bearer ' + sign({role:'USER'},secret)).expect(403);
    expect(service.summary).not.toHaveBeenCalled();
    const res = await request(server).get('/analytics/summary').set('Authorization', 'Bearer ' + sign({role:'ADMIN'},secret)).expect(200);
    expect(res.header['cache-control']).toBe('no-store');
    expect(res.body).toEqual({ metrics: { learners: 9 } });
  });
  it('accepts allowlisted consent event from allowed origin with no JWT', async () => {
    const res = await request(app.getHttpServer()).post('/analytics/event').set('Origin','https://code-sprint.com').send(sample).expect(200);
    expect(res.body).toEqual({ recorded: true });
    expect(service.record).toHaveBeenCalledWith(sample);
  });
  it('does not store extra attributes, unknown labels, missing consent or disallowed origins', async () => {
    const server = app.getHttpServer();
    for (const bad of [
      {...sample, email:'fake@example.invalid'}, {...sample,target:'admin/analytics'},
      {...sample,target:'home?token=synthetic'}, {...sample,consent:'denied'},
      {...sample,source:'https://example.invalid'}, {...sample,event:'click',target:'home'},
    ]) {
      const res = await request(server).post('/analytics/event').set('Origin','https://code-sprint.com').send(bad).expect(200);
      expect(res.body).toEqual({ recorded: false });
    }
    await request(server).post('/analytics/event').set('Origin','https://example.invalid').send(sample).expect(200, {recorded:false});
    await request(server).post('/analytics/event').send(sample).expect(200, {recorded:false});
    expect(service.record).not.toHaveBeenCalled();
  });
});

describe('analytics bounded aggregation', () => {
  it('only accepts strict allowlisted objects', () => {
    expect(isAnalyticsEvent(sample)).toBe(true);
    expect(isAnalyticsEvent({...sample,event:'click',target:'hero-signup'})).toBe(true);
    for (const value of [null, [], {}, {...sample, target: '__proto__'}, {...sample, device:'unknown'}, {...sample, id:'x'}]) {
      expect(isAnalyticsEvent(value)).toBe(false);
    }
  });
  it('constructs 30 UTC dates across months', () => {
    const result = analyticsRange(new Date('2027-01-02T23:12:34.000Z'));
    expect(result.start).toBe('2026-12-04');
    expect(result.end).toBe('2027-01-03');
    expect(result.dates).toHaveLength(30);
  });
  it('aggregates known keys only, drops invalid counts, caps corrupt counters', () => {
    expect(summarizeCounters(['2027-01-01','2027-01-02'], [
      {'page:home':'2','click:hero-signup':'1','source:linkedin':'2','device:small-screen':'2','page:evil':'999','page:pricing':'-1'},
      {'page:home':'3','click:hero-signup':'not-number','source:direct':'3','device:large-screen':'3'},
    ])).toEqual({
      pages:[{label:'home',count:5}],clicks:[{label:'hero-signup',count:1}],
      sources:[{label:'direct',count:3},{label:'linkedin',count:2}],
      devices:[{label:'large-screen',count:3},{label:'small-screen',count:2}],
      daily:[{date:'2027-01-01',pageViews:2,clicks:1},{date:'2027-01-02',pageViews:3,clicks:0}],
    });
    expect(summarizeCounters(['2027-01-01'],[{'page:home':'99999999'}]).pages[0].count).toBe(30000);
  });
});
