// Databases the API tests run against. SQLite always; MySQL as well when
// MYSQL_TEST_URL names a disposable test database, and PostgreSQL when
// POSTGRES_TEST_URL is set (it uses the schema houstonem_test). For example
//   MYSQL_TEST_URL=mysql://hem:pass@127.0.0.1:3306/hem_test npm run test:api:all
// Every MySQL test drops all tables in that database first; every PostgreSQL
// test drops the houstonem_test schema. Run the files one at a time
// (--test-concurrency=1, as test:api:all does) since they share the database.
import { openDatabase } from './db.mjs';
import { openMysql, MYSQL_TABLES } from './mysql.mjs';
import { openPostgres, postgresOptions } from './postgres.mjs';

async function freshMysql(url) {
  const mysql = await import('mysql2/promise');
  const { mysqlOptions } = await import('./mysql.mjs');
  const connection = await mysql.createConnection(mysqlOptions(url));
  try {
    await connection.query('DROP VIEW IF EXISTS users');
    await connection.query('SET FOREIGN_KEY_CHECKS=0');
    for (const [name] of [...MYSQL_TABLES].reverse()) await connection.query(`DROP TABLE IF EXISTS ${name}`);
    await connection.query('SET FOREIGN_KEY_CHECKS=1');
  } finally { await connection.end(); }
  return openMysql(url);
}

async function freshPostgres(url) {
  const { default: pg } = await import('pg');
  const client = new pg.Client(postgresOptions(url));
  await client.connect();
  try { await client.query('DROP SCHEMA IF EXISTS houstonem_test CASCADE'); } finally { await client.end(); }
  return openPostgres(url, 'houstonem_test');
}

export const backends = [{ name: 'SQLite', open: dir => openDatabase(dir) }];
if (process.env.MYSQL_TEST_URL) backends.push({ name: 'MySQL', open: () => freshMysql(process.env.MYSQL_TEST_URL) });
if (process.env.POSTGRES_TEST_URL) backends.push({ name: 'PostgreSQL', open: () => freshPostgres(process.env.POSTGRES_TEST_URL) });
