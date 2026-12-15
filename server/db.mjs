import { initializeOrders } from './orders.mjs';
import { initializeFeedbackSqlite } from './feedback.mjs';
import { initializeReportFoldersSqlite } from './report-files.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
export const PORTAL_SCHEMA = `    CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS administrators(customer_id INTEGER PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS subscriptions(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), service TEXT NOT NULL, plan TEXT NOT NULL, status TEXT NOT NULL, renewal_date TEXT);
    CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), title TEXT NOT NULL, sample_id TEXT NOT NULL, analysis TEXT NOT NULL, status TEXT NOT NULL, issued_at TEXT, filename TEXT, mime TEXT, content BLOB, folder_id INTEGER, size INTEGER);
    CREATE TABLE IF NOT EXISTS report_chunks(report_id INTEGER NOT NULL, seq INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(report_id,seq));
    CREATE TABLE IF NOT EXISTS report_folders(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), parent_id INTEGER, name TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS report_folders_customer ON report_folders(customer_id);
    CREATE INDEX IF NOT EXISTS reports_customer ON reports(customer_id);
    CREATE INDEX IF NOT EXISTS subscriptions_customer ON subscriptions(customer_id);`;
export function openDatabase(directory = process.env.DATA_DIR || process.env.POCKETBAY_DATA_DIR || resolve('server/data')) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(resolve(directory, 'portal.sqlite'));
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
  db.exec(PORTAL_SCHEMA);
  initializeReportFoldersSqlite(db);
  initializeOrders(db);
  initializeFeedbackSqlite(db);
  return db;
}
export function addCustomer(db, email, password, name, company) {
  const salt = randomBytes(16).toString('hex');
  const result = db.prepare('INSERT INTO customers(email,name,company,salt,password_hash) VALUES(?,?,?,?,?) RETURNING id').get(email.toLowerCase(), name, company, salt, scryptSync(password,salt,64).toString('hex'));
  return result instanceof Promise ? result.then(row => row.id) : result.id;
}
