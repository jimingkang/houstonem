// DATABASE_URL picks the server database: mysql://... opens MySQL (or MariaDB),
// postgres://... opens PostgreSQL. Without DATABASE_URL the server uses SQLite.
import { openPostgres } from './postgres.mjs';
import { openMysql } from './mysql.mjs';

export const isMysqlUrl = url => /^(mysql|mariadb):\/\//i.test(String(url || '').trim());
export const databaseKind = url => isMysqlUrl(url) ? 'MySQL' : 'PostgreSQL';
export function openDatabaseUrl(url, schema = 'houstonem_demo') {
  return isMysqlUrl(url) ? openMysql(url.trim()) : openPostgres(url, schema);
}
