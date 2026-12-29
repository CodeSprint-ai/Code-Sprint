import { Request } from 'express';
import { randomBytes, timingSafeEqual } from 'crypto';

/** Correlate OAuth redirects with this browser without using an Express session. */
export class OAuthStateStore {
  private readonly name: string;
  private readonly cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };

  constructor(provider: 'google' | 'github') {
    this.name = `__Host-codesprint-${provider}-state`;
  }

  store(req: Request, metaOrCallback: unknown, callback?: (...args: any[]) => void) {
    const done = callback ?? metaOrCallback as (...args: any[]) => void;
    if (!req.res) return done(new Error('OAuth response unavailable'));
    const state = randomBytes(32).toString('hex');
    req.res.cookie(this.name, state, { ...this.cookieOptions, maxAge: 10 * 60 * 1000 });
    done(null, state);
  }

  verify(req: Request, state: string, metaOrCallback: unknown, callback?: (...args: any[]) => void) {
    const done = callback ?? metaOrCallback as (...args: any[]) => void;
    const saved = req.cookies?.[this.name];
    req.res?.clearCookie(this.name, this.cookieOptions);
    const valid = typeof state === 'string' && typeof saved === 'string' &&
      /^[0-9a-f]{64}$/.test(state) && /^[0-9a-f]{64}$/.test(saved) &&
      timingSafeEqual(Buffer.from(state, 'hex'), Buffer.from(saved, 'hex'));
    done(null, valid, valid ? undefined : { message: 'Invalid OAuth state' });
  }
}
