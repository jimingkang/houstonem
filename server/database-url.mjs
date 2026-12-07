// The server database comes from DATABASE_URL: mysql://... opens MySQL (or MariaDB),
// postgres://... opens PostgreSQL. Hosting panels that give separate settings
// (GoDaddy: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD) work too: without
// DATABASE_URL, those build a MySQL connection. Without either, the server uses SQLite.
import { openPostgres } from './postgres.mjs';
import { openMysql } from './mysql.mjs';

export const isMysqlUrl = url => /^(mysql|mariadb):\/\//i.test(String(url || '').trim());
export const databaseKind = url => isMysqlUrl(url) ? 'MySQL' : 'PostgreSQL';

/** DATABASE_URL if set, else a mysql:// URL built from DB_* variables, else ''. */
export function databaseUrl(env = process.env) {
  const url = env.DATABASE_URL?.trim();
  if (url) return url;
  const name = env.DB_NAME?.trim() || env.DB_DATABASE?.trim();
  if (!name) return '';
  const user = env.DB_USER?.trim() || env.DB_USERNAME?.trim();
  if (!user) throw new Error('DB_NAME is set but DB_USER is not.');
  // The password is used exactly as given (not trimmed): any character is allowed.
  const password = env.DB_PASSWORD ?? env.DB_PASS ?? '';
  let host = env.DB_HOST?.trim() || 'localhost';
  let port = env.DB_PORT?.trim() || '';
  const hostPort = /^([^:\[\]]+):(\d+)$/.exec(host); // DB_HOST=localhost:3306
  if (hostPort) { host = hostPort[1]; port ||= hostPort[2]; }
  if (port && !/^\d{1,5}$/.test(port)) throw new Error('DB_PORT must be a port number.');
  if (host.includes(':') && !host.startsWith('[')) host = `[${host}]`; // IPv6
  const enc = encodeURIComponent;
  // DB_SSL=false allows a remote server without TLS (some shared hosts offer none); DB_SSL=true forces TLS.
  const ssl = env.DB_SSL?.trim().toLowerCase();
  if (ssl && !['true', 'false'].includes(ssl)) throw new Error('DB_SSL must be true or false.');
  return `mysql://${enc(user)}:${enc(password)}@${host}:${port || 3306}/${enc(name)}${ssl ? '?ssl=' + ssl : ''}`;
}

export function openDatabaseUrl(url, schema = 'houstonem_demo') {
  return isMysqlUrl(url) ? openMysql(url.trim()) : openPostgres(url, schema);
}
