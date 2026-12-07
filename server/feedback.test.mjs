import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, addCustomer } from './db.mjs';
import { backends } from './test-backends.mjs';
import { createPortalServer } from './index.mjs';

for (const backend of backends) test('clients send feedback and only administrators list and delete it' + ` (${backend.name})`, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-feedback-')); const db = await backend.open(dir);
  const staff = await addCustomer(db, 'staff@example.com', 'Staff-password-123', 'Staff', 'HEM');
  await db.prepare('INSERT INTO administrators VALUES (?)').run(staff);
  await addCustomer(db, 'client@example.com', 'Client-password-123', 'Client', 'Acme');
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
    assert.equal(Number((await db.prepare('SELECT count(*) AS n FROM feedback').get()).n), 1);

    assert.equal((await fetch(base + '/api/admin/feedback')).status, 401);
    assert.equal((await fetch(base + '/api/admin/feedback', { headers: { Cookie: await login('client@example.com') } })).status, 403);
    const Cookie = await login('staff@example.com');
    const list = await (await fetch(base + '/api/admin/feedback', { headers: { Cookie } })).json();
    assert.equal(list.total, 1); assert.equal(list.average, 5);
    assert.deepEqual({ ...list.feedback[0], created_at: undefined }, { id: list.feedback[0].id, name: 'Dana Lee', company: 'Acme', email: 'dana@example.com', rating: 5, comments: 'Fast and thorough.', created_at: undefined, allow_public: false, published: false });
    assert.equal((await fetch(base + '/api/admin/feedback?q=nothing', { headers: { Cookie } }).then(r => r.json())).total, 0);
    const first = list.feedback[0].id;
    assert.equal(list.feedback[0].published, false);
    // Dana did not tick the permission box, so her feedback cannot be published.
    assert.equal((await post(`/api/admin/feedback/${first}/publish`, { published: true }, { Cookie })).status, 409);
    assert.equal((await post('/api/feedback', { ...good, name: 'Sam Ortiz Vega', allowPublic: true })).status, 201);
    const shared = (await fetch(base + '/api/admin/feedback?q=sam', { headers: { Cookie } }).then(r => r.json())).feedback[0];
    assert.equal(shared.allow_public, true);
    assert.deepEqual((await fetch(base + '/api/feedback').then(r => r.json())).feedback, []);
    assert.equal((await post(`/api/admin/feedback/${shared.id}/publish`, { published: true })).status, 401);
    assert.equal((await post(`/api/admin/feedback/${shared.id}/publish`, { published: true }, { Cookie })).status, 200);
    const shown = (await fetch(base + '/api/feedback').then(r => r.json())).feedback;
    assert.equal(shown.length, 1); assert.equal(shown[0].name, 'Sam V.'); assert.equal(shown[0].email, undefined);
    assert.equal((await post(`/api/admin/feedback/${shared.id}/publish`, { published: false }, { Cookie })).status, 200);
    assert.equal((await fetch(base + '/api/feedback').then(r => r.json())).feedback.length, 0);
    assert.equal((await post(`/api/admin/feedback/${first}/delete`, {}, { Cookie })).status, 200);
    assert.equal((await post(`/api/admin/feedback/${first}/delete`, {}, { Cookie })).status, 404);

    for (let i = 0; i < 10; i++) await post('/api/feedback', good);
    assert.equal((await post('/api/feedback', good)).status, 429);
  } finally { await new Promise(r => server.close(r)); await db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('feedback tables from before the publish option gain the new columns', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const dir = mkdtempSync(join(tmpdir(), 'hem-feedback-old-'));
  const old = new DatabaseSync(join(dir, 'portal.sqlite'));
  old.exec("CREATE TABLE feedback(id INTEGER PRIMARY KEY, name TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', email TEXT NOT NULL, rating INTEGER NOT NULL, comments TEXT NOT NULL, created_at TEXT NOT NULL); INSERT INTO feedback(name,email,rating,comments,created_at) VALUES('A','a@b.co',4,'ok','2026-01-01')");
  old.close();
  const db = openDatabase(dir);
  try { assert.deepEqual({ ...db.prepare('SELECT allow_public,published FROM feedback').get() }, { allow_public: 0, published: 0 }); }
  finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
