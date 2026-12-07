import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, addCustomer } from './db.mjs';
import { createPortalServer } from './index.mjs';

test('clients send feedback and only administrators list and delete it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-feedback-')); const db = openDatabase(dir);
  const staff = addCustomer(db, 'staff@example.com', 'Staff-password-123', 'Staff', 'HEM');
  db.prepare('INSERT INTO administrators VALUES (?)').run(staff);
  addCustomer(db, 'client@example.com', 'Client-password-123', 'Client', 'Acme');
  const server = createPortalServer(db); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const login = async email => (await post('/api/login', { email, password: email.startsWith('staff') ? 'Staff-password-123' : 'Client-password-123' })).headers.get('set-cookie').split(';')[0];
  try {
    const good = { name: 'Dana Lee', company: 'Acme', email: 'Dana@Example.com', rating: 5, comments: 'Fast and thorough.' };
    assert.equal((await post('/api/feedback', good)).status, 201);
    assert.equal((await post('/api/feedback', { ...good, rating: 6 })).status, 400);
    assert.equal((await post('/api/feedback', { ...good, email: 'nope' })).status, 400);
    assert.equal((await post('/api/feedback', { ...good, comments: '  ' })).status, 400);
    assert.equal((await post('/api/feedback', { ...good, website: 'spam.example' })).status, 201);
    assert.equal((await post('/api/feedback', good, { Origin: 'https://evil.example' })).status, 403);
    assert.equal(db.prepare('SELECT count(*) AS n FROM feedback').get().n, 1);

    assert.equal((await fetch(base + '/api/admin/feedback')).status, 401);
    assert.equal((await fetch(base + '/api/admin/feedback', { headers: { Cookie: await login('client@example.com') } })).status, 403);
    const Cookie = await login('staff@example.com');
    const list = await (await fetch(base + '/api/admin/feedback', { headers: { Cookie } })).json();
    assert.equal(list.total, 1); assert.equal(list.average, 5);
    assert.deepEqual({ ...list.feedback[0], created_at: undefined }, { id: list.feedback[0].id, name: 'Dana Lee', company: 'Acme', email: 'dana@example.com', rating: 5, comments: 'Fast and thorough.', created_at: undefined });
    assert.equal((await fetch(base + '/api/admin/feedback?q=nothing', { headers: { Cookie } }).then(r => r.json())).total, 0);
    assert.equal((await post(`/api/admin/feedback/${list.feedback[0].id}/delete`, {}, { Cookie })).status, 200);
    assert.equal((await post(`/api/admin/feedback/${list.feedback[0].id}/delete`, {}, { Cookie })).status, 404);

    for (let i = 0; i < 10; i++) await post('/api/feedback', good);
    assert.equal((await post('/api/feedback', good)).status, 429);
  } finally { server.close(); db.close(); rmSync(dir, { recursive: true, force: true }); }
});
