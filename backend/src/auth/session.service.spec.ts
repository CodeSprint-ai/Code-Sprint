import { SessionService } from './session.service';
import { UserSession } from '../profile/entities/UserSession';

describe('Session refresh token compare-and-set', () => {
  const session = {
    uuid: '11111111-1111-4111-8111-111111111111',
    refreshTokenHash: 'original-test-hash',
    isRevoked: false,
    expiresAt: new Date(Date.now() + 60_000),
  } as UserSession;
  const logger = { debug: jest.fn() } as any;

  it('allows just one concurrent rotation of the same previously validated token', async () => {
    let currentHash = session.refreshTokenHash;
    const update = jest.fn(async (condition, changes) => {
      if (condition.refreshTokenHash !== currentHash) return { affected: 0 };
      currentHash = changes.refreshTokenHash;
      return { affected: 1 };
    });
    const service = new SessionService({ update } as any, logger);
    // Both calls represent requests that validated the same original token.
    const results = await Promise.all([
      service.rotateRefreshToken(session),
      service.rotateRefreshToken(session),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(update).toHaveBeenCalledTimes(2);
    for (const [condition, changes] of update.mock.calls) {
      expect(condition).toMatchObject({
        uuid: session.uuid,
        isRevoked: false,
        refreshTokenHash: session.refreshTokenHash,
      });
      expect(condition.expiresAt.type).toBe('moreThan');
      expect(changes).not.toHaveProperty('isRevoked');
    }
  });

  it('rejects a session revoked, expired or changed since validation', async () => {
    const update = jest.fn().mockResolvedValue({ affected: 0 });
    const service = new SessionService({ update } as any, logger);
    await expect(service.rotateRefreshToken(session)).resolves.toBeNull();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ isRevoked: false }),
      expect.not.objectContaining({ isRevoked: expect.anything() }),
    );
  });
});
