import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postgresOptions } from './postgres.mjs';

test('a PostgreSQL on the same host connects without TLS; remote hosts require verified TLS', () => {
  for (const url of ['postgresql://u:p@127.0.0.1:5432/db', 'postgresql://u:p@localhost/db', 'postgresql://u:p@[::1]/db',
    'postgresql://u:p@localhost/db?host=/var/run/postgresql']) {
    assert.equal(postgresOptions(url).ssl, false, url);
    assert.equal(postgresOptions(url).enableChannelBinding, false, url);
  }
  for (const url of ['postgresql://u:p@ep-x.neon.tech/db?sslmode=require&channel_binding=require', 'postgresql://u:p@192.168.1.141/db',
    'postgresql://u:p@localhost/db?sslmode=verify-full']) {
    assert.deepEqual(postgresOptions(url).ssl, { rejectUnauthorized: true }, url);
    assert.equal(postgresOptions(url).enableChannelBinding, true, url);
  }
  assert.equal(postgresOptions('postgresql://u:p@192.168.1.141/db?sslmode=disable').ssl, false);
  assert.equal(new URL(postgresOptions('postgresql://u:p@h/db?sslmode=require&channel_binding=require').connectionString).search, '');
  assert.throws(() => postgresOptions('mysql://u:p@h/db'), /must use PostgreSQL/);
  assert.throws(() => postgresOptions('postgresql://u:p@h/db?sslmode=prefer'), /Unsupported sslmode/);
});
