import { createHash } from 'node:crypto';
import { AuthService } from './auth.service';
import { ValidationFailedException } from '../common/exceptions/ValidationFailedException';

describe('Password reset one-use tokens', () => {
  const token = 'synthetic-password-reset-token';
  const uuid = '11111111-1111-4111-8111-111111111111';
  const hash = createHash('sha256').update(token).digest('hex');
  const logger = { debug: jest.fn(), warn: jest.fn(), info: jest.fn() } as any;

  const makeService = (stored: string) => {
    const user = { uuid, passwordResetToken: stored, passwordResetExpires: new Date(Date.now() + 60_000) };
    let currentToken: string | null = stored;
    const repo = {
      findOneBy: jest.fn(async () => ({ ...user })),
      update: jest.fn(async (condition, changes) => {
        if (currentToken !== condition.passwordResetToken) return { affected: 0 };
        currentToken = changes.passwordResetToken;
        return { affected: 1 };
      }),
    };
    const sessions = { revokeAllSessions: jest.fn(async () => 1) };
    const securityLog = { logPasswordResetSuccess: jest.fn() };
    const service = new AuthService({} as any, repo as any, { verify: () => ({ userUuid: uuid }) } as any, {} as any, {} as any, logger, {} as any, sessions as any, securityLog as any, {} as any);
    return { service, repo, sessions };
  };

  it.each([hash, token])('atomically consumes both hashed and unexpired legacy links', async (stored) => {
    const { service, repo, sessions } = makeService(stored);
    const results = await Promise.allSettled([
      service.resetPassword(token, 'synthetic-password-one'),
      service.resetPassword(token, 'synthetic-password-two'),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(repo.update).toHaveBeenCalledWith(
      expect.objectContaining({ uuid, passwordResetToken: stored }),
      expect.objectContaining({ passwordResetToken: null, passwordResetExpires: null }),
    );
    expect(sessions.revokeAllSessions).toHaveBeenCalledTimes(1);
  });

  it('rejects mismatch without writing a password', async () => {
    const { service, repo } = makeService('other-token');
    await expect(service.resetPassword(token, 'synthetic-password')).rejects.toBeInstanceOf(ValidationFailedException);
    expect(repo.update).not.toHaveBeenCalled();
  });
});
