import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addCustomer } from './db.mjs';
import { backends } from './test-backends.mjs';
import { ensureDefaultAdmin } from './default-admin.mjs';
import { createPortalServer } from './index.mjs';

for (const backend of backends) test(`startup creates the test administrator admin / admin unless ADMIN_BOOTSTRAP=0 (${backend.name})`, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-default-admin-'));
  const db = await backend.open(dir);
  const server = createPortalServer(db);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = (email, password) => fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const admins = async () => Number((await db.prepare('SELECT count(*) AS n FROM administrators').get()).n);
  try {
    assert.equal(await ensureDefaultAdmin(db, { ADMIN_BOOTSTRAP: '0' }), null, 'switched off: nothing is created');
    assert.equal(await admins(), 0);
    assert.equal(await ensureDefaultAdmin(db, {}), 'created');
    assert.equal(await ensureDefaultAdmin(db, {}), null, 'running again changes nothing');
    assert.equal(await admins(), 1);
    const response = await login('admin', 'admin');
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    assert.equal((await fetch(base + '/api/admin/customers', { headers: { Cookie: cookie } })).status, 200);

    // An existing "admin" account keeps its password and becomes an administrator.
    await db.prepare('DELETE FROM sessions').run();
    await db.prepare('DELETE FROM administrators').run();
    await db.prepare("UPDATE customers SET email='old-admin' WHERE email='admin'").run();
    await addCustomer(db, 'admin', 'own-password-123', 'Admin', 'HEM');
    assert.equal(await ensureDefaultAdmin(db, {}), 'promoted');
    assert.equal((await login('admin', 'admin')).status, 401, 'the password is never reset');
    assert.equal((await login('admin', 'own-password-123')).status, 200);
  } finally { await new Promise(r => server.close(r)); await db.close(); rmSync(dir, { recursive: true, force: true }); }
});
