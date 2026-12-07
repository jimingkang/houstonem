// Copies the site's data from PostgreSQL to MySQL.
//
// Write a .sql file to import in phpMyAdmin (cPanel > phpMyAdmin > Import):
//   npm run db:export-mysql -- --out houstonem-mysql.sql
// Or copy straight into a MySQL database you can reach:
//   npm run db:export-mysql -- --to mysql://user:password@host:3306/database
//
// The PostgreSQL source is --from <url>, or DATABASE_URL (environment or .env.local)
// when that is a postgres:// URL. --schema picks the schema (default houstonem_demo,
// or DATABASE_SCHEMA). The .sql file creates any missing tables, then inserts every
// row; import it into an empty database. --to refuses a database that already has rows.
import { createWriteStream, existsSync, readFileSync } from 'node:fs';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { parseArgs, parseEnv } from 'node:util';
import { MYSQL_DDL, MYSQL_TABLES, MYSQL_USERS_VIEW, mysqlOptions, openMysql } from './mysql.mjs';
import { postgresOptions } from './postgres.mjs';

const TABLES = MYSQL_TABLES.map(([name]) => name);
const BATCH_BYTES = 512 * 1024;

/** Reads every portal table from PostgreSQL and yields MySQL INSERT statements. */
export async function* mysqlInserts(client, schema, counts = {}) {
  const { escape } = (await import('mysql2')).default;
  for (const table of TABLES) {
    const exists = (await client.query('SELECT to_regclass($1) AS relation', [`"${schema}".${table}`])).rows[0].relation;
    if (!exists) continue;
    const { rows, fields } = await client.query(`SELECT * FROM "${schema}".${table} ORDER BY 1`);
    counts[table] = rows.length;
    if (!rows.length) continue;
    const head = `INSERT INTO ${table} (${fields.map(f => f.name).join(',')}) VALUES\n`;
    let values = [], size = 0;
    for (const row of rows) {
      const tuple = '(' + fields.map(f => escape(row[f.name])).join(',') + ')';
      if (values.length && size + tuple.length > BATCH_BYTES) { yield head + values.join(',\n') + ';'; values = []; size = 0; }
      values.push(tuple); size += tuple.length;
    }
    yield head + values.join(',\n') + ';';
  }
}

async function main() {
  if (existsSync('.env.local')) {
    for (const [key, value] of Object.entries(parseEnv(readFileSync('.env.local', 'utf8')))) if (!process.env[key]?.trim()) process.env[key] = value;
  }
  const { values: args } = parseArgs({ options: { from: { type: 'string' }, schema: { type: 'string' }, out: { type: 'string' }, to: { type: 'string' } } });
  const from = args.from || (/^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || '') ? process.env.DATABASE_URL : '');
  const schema = args.schema || process.env.DATABASE_SCHEMA || 'houstonem_demo';
  if (!from) throw new Error('Give the PostgreSQL database with --from postgres://user:password@localhost:5432/db (or DATABASE_URL in .env.local).');
  if (!args.out === !args.to) throw new Error('Give either --out file.sql or --to mysql://user:password@host:3306/database.');
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(schema)) throw new Error('Invalid PostgreSQL schema name.');

  const { default: pg } = await import('pg');
  const client = new pg.Client(postgresOptions(from));
  await client.connect();
  const counts = {};
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'); // one consistent snapshot
    if (args.out) {
      const file = createWriteStream(args.out);
      const write = async text => { if (!file.write(text + '\n')) await once(file, 'drain'); };
      await write(`-- Houston EM data exported from PostgreSQL schema "${schema}" on ${new Date().toISOString()}`);
      await write('-- Import into an empty MySQL database (cPanel > phpMyAdmin > Import).');
      await write('SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n');
      for (const statement of MYSQL_DDL) await write(statement + ';\n');
      for await (const statement of mysqlInserts(client, schema, counts)) await write(statement);
      await write('\nSET FOREIGN_KEY_CHECKS=1;');
      // Last, so a database user without the CREATE VIEW privilege still gets every row.
      await write('\n' + MYSQL_USERS_VIEW + ';');
      file.end(); await once(file, 'finish');
    } else {
      await (await openMysql(args.to)).close(); // creates the tables
      // Rows go in as written, through a plain connection: no SQL rewriting.
      const mysql = await import('mysql2/promise');
      const target = await mysql.createConnection({ ...mysqlOptions(args.to), charset: 'utf8mb4' });
      try {
        for (const table of TABLES) {
          const [found] = await target.query(`SELECT 1 FROM ${table} LIMIT 1`);
          if (found.length) throw new Error(`The MySQL table ${table} already has rows. Copy into an empty database.`);
        }
        await target.query('SET FOREIGN_KEY_CHECKS=0');
        await target.query('START TRANSACTION');
        try {
          for await (const statement of mysqlInserts(client, schema, counts)) await target.query(statement);
          await target.query('COMMIT');
        } catch (error) { await target.query('ROLLBACK').catch(() => {}); throw error; }
      } finally { await target.end(); }
    }
    await client.query('COMMIT');
  } finally { await client.end(); }
  const summary = Object.entries(counts).map(([table, n]) => `${table} ${n}`).join(', ');
  console.log(`Copied from PostgreSQL schema "${schema}" ${args.out ? 'to ' + args.out : 'to MySQL'}: ${summary || 'no tables found'}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error('Export failed:', error.message || error.code || error.name); process.exitCode = 1; });
}
