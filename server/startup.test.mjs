import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { databaseInfo } from './database-url.mjs';

const run = promisify(execFile);

test('in production the server refuses to start without a database setting', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'hem-startup-')); // no .env.local here
  const env = { PATH: process.env.PATH, HOME: cwd, NODE_ENV: 'production', PORT: '0', HOST: '127.0.0.1' };
  try {
    const failed = await run(process.execPath, [join(import.meta.dirname, 'index.mjs')], { cwd, env }).then(() => null, error => error);
    assert.ok(failed, 'startup must fail');
    assert.equal(failed.code, 1);
    assert.match(failed.stderr, /no database is configured.*DB_HOST.*ALLOW_SQLITE=1/s);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('the database description names host and database, never the password', () => {
  const mysql = databaseInfo('mysql://cp_hem:s%40cret@localhost:3306/cp_houstonem');
  assert.equal(mysql.label, 'MySQL database "cp_houstonem" on localhost:3306 (user cp_hem)');
  assert.ok(!JSON.stringify(mysql).includes('s@cret') && !JSON.stringify(mysql).includes('s%40cret'));
  const pg = databaseInfo('postgres://u:secret@db.example.com/hem', 'houstonem_demo');
  assert.equal(pg.label, 'PostgreSQL database "hem", schema "houstonem_demo" on db.example.com:5432 (user u)');
  assert.ok(!JSON.stringify(pg).includes('secret'));
});
