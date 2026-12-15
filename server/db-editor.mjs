// Database editor for administrators: lists the site's tables and lets staff view,
// search, edit, add and delete rows from the admin area (/admin/db). It works the
// same on SQLite, PostgreSQL and MySQL.
//
// Only the tables and columns described below can be reached: table and column
// names never come from the request, and every value is a bound parameter.
// Password salts and hashes are never sent to the browser and cannot be edited;
// "Reset password" stores a new scrypt hash the same way sign-up does.
// File contents (BLOB columns) are shown only as a size and cannot be edited here.
import { randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { InputError, readBody } from './admin-actions.mjs';
import { transaction } from './transactions.mjs';
import { INQUIRY_EMAIL } from './service-orders.mjs';

const derive = promisify(scrypt);
const PAGE_SIZE = 25;
const MAX_TEXT = 100_000;

// Column options: pk (part of the primary key), auto (generated id: leave blank when adding),
// nullable, fallback (the column has a database default: blank on insert uses it),
// now (blank on insert stores the current time), secret (never shown or edited),
// blob (file content: size shown only).
const int = (name, options = {}) => ({ name, type: 'integer', ...options });
const text = (name, options = {}) => ({ name, type: 'text', ...options });
const blob = (name, options = {}) => ({ name, type: 'blob', ...options });

export const EDITABLE_TABLES = {
  customers: [int('id', { pk: true, auto: true }), text('email'), text('name'), text('company'), text('salt', { secret: true }), text('password_hash', { secret: true })],
  administrators: [int('customer_id', { pk: true })],
  sessions: [text('token_hash', { pk: true }), int('customer_id'), int('expires')],
  subscriptions: [int('id', { pk: true, auto: true }), int('customer_id'), text('service'), text('plan'), text('status'), text('renewal_date', { nullable: true })],
  reports: [int('id', { pk: true, auto: true }), int('customer_id'), text('title'), text('sample_id'), text('analysis'), text('status'),
    text('issued_at', { nullable: true }), text('filename', { nullable: true }), text('mime', { nullable: true }), blob('content', { nullable: true }), int('folder_id', { nullable: true }), int('size', { nullable: true })],
  report_folders: [int('id', { pk: true, auto: true }), int('customer_id'), int('parent_id', { nullable: true }), text('name'), text('created_at', { now: true })],
  products: [text('id', { pk: true }), text('sku'), text('name'), text('category'), text('description'), text('unit'), int('price_cents'), int('stock'),
    text('illustration'), int('demo', { fallback: true }), int('active', { fallback: true })],
  orders: [text('id', { pk: true }), int('customer_id'), text('request_id'), text('request_hash'), text('status', { fallback: true }), int('subtotal_cents'),
    text('currency', { fallback: true }), text('shipping_name'), text('shipping_email'), text('shipping_address'), text('notes'), text('created_at', { now: true })],
  order_items: [text('order_id', { pk: true }), text('product_id', { pk: true }), text('name'), text('sku'), int('quantity'), int('price_cents'), int('demo')],
  service_order_items: [text('order_id', { pk: true }), text('service_slug'), text('name'), int('quantity'), text('unit'), int('price_cents')],
  order_files: [int('id', { pk: true, auto: true }), text('order_id'), text('uploaded_by'), text('filename'), text('mime'), int('size'), blob('content'), text('created_at', { now: true })],
  inquiries: [text('id', { pk: true }), int('customer_id'), text('request_id'), text('request_hash'), text('contact_name'), text('contact_email'), text('company'),
    text('phone'), text('contact_method'), text('project'), text('status', { fallback: true }), text('order_id', { nullable: true }), text('created_at', { now: true })],
  inquiry_files: [int('id', { pk: true, auto: true }), text('inquiry_id'), text('filename'), text('mime'), int('size'), blob('content'), text('created_at', { now: true })],
  feedback: [int('id', { pk: true, auto: true }), text('name'), text('company', { fallback: true }), text('email'), int('rating'), text('comments'),
    text('created_at', { now: true }), int('allow_public', { fallback: true }), int('published', { fallback: true })],
};

const q = name => `"${name}"`; // Names come only from EDITABLE_TABLES above.
const editable = column => !column.secret && column.type !== 'blob';
// Rows with a required file (order_files) are added only through the order pages.
const canInsert = columns => !columns.some(column => column.type === 'blob' && !column.nullable);

function describe(table) {
  const columns = EDITABLE_TABLES[table];
  return {
    name: table,
    canInsert: canInsert(columns),
    needsPassword: table === 'customers',
    columns: columns.map(({ name, type, pk = false, auto = false, nullable = false, fallback = false, now = false, secret = false }) =>
      ({ name, type, primaryKey: pk, auto, nullable, hasDefault: fallback || now, secret, editable: !secret && type !== 'blob' && !pk })),
  };
}

/** Turns one submitted value into what the column stores, or throws a 400. */
function coerce(column, value, inserting) {
  if (value === null || value === undefined || value === '') {
    if (inserting && (column.auto || column.fallback)) return undefined; // the database fills it in
    if (inserting && column.now) return new Date().toISOString();
    if (column.nullable) return null;
    if (column.type === 'text' && value === '') return '';
    throw new InputError(400, `Enter a value for ${column.name}.`);
  }
  if (column.type === 'integer') {
    const raw = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
    const number = Number(raw);
    if (!/^-?\d{1,16}$/.test(raw) || !Number.isSafeInteger(number)) throw new InputError(400, `${column.name} must be a whole number.`);
    return number;
  }
  if (typeof value !== 'string' && typeof value !== 'number') throw new InputError(400, `Invalid value for ${column.name}.`);
  const result = String(value);
  if (result.length > MAX_TEXT) throw new InputError(400, `${column.name} is too long.`);
  return result;
}

function keyOf(table, key) {
  if (!key || typeof key !== 'object') throw new InputError(400, 'Missing row key.');
  const columns = EDITABLE_TABLES[table].filter(column => column.pk);
  return { where: columns.map(column => q(column.name) + '=?').join(' AND '), values: columns.map(column => {
    const value = coerce({ ...column, nullable: false, auto: false }, key[column.name], false);
    if (value === '') throw new InputError(400, 'Missing row key.');
    return value;
  }) };
}

async function readJson(req) {
  const bytes = await readBody(req, 1024 * 1024);
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { throw new InputError(400, 'Invalid JSON.'); }
}

async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 256) throw new InputError(400, 'Choose a password of 8 to 256 characters.');
  const salt = randomBytes(16).toString('hex');
  return { salt, password_hash: (await derive(password, salt, 64)).toString('hex') };
}

// Constraint failures (duplicate key, missing related row, rows that still refer to
// this one, failed CHECK) come back as a 409 with the database's own explanation.
function constraintError(error) {
  const code = String(error?.code ?? '');
  const message = String(error?.message ?? '');
  const sqlite = code === 'ERR_SQLITE_ERROR' && /constraint|NOT NULL|datatype mismatch/i.test(message);
  const postgres = /^23/.test(code) || code === '22001' || code === '22P02' || code === '22003';
  const mysql = [1048, 1062, 1216, 1217, 1264, 1265, 1292, 1364, 1366, 1406, 1451, 1452, 3819, 4025].includes(error?.errno);
  return sqlite || postgres || mysql ? message.replace(/\s+/g, ' ').slice(0, 300) : null;
}

const tablesPath = /^\/api\/admin\/db\/tables$/;
const accountsPath = /^\/api\/admin\/db\/accounts(?:\/(create)|\/(\d{1,15})\/(update|password|admin|delete))?$/;
const tablePath = /^\/api\/admin\/db\/tables\/([a-z_]{1,40})(?:\/(insert|update|delete|password))?$/;
export const isDbEditorPath = path => path.startsWith('/api/admin/db/');

export async function serveDbEditor(req, json, db, user, url) {
  try {
    if (tablesPath.test(url.pathname) && req.method === 'GET') {
      const tables = [];
      for (const name of Object.keys(EDITABLE_TABLES)) {
        const { total } = await db.prepare(`SELECT CAST(count(*) AS INTEGER) AS total FROM ${q(name)}`).get();
        tables.push({ name, rows: Number(total) });
      }
      return json(200, { tables });
    }
    const account = accountsPath.exec(url.pathname);
    if (account) return await serveAccounts(req, json, db, user, url, account);
    const match = tablePath.exec(url.pathname);
    const table = match && Object.hasOwn(EDITABLE_TABLES, match[1]) ? match[1] : null;
    if (!table) return json(404, { error: 'Unknown table.' });
    const columns = EDITABLE_TABLES[table];
    const action = match[2];

    if (!action) {
      if (req.method !== 'GET') return json(405, { error: 'Method not allowed.' });
      return json(200, await listRows(db, table, columns, url.searchParams));
    }
    if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
    const body = await readJson(req);
    try {
      if (action === 'insert') return await insertRow(json, db, table, columns, body);
      if (action === 'update') return await updateRow(json, db, table, columns, body);
      if (action === 'delete') return await deleteRow(json, db, table, body, user);
      if (action === 'password' && table === 'customers') return await resetPassword(json, db, body, user);
      return json(404, { error: 'Not found.' });
    } catch (error) {
      const reason = constraintError(error);
      if (reason) return json(409, { error: 'The database refused this change: ' + reason });
      throw error;
    }
  } catch (error) {
    if (error instanceof InputError) return json(error.status, { error: error.message });
    throw error;
  }
}

async function listRows(db, table, columns, params) {
  const requested = Number(params.get('page') || '1');
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 1_000_000) : 1;
  const searchable = columns.filter(editable);
  const term = (params.get('q') || '').trim().slice(0, 120).toLowerCase();
  const pattern = '%' + term.replace(/[!%_]/g, ch => '!' + ch) + '%';
  const where = term ? 'WHERE ' + searchable.map(column => `lower(COALESCE(CAST(${q(column.name)} AS TEXT),'')) LIKE ? ESCAPE '!'`).join(' OR ') : '';
  const bindings = term ? searchable.map(() => pattern) : [];
  const sortColumn = columns.find(column => column.name === params.get('sort') && editable(column)) || null;
  const direction = params.get('dir') === 'asc' ? 'ASC' : 'DESC';
  const keys = columns.filter(column => column.pk).map(column => q(column.name));
  const order = (sortColumn ? [q(sortColumn.name) + ' ' + direction] : []).concat(keys.map(key => key + ' ' + (sortColumn ? 'ASC' : direction))).join(',');
  const select = columns.filter(column => !column.secret)
    .map(column => column.type === 'blob' ? `CAST(length(${q(column.name)}) AS INTEGER) AS ${q(column.name)}` : q(column.name)).join(',');
  const { total } = await db.prepare(`SELECT CAST(count(*) AS INTEGER) AS total FROM ${q(table)} ${where}`).get(...bindings);
  const rows = await db.prepare(`SELECT ${select} FROM ${q(table)} ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...bindings, PAGE_SIZE, (page - 1) * PAGE_SIZE);
  return { table: describe(table), rows, total: Number(total), page, pageSize: PAGE_SIZE, sort: sortColumn?.name ?? null, dir: direction.toLowerCase() };
}

function submittedValues(body) {
  const values = body?.values;
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new InputError(400, 'Missing values.');
  return values;
}

async function insertRow(json, db, table, columns, body) {
  if (!canInsert(columns)) return json(400, { error: 'Rows in this table are added through the site, since they need a file.' });
  const values = submittedValues(body);
  const names = [], bound = [];
  for (const column of columns) {
    if (!editable(column)) continue;
    let value = coerce(column, values[column.name], true);
    if (value === undefined) continue;
    if (table === 'customers' && column.name === 'email') value = value.trim().toLowerCase();
    names.push(column.name); bound.push(value);
  }
  if (table === 'customers') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bound[names.indexOf('email')] ?? '')) return json(400, { error: 'Enter a valid email address.' });
    const secret = await hashPassword(body?.password);
    names.push('salt', 'password_hash'); bound.push(secret.salt, secret.password_hash);
  }
  await db.prepare(`INSERT INTO ${q(table)}(${names.map(q).join(',')}) VALUES(${names.map(() => '?').join(',')})`).run(...bound);
  return json(201, { ok: true });
}

async function updateRow(json, db, table, columns, body) {
  const { where, values: keyValues } = keyOf(table, body?.key);
  const values = submittedValues(body);
  const sets = [], bound = [];
  for (const [name, value] of Object.entries(values)) {
    const column = columns.find(entry => entry.name === name);
    if (!column) return json(400, { error: `Unknown column ${name}.` });
    if (!editable(column) || column.pk) return json(400, { error: `${name} cannot be edited here.` });
    let stored = coerce(column, value, false);
    if (table === 'customers' && name === 'email') {
      stored = stored.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(stored)) return json(400, { error: 'Enter a valid email address.' });
    }
    sets.push(q(name) + '=?'); bound.push(stored);
  }
  if (!sets.length) return json(400, { error: 'Nothing to change.' });
  const result = await db.prepare(`UPDATE ${q(table)} SET ${sets.join(',')} WHERE ${where}`).run(...bound, ...keyValues);
  if (!Number(result?.changes ?? 0)) return json(404, { error: 'Row not found. It may have been changed or deleted.' });
  return json(200, { ok: true });
}

async function deleteRow(json, db, table, body, user) {
  const { where, values } = keyOf(table, body?.key);
  // Keeps the signed-in administrator from locking themselves out.
  if ((table === 'customers' && values[0] === user.id) || (table === 'administrators' && values[0] === user.id)) {
    return json(409, { error: 'You cannot delete your own account or administrator access while signed in with it.' });
  }
  const result = await db.prepare(`DELETE FROM ${q(table)} WHERE ${where}`).run(...values);
  if (!Number(result?.changes ?? 0)) return json(404, { error: 'Row not found. It may already be deleted.' });
  return json(200, { ok: true });
}

async function resetPassword(json, db, body, user) {
  const { values } = keyOf('customers', body?.key);
  const secret = await hashPassword(body?.password);
  const found = await transaction(db, async tx => {
    const result = await tx.prepare('UPDATE customers SET salt=?,password_hash=? WHERE id=?').run(secret.salt, secret.password_hash, values[0]);
    if (!Number(result?.changes ?? 0)) return false;
    // Signs the account out everywhere, except the administrator's own current sessions.
    if (values[0] !== user.id) await tx.prepare('DELETE FROM sessions WHERE customer_id=?').run(values[0]);
    return true;
  });
  if (!found) return json(404, { error: 'Customer not found.' });
  return json(200, { ok: true });
}

// Accounts: the customers table seen as sign-in accounts, with administrator rights.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function accountFields(body, partial) {
  const fields = {};
  for (const [name, max, required] of [['email', 254, true], ['name', 200, true], ['company', 200, false]]) {
    if (partial && body?.[name] === undefined) continue;
    const value = typeof body?.[name] === 'string' ? body[name].trim() : '';
    if ((required && !value) || value.length > max) throw new InputError(400, `Enter ${name === 'email' ? 'an email address' : 'a ' + name} (up to ${max} characters).`);
    fields[name] = name === 'email' ? value.toLowerCase() : value;
  }
  if (fields.email !== undefined && (!EMAIL.test(fields.email) || INQUIRY_EMAIL.test(fields.email))) throw new InputError(400, 'Enter a valid email address.');
  return fields;
}

async function serveAccounts(req, json, db, user, url, match) {
  const [, create, idText, action] = match;
  if (!create && !action) {
    if (req.method !== 'GET') return json(405, { error: 'Method not allowed.' });
    const params = url.searchParams;
    const requested = Number(params.get('page') || '1');
    const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 1_000_000) : 1;
    const pattern = '%' + (params.get('q') || '').trim().slice(0, 120).toLowerCase().replace(/[!%_]/g, ch => '!' + ch) + '%';
    const where = "WHERE lower(c.email || ' ' || c.name || ' ' || c.company || ' ' || CAST(c.id AS TEXT)) LIKE ? ESCAPE '!'";
    const { total } = await db.prepare(`SELECT CAST(count(*) AS INTEGER) AS total FROM customers c ${where}`).get(pattern);
    const rows = await db.prepare(`SELECT c.id,c.email,c.name,c.company,
      CASE WHEN EXISTS(SELECT 1 FROM administrators a WHERE a.customer_id=c.id) THEN 1 ELSE 0 END AS "isAdmin"
      FROM customers c ${where} ORDER BY c.id DESC LIMIT ? OFFSET ?`).all(pattern, PAGE_SIZE, (page - 1) * PAGE_SIZE);
    const accounts = rows.map(row => {
      const quoteOnly = INQUIRY_EMAIL.test(row.email);
      return { id: Number(row.id), email: quoteOnly ? '' : row.email, name: row.name, company: row.company, isAdmin: Boolean(Number(row.isAdmin)), portalAccount: !quoteOnly };
    });
    return json(200, { accounts, total: Number(total), page, pageSize: PAGE_SIZE, you: user.id });
  }
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const body = await readJson(req);
  const id = Number(idText);
  try {
    if (create) {
      const fields = accountFields(body, false);
      const secret = await hashPassword(body?.password);
      const created = await transaction(db, async tx => {
        const row = await tx.prepare('INSERT INTO customers(email,name,company,salt,password_hash) VALUES(?,?,?,?,?) RETURNING id')
          .get(fields.email, fields.name, fields.company, secret.salt, secret.password_hash);
        if (body?.admin === true) await tx.prepare('INSERT INTO administrators(customer_id) VALUES(?)').run(row.id);
        return Number(row.id);
      });
      return json(201, { id: created });
    }
    if (!await db.prepare('SELECT 1 FROM customers WHERE id=?').get(id)) return json(404, { error: 'Account not found.' });
    if (action === 'update') {
      const fields = accountFields(body, true);
      const names = Object.keys(fields);
      if (!names.length) return json(400, { error: 'Nothing to change.' });
      await db.prepare(`UPDATE customers SET ${names.map(name => q(name) + '=?').join(',')} WHERE id=?`).run(...names.map(name => fields[name]), id);
      return json(200, { ok: true });
    }
    if (action === 'password') return await resetPassword(json, db, { key: { id }, password: body?.password }, user);
    if (id === user.id) return json(409, { error: 'You cannot remove your own administrator rights or account while signed in with it.' });
    if (action === 'admin') {
      if (typeof body?.admin !== 'boolean') return json(400, { error: 'Choose whether the account is an administrator.' });
      if (body.admin) await db.prepare('INSERT INTO administrators(customer_id) VALUES(?) ON CONFLICT DO NOTHING').run(id);
      else await db.prepare('DELETE FROM administrators WHERE customer_id=?').run(id);
      return json(200, { isAdmin: body.admin });
    }
    // Delete: sessions and administrator rights go with the account. Accounts that still
    // have orders, inquiries, reports or subscriptions are kept, so records are not lost.
    await transaction(db, async tx => {
      await tx.prepare('DELETE FROM sessions WHERE customer_id=?').run(id);
      await tx.prepare('DELETE FROM administrators WHERE customer_id=?').run(id);
      await tx.prepare('DELETE FROM customers WHERE id=?').run(id);
    });
    return json(200, { deleted: id });
  } catch (error) {
    const reason = constraintError(error);
    if (!reason) throw error;
    if (/unique|duplicate/i.test(reason)) return json(409, { error: 'Another account already uses this email address.' });
    if (action === 'delete') return json(409, { error: 'This account still has orders, inquiries, reports or subscriptions. Delete those first, or keep the account.' });
    return json(409, { error: 'The database refused this change: ' + reason });
  }
}
