// Creates the portal tables in PostgreSQL or MySQL (safe to run any number of times).
// The API server runs the same CREATE TABLE IF NOT EXISTS statements on startup;
// this script lets you do it on its own and see the result.
//   npm run db:init
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { databaseKind, databaseUrl, isMysqlUrl, openDatabaseUrl } from './database-url.mjs';
import { seedPostgresDemo } from './seed-postgres.mjs';

if (existsSync('.env.local')) {
  const text = readFileSync('.env.local', 'utf8');
  if (/^\s*(postgres(ql)?|mysql):\/\//m.test(text)) {
    console.error('.env.local has a line that starts with postgres:// or mysql://. Write it as DATABASE_URL=...');
    process.exit(1);
  }
  for (const [key, value] of Object.entries(parseEnv(text))) if (!process.env[key]?.trim()) process.env[key] = value;
}
let url;
try { url = databaseUrl(); } catch (error) { console.error(error.message); process.exit(1); }
if (!url) { console.error('No database is set. Add DATABASE_URL=postgres://user:pass@localhost:5432/db or DATABASE_URL=mysql://user:pass@localhost:3306/db to .env.local, or set DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD.'); process.exit(1); }
const schema = process.env.DATABASE_SCHEMA || 'houstonem_demo';
let db;
try {
  db = await openDatabaseUrl(url, schema);
  if (process.env.DATABASE_SEED_DEMO === '1') { await seedPostgresDemo(db, schema); console.log('Demo accounts ready: test/test (client) and admin (administrator, with the administrator password).'); }
  const tables = isMysqlUrl(url)
    ? await db.prepare('SELECT table_name AS table_name FROM information_schema.tables WHERE table_schema=DATABASE() ORDER BY table_name').all()
    : await db.prepare('SELECT table_name FROM information_schema.tables WHERE table_schema=? ORDER BY table_name').all(schema);
  const where = isMysqlUrl(url) ? 'MySQL database' : `Schema "${schema}"`;
  console.log(`${databaseKind(url)}: ${where} has ${tables.length} tables/views: ${tables.map(t => t.table_name).join(', ')}`);
} catch (error) {
  console.error('Database initialization failed:', error.message || error.code || error.name);
  process.exitCode = 1;
} finally { await db?.close(); }
