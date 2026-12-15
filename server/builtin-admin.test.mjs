import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backends } from './test-backends.mjs';
import { createPortalServer } from './index.mjs';

for (const backend of backends) test(`admin signs in through the Client Portal with no database row, unless ADMIN_BOOTSTRAP=0 (${backend.name})`, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-builtin-admin-'));
  const db = await backend.open(dir);
  const listen = async options => {
    const server = createPortalServer(db, options);
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    return { server, base: `http://127.0.0.1:${server.address().port}` };
  };
  const on = await listen({ builtInAdmin: { enabled: true, secret: 'test-secret', password: 'Test-admin-9' }, databaseInfo: { kind: backend.name, label: 'test database' } });
  const second = await listen({ builtInAdmin: { enabled: true, secret: 'test-secret', password: 'Test-admin-9' } });
  const off = await listen({ builtInAdmin: { enabled: false, secret: 'test-secret', password: 'Test-admin-9' } });
  const login = (base, email, password) => fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const get = (base, path, cookie) => fetch(base + path, { headers: { Cookie: cookie } });
  try {
    assert.equal(Number((await db.prepare('SELECT count(*) AS n FROM customers').get()).n), 0, 'the database has no accounts');
    assert.equal((await login(on.base, 'admin', 'wrong')).status, 401);
    assert.equal((await login(on.base, 'admin', 'admin')).status, 401, 'the old password admin no longer works');
    const response = await login(on.base, ' Admin ', 'Test-admin-9');
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const portal = await (await get(on.base, '/api/portal', cookie)).json();
    assert.equal(portal.customer.isAdmin, true);
    assert.deepEqual([portal.orders, portal.subscriptions], [[], []]);
    for (const resource of ['customers', 'orders', 'reports', 'inquiries', 'feedback']) assert.equal((await get(on.base, '/api/admin/' + resource, cookie)).status, 200, resource);
    assert.equal((await get(second.base, '/api/admin/customers', cookie)).status, 200, 'another server process accepts the session');
    const status = await (await get(on.base, '/api/admin/status', cookie)).json();
    assert.deepEqual(status, { database: { kind: backend.name, label: 'test database' }, counts: { customers: 0, reports: 0, inquiries: 0, feedback: 0 } });
    assert.equal((await fetch(on.base + '/api/admin/status')).status, 401, 'only administrators see it');
    assert.equal(Number((await db.prepare('SELECT count(*) AS n FROM customers').get()).n), 0, 'nothing was written to the database');

    assert.equal((await login(off.base, 'admin', 'Test-admin-9')).status, 401, 'ADMIN_BOOTSTRAP=0: the login is off');
    assert.equal((await get(off.base, '/api/admin/customers', cookie)).status, 401, 'and earlier sessions stop working');
    const forged = cookie.replace(/.{8}$/, '00000000');
    assert.equal((await get(on.base, '/api/admin/customers', forged)).status, 401, 'a changed signature is rejected');
  } finally {
    for (const { server } of [on, second, off]) await new Promise(r => server.close(r));
    await db.close(); rmSync(dir, { recursive: true, force: true });
  }
});

test('without ADMIN_BOOTSTRAP_PASSWORD the default administrator password is checked against its hash, and old seeded admin rows are upgraded', async () => {
  const { createBuiltInAdmin, passwordMatches, upgradeSeededAdmin } = await import('./builtin-admin.mjs');
  const { openDatabase, addCustomer } = await import('./db.mjs');
  const builtIn = createBuiltInAdmin({ enabled: true, secret: 's', password: '' });
  assert.equal(builtIn.matches('admin', 'admin'), false);
  assert.equal(builtIn.matches('admin', 'wrong'), false);
  const custom = createBuiltInAdmin({ enabled: true, secret: 's', password: 'Other-pass-1' });
  assert.equal(custom.matches('admin', 'Other-pass-1'), true);
  assert.equal(custom.verify(builtIn.token(60)), null, 'a new password signs out earlier sessions');

  const dir = mkdtempSync(join(tmpdir(), 'hem-admin-upgrade-'));
  const db = openDatabase(dir);
  try {
    addCustomer(db, 'admin', 'admin', 'Old', 'HEM');
    const saved = process.env.ADMIN_BOOTSTRAP_PASSWORD;
    process.env.ADMIN_BOOTSTRAP_PASSWORD = 'Upgraded-pass-1';
    try { assert.equal(await upgradeSeededAdmin(db), true); } finally { if (saved === undefined) delete process.env.ADMIN_BOOTSTRAP_PASSWORD; else process.env.ADMIN_BOOTSTRAP_PASSWORD = saved; }
    const row = db.prepare("SELECT salt,password_hash FROM customers WHERE email='admin'").get();
    assert.equal(passwordMatches('admin', row.salt, row.password_hash), false);
    assert.equal(passwordMatches('Upgraded-pass-1', row.salt, row.password_hash), true);
    assert.equal(await upgradeSeededAdmin(db), false, 'only the old password is replaced');
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
