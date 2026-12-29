import 'reflect-metadata';
import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProblemController } from '../problem/problem.controller';
import { RolesGuard } from '../auth/guard/role.guard';
import { SubmissionService } from '../submission/submission.service';
import { RoadmapController } from '../roadmap/roadmap.controller';
import { sanitizeTestResults } from '../submission/dto/sanitize-test-results';
import { RateLimit, RateLimiterGuard } from '../auth/guards/rate-limiter.guard';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { OAuthStateStore } from '../auth/strategies/oauth-state.store';
import { AccountStatus } from '../user/enum/AccountStatus';
import { SprintService } from '../sprint/sprint.service';
import { SprintStatus } from '../sprint/enum/SprintStatus';

const user = { uuid: '11111111-1111-4111-8111-111111111111', role: 'USER' };
const other = { uuid: '22222222-2222-4222-8222-222222222222', role: 'USER' };
const admin = { ...user, role: 'ADMIN' };
const sid = '33333333-3333-4333-8333-333333333333';
const submissionId = '44444444-4444-4444-8444-444444444444';
const problemId = '55555555-5555-4555-8555-555555555555';
const ctx = (handler: Function, request: any, controller: Function = ProblemController) => ({
  getHandler: () => handler,
  getClass: () => controller,
  switchToHttp: () => ({ getRequest: () => request }),
}) as any;

describe('Security regressions (local, repository/service boundaries mocked)', () => {
  const roles = new RolesGuard(new Reflector());
  it.each(['update', 'remove'] as const)('requires an administrator for problem %s', method => {
    const handler = ProblemController.prototype[method];
    expect(roles.canActivate(ctx(handler, { user }))).toBe(false);
    expect(roles.canActivate(ctx(handler, { user: admin }))).toBe(true);
    expect(roles.canActivate(ctx(handler, {}))).toBe(false);
  });

  it('scopes direct and problem submission reads to the authenticated owner', async () => {
    const repo = { findOne: jest.fn().mockResolvedValue(null), find: jest.fn().mockResolvedValue([]) };
    const svc = new SubmissionService(repo as any, {} as any, {} as any);
    await expect(svc.getSubmissionsByUuid(submissionId, user)).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.findOne).toHaveBeenCalledWith({ where: { uuid: submissionId, user: { uuid: user.uuid } } });
    await svc.getSubmissionsByProblemUuid(problemId, user);
    expect(repo.find).toHaveBeenCalledWith({ where: { problem: { uuid: problemId }, user: { uuid: user.uuid } }, order: { createdAt: 'DESC' } });
    await expect(svc.getSubmissionsByUserUuid(other.uuid, user)).rejects.toBeInstanceOf(ForbiddenException);
    await svc.getSubmissionsByUserUuid(other.uuid, admin);
    expect(repo.find).toHaveBeenCalledWith({ where: { user: { uuid: other.uuid } }, order: { createdAt: 'DESC' } });
  });

  it('does not allow a supplied pagination filter to replace the owner scope', async () => {
    const qb: any = {};
    for (const k of ['leftJoinAndSelect','orderBy','andWhere','skip','take']) qb[k] = jest.fn().mockReturnValue(qb);
    qb.getCount = jest.fn().mockResolvedValue(0);
    qb.getMany = jest.fn().mockResolvedValue([]);
    const svc = new SubmissionService({ createQueryBuilder: () => qb } as any, {} as any, {} as any);
    await expect(svc.getSubmissionsPaginated({ userId: other.uuid }, user)).rejects.toBeInstanceOf(ForbiddenException);
    await svc.getSubmissionsPaginated({}, user);
    expect(qb.andWhere).toHaveBeenCalledWith('user.uuid = :requestingUserId', { requestingUserId: user.uuid });
    await svc.getSubmissionsPaginated({ userId: other.uuid }, admin);
    expect(qb.andWhere).toHaveBeenCalledWith('user.uuid = :userId', { userId: other.uuid });
  });

  it('rejects a submission linked to a sprint not owned by the user', async () => {
    const manager = { findOne: jest.fn().mockResolvedValue(null) };
    const repo = { manager, create: jest.fn().mockReturnValue({}), save: jest.fn() };
    const problemRepo = { findOne: jest.fn().mockResolvedValue({ uuid: 'p' }) };
    const queue = { add: jest.fn() };
    const svc = new SubmissionService(repo as any, problemRepo as any, queue as any);
    await expect(svc.createSubmission({ problemUuid: 'p', code: 'test', language: 'python', sprintSessionId: sid }, user)).rejects.toThrow();
    expect(repo.save).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
    expect(manager.findOne.mock.calls[0][1].where.user.uuid).toBe(user.uuid);
  });

  it('blocks access to somebody else\'s personalized roadmap before doing work', async () => {
    const roadmap = { getRoadmapForUser: jest.fn().mockResolvedValue({}) };
    const controller = new RoadmapController(roadmap as any);
    await expect(controller.getRoadmap(other.uuid, { user })).rejects.toBeInstanceOf(ForbiddenException);
    expect(roadmap.getRoadmapForUser).not.toHaveBeenCalled();
    await controller.getRoadmap(user.uuid, { user });
    expect(roadmap.getRoadmapForUser).toHaveBeenCalledWith(user.uuid);
  });

  it('redacts hidden and unclassified testcase values and all Judge0 tokens', () => {
    const data = sanitizeTestResults([
      { isHidden: true, input: 'private', expected: 'private', got: 'private', token: 'private', verdict: 'WRONG_ANSWER' },
      { isHidden: false, input: { a: 1 }, expected: 2, got: 2, token: 'private', verdict: 'ACCEPTED' },
      { input: 'private', token: 'private' },
    ])!;
    expect(JSON.stringify(data)).not.toContain('private');
    expect(data[0]).toMatchObject({ input: {}, expected: null, got: null, token: '', isHidden: true });
    expect(data[1]).toMatchObject({ input: { a: 1 }, expected: 2, got: 2, token: '', isHidden: false });
    expect(data[2].isHidden).toBe(true);
  });

  it('rate limits even if the caller changes an untrusted X-Forwarded-For header', async () => {
    class Demo { @RateLimit({ maxAttempts: 1, windowSeconds: 60 }) action() {} }
    const guard = new RateLimiterGuard(new Reflector(), { warn: jest.fn() } as any);
    const request = { ip: '192.0.2.10', route: { path: '/local-test' }, headers: { 'x-forwarded-for': '192.0.2.11' } };
    await expect(guard.canActivate(ctx(Demo.prototype.action, request, Demo))).resolves.toBe(true);
    request.headers['x-forwarded-for'] = '192.0.2.12';
    await expect(guard.canActivate(ctx(Demo.prototype.action, request, Demo))).rejects.toMatchObject({ status: 429 });
  });

  it('validates current session and account status, not stale privileges in a token', async () => {
    process.env.JWT_ACCESS_SECRET = 'synthetic-test-signing-secret';
    const findOne = jest.fn().mockResolvedValue({
      uuid: sid, userId: user.uuid, expiresAt: new Date(Date.now() + 60_000),
      user: { ...user, email: 'fictional@example.invalid', isVerified: true, status: AccountStatus.ACTIVE },
    });
    const strategy = new JwtStrategy({ getRepository: () => ({ findOne }) } as any);
    await expect(strategy.validate({ sub: user.uuid })).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(strategy.validate({ sub: user.uuid, sid, role: 'ADMIN' })).resolves.toMatchObject({ uuid: user.uuid, role: 'USER', sessionId: sid });
    expect(findOne).toHaveBeenCalledWith({ where: { uuid: sid, userId: user.uuid, isRevoked: false }, relations: ['user'] });
    findOne.mockResolvedValueOnce(null);
    await expect(strategy.validate({ sub: user.uuid, sid })).rejects.toBeInstanceOf(UnauthorizedException);
    findOne.mockResolvedValueOnce({ expiresAt: new Date(Date.now()+60000), user: { ...user, isVerified: true, status: AccountStatus.SUSPENDED } });
    await expect(strategy.validate({ sub: user.uuid, sid })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('requires a matching protected browser OAuth state and clears its cookie', () => {
    const store = new OAuthStateStore('google');
    const req: any = { res: { cookie: jest.fn(), clearCookie: jest.fn() }, cookies: {} };
    const cb = jest.fn();
    store.store(req, {}, cb);
    const [name, state, options] = req.res.cookie.mock.calls[0];
    expect(options).toMatchObject({ httpOnly: true, secure: true, path: '/', sameSite: 'lax' });
    expect(cb).toHaveBeenCalledWith(null, state);
    store.verify(req, state, {}, cb);
    expect(cb.mock.calls.at(-1)?.[1]).toBe(false);
    req.cookies[name] = state;
    store.verify(req, state, {}, cb);
    expect(cb.mock.calls.at(-1)?.[1]).toBe(true);
    expect(req.res.clearCookie).toHaveBeenCalledWith(name, expect.objectContaining({ path: '/' }));
  });

  it('rejects a duplicate or unrelated sprint solution before grading', async () => {
    const sprint = { status: SprintStatus.ACTIVE };
    const qm = { where: jest.fn().mockReturnThis(), setLock: jest.fn().mockReturnThis(), getOne: jest.fn().mockResolvedValue(sprint) };
    const manager = {
      createQueryBuilder: () => qm,
      findOne: jest.fn().mockResolvedValue({ user, sprintProblems: [{ problem: { uuid: 'assigned' } }] }),
      save: jest.fn(),
    };
    const judge = { submitBatch: jest.fn() };
    const ds = { transaction: (fn: any) => fn(manager) };
    const svc = new SprintService({} as any,{} as any,{} as any,{} as any,{} as any,{} as any,ds as any,{} as any,judge as any,{} as any);
    await expect(svc.finishSprint(sid, user.uuid, { solutions: [{ problemId: 'unrelated', code: 'test', language: 'python' }] })).rejects.toThrow('assigned sprint problem');
    expect(judge.submitBatch).not.toHaveBeenCalled();
    await expect(svc.finishSprint(sid, user.uuid, { solutions: [{ problemId: 'assigned', code: 'test', language: 'python' },{ problemId: 'assigned', code: 'test', language: 'python' }] })).rejects.toThrow('assigned sprint problem');
    expect(manager.save).not.toHaveBeenCalled();
  });
});
