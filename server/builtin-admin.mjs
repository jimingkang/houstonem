// Built-in administrator: signing in to the Client Portal with user name "admin" and the
// built-in administrator password gives full administrator rights without any database
// row. Its session is a signed cookie, so it works with an empty database and across
// several server processes. Turn it off with ADMIN_BOOTSTRAP=0.
//
// The password is ADMIN_BOOTSTRAP_PASSWORD when that is set. Otherwise it is the
// project's default administrator password, kept here only as a scrypt hash.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const DEFAULT_SALT = 'houstonem-builtin-admin-v2';
const DEFAULT_HASH = 'adf23f79cdbcd67928f57584b75b3a55bf0d6fbda6065c1aeae42bd25ebd11d7ab7f15f4ef521aeac63f8ccb4a88c918974a10f604942e67ab83ab9029e26167';

/** Salt and scrypt hash (customers-table format) of the administrator password. */
export function adminPasswordRecord(password = process.env.ADMIN_BOOTSTRAP_PASSWORD) {
  if (!password) return { salt: DEFAULT_SALT, password_hash: DEFAULT_HASH };
  const salt = randomBytes(16).toString('hex');
  return { salt, password_hash: scryptSync(password, salt, 64).toString('hex') };
}

/** True when password matches the stored salt and scrypt hash. */
export function passwordMatches(password, salt, hash) {
  if (typeof password !== 'string' || typeof hash !== 'string' || !/^[a-f0-9]{128}$/.test(hash)) return false;
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

// Administrator rows named "admin" that earlier versions seeded with the password "admin"
// get the current administrator password. Returns true when it changed one.
export async function upgradeSeededAdmin(db) {
  const row = await db.prepare('SELECT id,salt,password_hash FROM customers WHERE email=?').get('admin');
  if (!row || !passwordMatches('admin', row.salt, row.password_hash)) return false;
  const next = adminPasswordRecord();
  await db.prepare('UPDATE customers SET salt=?,password_hash=? WHERE id=?').run(next.salt, next.password_hash, row.id);
  await db.prepare('DELETE FROM sessions WHERE customer_id=?').run(row.id);
  return true;
}

export const BUILTIN_ADMIN = Object.freeze({ id: 0, email: 'admin', name: 'Administrator', company: 'Houston Electron Microscopy', isAdmin: true, builtIn: true });
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function createBuiltInAdmin({ enabled = process.env.ADMIN_BOOTSTRAP !== '0', secret, password = process.env.ADMIN_BOOTSTRAP_PASSWORD } = {}) {
  const passwordOk = password ? candidate => same(candidate, password) : candidate => passwordMatches(candidate, DEFAULT_SALT, DEFAULT_HASH);
  // Every process behind the same settings derives the same key; the database password
  // keeps it unguessable. SESSION_SECRET, when set, is used instead.
  const key = secret || process.env.SESSION_SECRET || process.env.DB_PASSWORD || process.env.DATABASE_URL || randomBytes(32).toString('hex');
  // The password is part of the key, so changing it signs out earlier sessions.
  const mac = expires => createHmac('sha256', 'houstonem-builtin-admin:' + (password || DEFAULT_HASH) + ':' + key).update(expires).digest('hex').slice(0, 48);
  return {
    enabled,
    matches: (email, candidate) => enabled && same(email.trim().toLowerCase(), 'admin') && passwordOk(candidate),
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
