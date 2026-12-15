import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addCustomer } from './db.mjs';
import { backends } from './test-backends.mjs';
import { createPortalServer } from './index.mjs';

for (const backend of backends) test(`administrators view and edit database tables (${backend.name})`, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-db-editor-'));
  const db = await backend.open(dir);
  const staff = await addCustomer(db, 'staff@example.com', 'Staff-password-123', 'Staff', 'HEM');
  await db.prepare('INSERT INTO administrators VALUES (?)').run(staff);
  const client = await addCustomer(db, 'client@example.com', 'Client-password-123', 'Client', 'Acme');
  await db.prepare("INSERT INTO orders(id,customer_id,request_id,request_hash,subtotal_cents,shipping_name,shipping_email,shipping_address,notes,created_at) VALUES('o-1',?,'r','h',100,'C','c@example.com','','','2026-01-01')").run(client);
  const server = createPortalServer(db, { builtInAdmin: { enabled: true, secret: 'test-secret', password: 'Test-admin-9' } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, cookie) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  const login = async (email, password) => (await post('/api/login', { email, password })).headers.get('set-cookie')?.split(';')[0];
  const get = (path, cookie) => fetch(base + path, { headers: cookie ? { Cookie: cookie } : {} });
  try {
    const admin = await login('staff@example.com', 'Staff-password-123');
    const customer = await login('client@example.com', 'Client-password-123');

    assert.equal((await get('/api/admin/db/tables')).status, 401);
    assert.equal((await get('/api/admin/db/tables', customer)).status, 403);
    assert.equal((await post('/api/admin/db/tables/feedback/insert', { values: {} }, customer)).status, 403);

    const { tables } = await (await get('/api/admin/db/tables', admin)).json();
    assert.equal(tables.find(t => t.name === 'customers').rows, 2);
    assert.ok(!tables.some(t => t.name === 'users'));
    assert.equal((await get('/api/admin/db/tables/users', admin)).status, 404);
    assert.equal((await get('/api/admin/db/tables/sqlite_master', admin)).status, 404);

    // Password salts and hashes never reach the browser.
    const customers = await (await get('/api/admin/db/tables/customers?q=acme', admin)).json();
    assert.equal(customers.total, 1);
    assert.equal(customers.rows[0].email, 'client@example.com');
    assert.ok(!('salt' in customers.rows[0]) && !('password_hash' in customers.rows[0]));
    assert.equal(customers.table.columns.find(c => c.name === 'password_hash').secret, true);
    assert.equal((await post('/api/admin/db/tables/customers/update', { key: { id: client }, values: { password_hash: 'x' } }, admin)).status, 400);
    // Search terms are bound values, not SQL.
    assert.equal((await (await get('/api/admin/db/tables/customers?q=' + encodeURIComponent("' OR 1=1 --"), admin)).json()).total, 0);

    // Edit a cell.
    assert.equal((await post('/api/admin/db/tables/customers/update', { key: { id: client }, values: { company: 'Acme Labs', email: 'New@Example.com' } }, admin)).status, 200);
    let row = await db.prepare('SELECT company,email FROM customers WHERE id=?').get(client);
    assert.deepEqual({ ...row }, { company: 'Acme Labs', email: 'new@example.com' });
    assert.equal((await post('/api/admin/db/tables/customers/update', { key: { id: 9999 }, values: { company: 'x' } }, admin)).status, 404);
    assert.equal((await post('/api/admin/db/tables/customers/update', { key: { id: client }, values: { nope: 'x' } }, admin)).status, 400);
    assert.equal((await post('/api/admin/db/tables/orders/update', { key: { id: 'o-1' }, values: { subtotal_cents: 'abc' } }, admin)).status, 400);
    assert.equal((await post('/api/admin/db/tables/orders/update', { key: { id: 'o-1' }, values: { subtotal_cents: '250', status: 'Paid' } }, admin)).status, 200);
    assert.equal(Number((await db.prepare("SELECT subtotal_cents FROM orders WHERE id='o-1'").get()).subtotal_cents), 250);

    // Insert, with defaults and the current time filled in.
    assert.equal((await post('/api/admin/db/tables/feedback/insert', { values: { name: 'Dana', email: 'd@example.com', rating: '5', comments: 'Great' } }, admin)).status, 201);
    const feedback = await (await get('/api/admin/db/tables/feedback', admin)).json();
    assert.equal(feedback.total, 1);
    assert.equal(feedback.rows[0].company, '');
    assert.equal(Number(feedback.rows[0].published), 0);
    assert.match(feedback.rows[0].created_at, /^\d{4}-/);
    // A failed CHECK constraint comes back as a 409.
    assert.equal((await post('/api/admin/db/tables/feedback/insert', { values: { name: 'X', email: 'x@example.com', rating: '9', comments: 'c' } }, admin)).status, 409);
    assert.equal((await post('/api/admin/db/tables/order_files/insert', { values: {} }, admin)).status, 400);

    // New customer accounts get a scrypt password and can sign in.
    assert.equal((await post('/api/admin/db/tables/customers/insert', { values: { email: 'new2@example.com', name: 'N', company: '' }, password: 'short' }, admin)).status, 400);
    assert.equal((await post('/api/admin/db/tables/customers/insert', { values: { email: 'new2@example.com', name: 'N', company: '' }, password: 'New2-password-123' }, admin)).status, 201);
    assert.ok(await login('new2@example.com', 'New2-password-123'));
    assert.equal((await post('/api/admin/db/tables/customers/insert', { values: { email: 'new2@example.com', name: 'N', company: '' }, password: 'New2-password-123' }, admin)).status, 409);

    // Reset password signs the customer out and the new password works.
    assert.equal((await post('/api/admin/db/tables/customers/password', { key: { id: client }, password: 'Reset-password-456' }, admin)).status, 200);
    assert.equal((await get('/api/portal', customer)).status, 401);
    assert.equal(await login('new@example.com', 'Client-password-123'), undefined);
    assert.ok(await login('new@example.com', 'Reset-password-456'));

    // Delete: related rows block it, and admins cannot remove themselves.
    assert.equal((await post('/api/admin/db/tables/customers/delete', { key: { id: client } }, admin)).status, 409);
    assert.equal((await post('/api/admin/db/tables/administrators/delete', { key: { customer_id: staff } }, admin)).status, 409);
    assert.equal((await post('/api/admin/db/tables/orders/delete', { key: { id: 'o-1' } }, admin)).status, 200);
    assert.equal((await post('/api/admin/db/tables/orders/delete', { key: { id: 'o-1' } }, admin)).status, 404);

    // Sorting and paging.
    const sorted = await (await get('/api/admin/db/tables/customers?sort=email&dir=asc', admin)).json();
    assert.deepEqual(sorted.rows.map(r => r.email), ['new2@example.com', 'new@example.com', 'staff@example.com']);
    assert.equal((await (await get('/api/admin/db/tables/customers?sort=password_hash', admin)).json()).sort, null);

    // Accounts: create, edit, reset password, grant and remove admin rights, delete.
    const builtIn = await login('admin', 'Test-admin-9');
    assert.ok(builtIn);
    assert.equal((await get('/api/admin/db/accounts', customer)).status, 401);
    assert.equal((await post('/api/admin/db/accounts/create', { email: 'bad', name: 'X', password: 'Account-pass-1' }, builtIn)).status, 400);
    const made = await post('/api/admin/db/accounts/create', { email: 'Tech@Example.com', name: 'Tech', company: 'HEM', password: 'Account-pass-1', admin: true }, builtIn);
    assert.equal(made.status, 201);
    const tech = (await made.json()).id;
    assert.equal((await post('/api/admin/db/accounts/create', { email: 'tech@example.com', name: 'Dup', password: 'Account-pass-1' }, builtIn)).status, 409);
    let accounts = await (await get('/api/admin/db/accounts?q=tech', builtIn)).json();
    assert.deepEqual(accounts.accounts.map(a => [a.email, a.isAdmin]), [['tech@example.com', true]]);
    const techSession = await login('tech@example.com', 'Account-pass-1');
    assert.equal((await get('/api/admin/db/accounts', techSession)).status, 200);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/admin`, { admin: false }, techSession)).status, 409);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/admin`, { admin: false }, builtIn)).status, 200);
    assert.equal((await get('/api/admin/db/accounts', techSession)).status, 403);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/admin`, { admin: true }, builtIn)).status, 200);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/admin`, { admin: true }, builtIn)).status, 200);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/update`, { name: 'Lab Tech', email: 'staff@example.com' }, builtIn)).status, 409);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/update`, { name: 'Lab Tech' }, builtIn)).status, 200);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/password`, { password: 'Account-pass-2' }, builtIn)).status, 200);
    assert.equal((await get('/api/admin/db/accounts', techSession)).status, 401);
    assert.ok(await login('tech@example.com', 'Account-pass-2'));
    await db.prepare("INSERT INTO subscriptions(customer_id,service,plan,status) VALUES(?,'SEM','Monthly','Active')").run(client);
    assert.equal((await post(`/api/admin/db/accounts/${client}/delete`, {}, builtIn)).status, 409);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/delete`, {}, builtIn)).status, 200);
    assert.equal((await post(`/api/admin/db/accounts/${tech}/delete`, {}, builtIn)).status, 404);
    accounts = await (await get('/api/admin/db/accounts', builtIn)).json();
    assert.ok(!accounts.accounts.some(a => a.id === tech));
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
