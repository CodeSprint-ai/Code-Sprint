import { Reflector } from '@nestjs/core';
import { RateLimit, RateLimiterGuard } from './rate-limiter.guard';

describe('Rate limit route isolation and bounded storage', () => {
  class ControllerA {
    @RateLimit({ maxAttempts: 1, windowSeconds: 60 }) action() {}
  }
  class ControllerB {
    @RateLimit({ maxAttempts: 1, windowSeconds: 60 }) action() {}
  }
  const ctx = (controller: any, ip: string, path = '/test') => ({
    getClass: () => controller,
    getHandler: () => controller.prototype.action,
    switchToHttp: () => ({ getRequest: () => ({ ip, path }) }),
  }) as any;
  const guard = new RateLimiterGuard(new Reflector(), { warn: jest.fn() } as any);

  it('keys limits to the registered handler, not caller paths', async () => {
    await expect(guard.canActivate(ctx(ControllerA, '192.0.2.1', '/test/one'))).resolves.toBe(true);
    await expect(guard.canActivate(ctx(ControllerA, '192.0.2.1', '/test/two'))).rejects.toMatchObject({ status: 429 });
    await expect(guard.canActivate(ctx(ControllerB, '192.0.2.1', '/test/two'))).resolves.toBe(true);
  });

  it('does not evict live buckets to admit new callers after the cap', async () => {
    // Previous test populated two buckets. Fill exactly the remaining slots.
    for (let i = 0; i < 9_998; i++) {
      await expect(guard.canActivate(ctx(ControllerA, `test-client-${i}`))).resolves.toBe(true);
    }
    await expect(guard.canActivate(ctx(ControllerA, 'overflow'))).rejects.toMatchObject({ status: 429 });
    await expect(guard.canActivate(ctx(ControllerA, '192.0.2.1'))).rejects.toMatchObject({ status: 429 });
  });
});
