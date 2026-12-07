import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mysqlOptions, translateSql, MYSQL_TABLES } from './mysql.mjs';
import { isMysqlUrl } from './database-url.mjs';
import { PORTAL_SCHEMA } from './db.mjs';
import { ORDER_SCHEMA } from './orders.mjs';
import { FEEDBACK_SCHEMA } from './feedback.mjs';

test('the server SQL is rewritten for MySQL', () => {
  assert.deepEqual(translateSql('INSERT INTO feedback(name,rating) VALUES(?,?) RETURNING id'),
    { text: 'INSERT INTO feedback(name,rating) VALUES(?,?)', returning: true, ignoreDuplicate: false, idIndex: -1 });
  const insert = translateSql(`INSERT INTO orders(id,customer_id) VALUES(?,?) ON CONFLICT(customer_id,request_id) DO NOTHING RETURNING id`);
  assert.equal(insert.text, 'INSERT INTO orders(id,customer_id) VALUES(?,?)');
  assert.equal(insert.ignoreDuplicate, true);
  assert.equal(insert.idIndex, 0, 'a text id is read back from the inserted values');
  assert.equal(translateSql('SELECT CAST(count(*) AS INTEGER) AS total, CAST(NULL AS TEXT) AS unit').text, 'SELECT CAST(count(*) AS SIGNED) AS total, CAST(NULL AS CHAR) AS unit');
  assert.match(translateSql("SELECT 1 FROM information_schema.tables WHERE table_schema=current_schema()").text, /table_schema=DATABASE\(\)/);
  assert.throws(() => translateSql('INSERT INTO t(a) VALUES(?) ON CONFLICT(a) DO UPDATE SET a=1'), /only ON CONFLICT/);
});

test('MySQL on the same host connects without TLS; remote hosts require verified TLS', () => {
  const local = mysqlOptions('mysql://cp_user:p%40ss@localhost:3306/cp_houstonem');
  assert.deepEqual({ ...local }, { host: 'localhost', port: 3306, socketPath: undefined, user: 'cp_user', password: 'p@ss', database: 'cp_houstonem', ssl: undefined, allowPublicKeyRetrieval: true });
  const remote = mysqlOptions('mysql://u:p@db.example.com/houstonem');
  assert.deepEqual(remote.ssl, { rejectUnauthorized: true });
  assert.equal(remote.allowPublicKeyRetrieval, false);
  assert.equal(mysqlOptions('mysql://u:p@db.example.com/houstonem?ssl=false').ssl, undefined);
  assert.equal(mysqlOptions('mysql://u:p@localhost/db?socket=/var/lib/mysql/mysql.sock').socketPath, '/var/lib/mysql/mysql.sock');
  assert.throws(() => mysqlOptions('mysql://u:p@localhost:3306/'), /must name the database/);
  assert.throws(() => mysqlOptions('postgres://u:p@localhost/db'), /must use MySQL/);
  assert.ok(isMysqlUrl(' mysql://u:p@localhost/db') && !isMysqlUrl('postgres://u:p@localhost/db') && !isMysqlUrl(undefined));
});

test('MySQL has every table and column the SQLite schema has', () => {
  // Column names are the lowercase first word of each top-level definition; keys and checks are uppercase.
  const names = body => body.split(/,(?![^(]*\))/).map(part => part.trim().split(/[\s(]/)[0]).filter(name => /^[a-z_]+$/.test(name)).sort();
  const sqlite = {};
  for (const m of (PORTAL_SCHEMA + ORDER_SCHEMA + FEEDBACK_SCHEMA).matchAll(/CREATE TABLE IF NOT EXISTS (\w+)\s*\(([\s\S]*?)\);/g)) sqlite[m[1]] = names(m[2]);
  const mysql = Object.fromEntries(MYSQL_TABLES.map(([name, body]) => [name, names(body)]));
  assert.deepEqual(mysql, sqlite);
});

test('without DATABASE_URL, the DB_* variables from the hosting panel build the MySQL connection', async () => {
  const { databaseUrl } = await import('./database-url.mjs');
  const password = ` p@ss:w/o?r#d%20 'q"\\&+=!*()~中 `;
  const env = { DB_HOST: 'localhost', DB_PORT: '3306', DB_NAME: 'cp_houstonem', DB_USER: 'cp_hem', DB_PASSWORD: password };
  const options = mysqlOptions(databaseUrl(env));
  assert.deepEqual([options.host, options.port, options.database, options.user, options.password], ['localhost', 3306, 'cp_houstonem', 'cp_hem', password]);
  assert.equal(options.ssl, undefined, 'a local database needs no TLS');
  assert.equal(mysqlOptions(databaseUrl({ ...env, DB_PASSWORD: undefined, DB_PASS: 'other#1' })).password, 'other#1', 'DB_PASS works too');
  assert.equal(mysqlOptions(databaseUrl({ DB_NAME: 'n', DB_USER: 'u', DB_PASSWORD: 'p' })).port, 3306, 'host and port default to localhost:3306');
  assert.equal(mysqlOptions(databaseUrl({ ...env, DB_HOST: '127.0.0.1:3307', DB_PORT: '' })).port, 3307);
  assert.equal(databaseUrl({ ...env, DATABASE_URL: 'postgres://u:p@localhost/db' }), 'postgres://u:p@localhost/db', 'DATABASE_URL wins');
  assert.equal(databaseUrl({}), '', 'nothing set: SQLite');
  assert.deepEqual(mysqlOptions(databaseUrl({ ...env, DB_HOST: 'db.example.com' })).ssl, { rejectUnauthorized: true }, 'remote: TLS by default');
  assert.equal(mysqlOptions(databaseUrl({ ...env, DB_HOST: 'db.example.com', DB_SSL: 'false' })).ssl, undefined);
  assert.throws(() => databaseUrl({ DB_NAME: 'n' }), /DB_USER/);
  assert.throws(() => databaseUrl({ ...env, DB_PORT: 'abc' }), /port number/);
});
