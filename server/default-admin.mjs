// Built-in test administrator admin / admin, created on startup so a fresh database
// (SQLite, PostgreSQL or MySQL) can be signed in to right away.
// Turn it off with ADMIN_BOOTSTRAP=0 before real customers use the site.
import { addCustomer } from './db.mjs';
import { transaction } from './transactions.mjs';

export const DEFAULT_ADMIN = { email: 'admin', password: 'admin' };

/** Creates admin/admin if missing, or makes an existing "admin" account an administrator.
 *  Never changes an existing password. Returns 'created', 'promoted' or null. */
export async function ensureDefaultAdmin(db, env = process.env) {
  if (env.ADMIN_BOOTSTRAP === '0') return null;
  return transaction(db, async tx => {
    const existing = await tx.prepare('SELECT id FROM customers WHERE email=?').get(DEFAULT_ADMIN.email);
    if (!existing) {
      const id = await addCustomer(tx, DEFAULT_ADMIN.email, DEFAULT_ADMIN.password, 'Default Administrator', 'Houston Electron Microscopy');
      await tx.prepare('INSERT INTO administrators(customer_id) VALUES(?)').run(id);
      return 'created';
    }
    if (await tx.prepare('SELECT 1 AS found FROM administrators WHERE customer_id=?').get(existing.id)) return null;
    await tx.prepare('INSERT INTO administrators(customer_id) VALUES(?)').run(existing.id);
    return 'promoted';
  });
}
