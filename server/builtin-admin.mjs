// Built-in test administrator: signing in to the Client Portal as admin / admin gives
// full administrator rights without any database row. Its session is a signed cookie,
// so it works with an empty database and across several server processes.
// Turn it off with ADMIN_BOOTSTRAP=0 before real customers use the site.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const BUILTIN_ADMIN = Object.freeze({ id: 0, email: 'admin', name: 'Administrator', company: 'Houston Electron Microscopy', isAdmin: true, builtIn: true });
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function createBuiltInAdmin({ enabled = process.env.ADMIN_BOOTSTRAP !== '0', secret } = {}) {
  // Every process behind the same settings derives the same key; the database password
  // keeps it unguessable. SESSION_SECRET, when set, is used instead.
  const key = secret || process.env.SESSION_SECRET || process.env.DB_PASSWORD || process.env.DATABASE_URL || randomBytes(32).toString('hex');
  const mac = expires => createHmac('sha256', 'houstonem-builtin-admin:' + key).update(expires).digest('hex').slice(0, 48);
  return {
    enabled,
    matches: (email, password) => enabled && same(email.trim().toLowerCase(), 'admin') && same(password, 'admin'),
    /** A 64-hex session token: 16 hex digits of expiry time, then its signature. */
    token(seconds) {
      const expires = (Date.now() + seconds * 1000).toString(16).padStart(16, '0');
      return expires + mac(expires);
    },
    verify(token) {
      if (!enabled || typeof token !== 'string' || token.length !== 64) return null;
      const expires = token.slice(0, 16);
      return parseInt(expires, 16) > Date.now() && same(token.slice(16), mac(expires)) ? { ...BUILTIN_ADMIN } : null;
    },
  };
}
