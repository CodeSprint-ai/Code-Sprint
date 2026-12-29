import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import * as request from 'supertest';
import { sign } from 'jsonwebtoken';
import { ProblemController } from '../problem/problem.controller';
import { ProblemService } from '../problem/problem.service';
import { RoadmapController } from '../roadmap/roadmap.controller';
import { RoadmapService } from '../roadmap/roadmap.service';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { JwtAuthGuard } from '../auth/guard/jwt.guard';
import { RolesGuard } from '../auth/guard/role.guard';
import { RateLimiterGuard } from '../auth/guards/rate-limiter.guard';
import { AppLogger } from './services/logger.service';
import { AccountStatus } from '../user/enum/AccountStatus';

describe('Security HTTP authorization (isolated real Nest routes, mocked DB)', () => {
  let app: INestApplication;
  const key = 'synthetic-local-test-jwt-secret';
  const userId = '11111111-1111-4111-8111-111111111111';
  const adminId = '22222222-2222-4222-8222-222222222222';
  const problemId = '44444444-4444-4444-8444-444444444444';
  const sid = '33333333-3333-4333-8333-333333333333';
  const update = jest.fn().mockResolvedValue({});
  const remove = jest.fn().mockResolvedValue(undefined);
  const roadmap = jest.fn().mockResolvedValue({ privateData: 'sample' });
  const findOne = jest.fn(async ({ where }: any): Promise<any> => ({
    uuid: sid, userId: where.userId, expiresAt: new Date(Date.now()+60000),
    user: { uuid: where.userId, role: where.userId === adminId ? 'ADMIN' : 'USER', status: AccountStatus.ACTIVE, isVerified: true },
  }));
  const token = (sub: string, claimedRole = 'ADMIN') => sign({ sub, sid, role: claimedRole }, key, { expiresIn: '1m' });

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = key;
    const mod = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
      controllers: [ProblemController, RoadmapController],
      providers: [
        JwtStrategy, JwtAuthGuard, RolesGuard, RateLimiterGuard,
        { provide: AppLogger, useValue: { warn: jest.fn() } },
        { provide: ProblemService, useValue: { update, remove } },
        { provide: RoadmapService, useValue: { getRoadmapForUser: roadmap } },
        { provide: DataSource, useValue: { getRepository: () => ({ findOne }) } },
      ],
    }).compile();
    app = mod.createNestApplication();
    app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));
    await app.init();
  });
  afterAll(async () => { if (app) await app.close(); });

  it('blocks unauthenticated and non-admin real problem mutation requests, including claimed stale admin privileges', async () => {
    await request(app.getHttpServer()).post('/problems/update').send({}).expect(401);
    await request(app.getHttpServer()).post('/problems/update').set('Authorization', 'Bearer '+token(userId)).send({}).expect(403);
    await request(app.getHttpServer()).delete('/problems/'+problemId).set('Authorization','Bearer '+token(userId)).expect(403);
    expect(update).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    await request(app.getHttpServer()).post('/problems/update').set('Authorization','Bearer '+token(adminId)).send({}).expect(200);
    await request(app.getHttpServer()).delete('/problems/'+problemId).set('Authorization','Bearer '+token(adminId)).expect(204);
    expect(update).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('returns 401 for revoked sessions and 403 for someone else’s roadmap', async () => {
    findOne.mockResolvedValueOnce(null);
    await request(app.getHttpServer()).get('/roadmap/'+userId).set('Authorization','Bearer '+token(userId)).expect(401);
    await request(app.getHttpServer()).get('/roadmap/'+adminId).set('Authorization','Bearer '+token(userId)).expect(403);
    expect(roadmap).not.toHaveBeenCalled();
    await request(app.getHttpServer()).get('/roadmap/'+userId).set('Authorization','Bearer '+token(userId)).expect(200);
    expect(roadmap).toHaveBeenCalledWith(userId);
  });
});
