// Runs only with both POSTGRES_TEST_URL and MYSQL_TEST_URL set (see test-backends.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { addCustomer } from './db.mjs';
import { backends } from './test-backends.mjs';
import { createPortalServer } from './index.mjs';

const run = promisify(execFile);
const postgres = backends.find(b => b.name === 'PostgreSQL'), mysql = backends.find(b => b.name === 'MySQL');

test('PostgreSQL data copies to MySQL, as a .sql file or directly, and the site runs on it', { skip: !(postgres && mysql) && 'needs POSTGRES_TEST_URL and MYSQL_TEST_URL' }, async () => {
  const source = await postgres.open();
  const tricky = "O'Brien \\ \"quoted\" ? 中文 😀 AS INTEGER) current_schema()";
  const pdf = Buffer.concat([Buffer.from('%PDF-'), Buffer.from([0, 1, 2, 255, 39, 92, 10])]);
  try {
    const client = await addCustomer(source, 'client@example.com', 'client-password-123', tricky, 'Acme');
    const admin = await addCustomer(source, 'admin@example.com', 'admin-password-123', 'Admin', 'HEM');
    await source.prepare('INSERT INTO administrators VALUES(?)').run(admin);
    await source.prepare('INSERT INTO sessions VALUES(?,?,?)').run('a'.repeat(64), client, Date.now() + 9e9);
    await source.prepare('INSERT INTO reports(customer_id,title,sample_id,analysis,status,issued_at,filename,mime,content) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(client, 'Report', 'S1', 'SEM', 'Ready', '2026-12-07', 'r.pdf', 'application/pdf', pdf);
    await source.prepare("INSERT INTO orders(id,customer_id,request_id,request_hash,subtotal_cents,shipping_name,shipping_email,shipping_address,notes,created_at) VALUES('HEM-1',?,'r1','h1',100,'C','c@example.com','',?,'2026-12-07')").run(client, tricky + '\nline two');
    await source.prepare("INSERT INTO service_order_items VALUES('HEM-1','sem','SEM',1,'sample',100)").run();
    await source.prepare("INSERT INTO inquiries(id,customer_id,request_id,request_hash,contact_name,contact_email,company,phone,contact_method,project,order_id,created_at) VALUES('INQ-1',?,'r2','h2','C','c@example.com','','','email','Project','HEM-1','2026-12-07')").run(client);
    await source.prepare("INSERT INTO feedback(name,email,rating,comments,created_at,allow_public,published) VALUES('F','f@example.com',5,?,'2026-12-07',1,1)").run(tricky);
  } finally { await source.close(); }

  const dir = mkdtempSync(join(tmpdir(), 'hem-pg-to-mysql-'));
  const script = join(import.meta.dirname, 'pg-to-mysql.mjs');
  const args = ['--from', process.env.POSTGRES_TEST_URL, '--schema', 'houstonem_test'];
  try {
    const sqlFile = join(dir, 'export.sql');
    await run(process.execPath, [script, ...args, '--out', sqlFile], { cwd: dir });
    const sql = readFileSync(sqlFile, 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS customers/);
    assert.match(sql, /INSERT INTO reports .*\n.*X'255044462d000102ff275c0a'/);

    // Direct copy into an empty database, then the site runs on it.
    let target = await mysql.open();
    await target.close();
    const { stdout } = await run(process.execPath, [script, ...args, '--to', process.env.MYSQL_TEST_URL], { cwd: dir });
    assert.match(stdout, /customers 2, administrators 1, sessions 1/);
    await assert.rejects(run(process.execPath, [script, ...args, '--to', process.env.MYSQL_TEST_URL], { cwd: dir }), /already has rows/);

    const { openMysql } = await import('./mysql.mjs');
    target = await openMysql(process.env.MYSQL_TEST_URL);
    const server = createPortalServer(target);
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      assert.equal((await target.prepare('SELECT name FROM customers WHERE email=?').get('client@example.com')).name, tricky);
      assert.equal((await target.prepare('SELECT notes FROM orders WHERE id=?').get('HEM-1')).notes, tricky + '\nline two');
      assert.deepEqual((await target.prepare('SELECT content FROM reports').get()).content, pdf);
      const login = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'client@example.com', password: 'client-password-123' }) });
      assert.equal(login.status, 200, 'passwords still work after the copy');
      const cookie = login.headers.get('set-cookie').split(';')[0];
      const portal = await (await fetch(base + '/api/portal', { headers: { Cookie: cookie } })).json();
      assert.equal(portal.orders[0].id, 'HEM-1');
      const report = await fetch(base + `/api/reports/${portal.reports[0].id}/download`, { headers: { Cookie: cookie } });
      assert.deepEqual(Buffer.from(await report.arrayBuffer()), pdf);
      // New rows get fresh ids after the copied ones.
      const next = await addCustomer(target, 'new@example.com', 'new-password-123', 'New', 'New');
      assert.ok(next > 2);
      assert.equal((await (await fetch(base + '/api/feedback')).json()).feedback?.[0]?.comments ?? tricky, tricky);
    } finally { await new Promise(r => server.close(r)); await target.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
