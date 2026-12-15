// Report files for each client, kept in folders the lab names after a service or project
// (like a shared file drive). Files are rows of the reports table, so reports uploaded
// before folders existed still appear, at the top level (folder_id NULL).
// Administrators create, rename, move and delete folders and files; a client only lists
// and downloads their own.
import { TYPES } from './order-files.mjs';
import { InputError, readBody } from './admin-actions.mjs';
import { transaction } from './transactions.mjs';
import { MAX_ZIP_BYTES, writeZip } from './zip.mjs';

export const REPORT_FOLDER_POSTGRES_COLUMNS = 'ALTER TABLE reports ADD COLUMN IF NOT EXISTS folder_id INTEGER;';
export function initializeReportFoldersSqlite(db) {
  const columns = new Set(db.prepare('PRAGMA table_info(reports)').all().map(c => c.name));
  if (!columns.has('folder_id')) db.exec('ALTER TABLE reports ADD COLUMN folder_id INTEGER');
}

/** POST uploads (multipart) and GET the folder tree of one customer. */
export const reportFilesPath = /^\/api\/admin\/customers\/(\d{1,15})\/files$/;
const foldersPath = /^\/api\/admin\/customers\/(\d{1,15})\/folders$/;
const folderActionPath = /^\/api\/admin\/folders\/(\d{1,15})\/(rename|move|delete)$/;
const fileActionPath = /^\/api\/admin\/reports\/(\d{1,15})\/(rename|move|delete)$/;
export const MAX_REPORT_FILE = 25 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 20;
const MAX_UPLOAD = 100 * 1024 * 1024;
export const REPORT_EXTENSIONS = Object.keys(TYPES);

/** Folder and file names: any language, without path separators or control characters. */
function cleanName(value, label) {
  const name = typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim().replace(/^\.+/, '') : '';
  if (!name || name.length > 150) throw new InputError(400, `Enter ${label} (1–150 characters).`);
  return name;
}

const extensionOf = name => /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toLowerCase() ?? '';
const numberOrNull = value => value === null || value === undefined ? null : Number(value);

/** Content-Disposition that keeps non-English file names: an ASCII fallback plus the UTF-8 name. */
export function attachment(filename) {
  const name = String(filename || 'report.pdf');
  const ascii = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `attachment; filename="${ascii}"` + (ascii === name ? '' : `; filename*=UTF-8''${encodeURIComponent(name)}`);
}

/**
 * How many reports a client has: each top-level folder (a service or project) counts once,
 * however many files and subfolders it holds, and each file outside any folder counts once.
 * Use as a subquery with the customer id as c.id.
 */
export const REPORT_COUNT_SQL = `((SELECT CAST(count(*) AS INTEGER) FROM report_folders rf WHERE rf.customer_id=c.id AND rf.parent_id IS NULL)
  + (SELECT CAST(count(*) AS INTEGER) FROM reports r WHERE r.customer_id=c.id AND r.folder_id IS NULL))`;
export async function reportCount(db, customerId) {
  const row = await db.prepare(`SELECT ${REPORT_COUNT_SQL} AS n FROM customers c WHERE c.id=?`).get(customerId);
  return Number(row?.n ?? 0);
}

/** Every folder and file of one customer; the browser builds the tree. */
export async function reportTree(db, customerId, { client = false } = {}) {
  const folders = await db.prepare('SELECT id,parent_id,name,created_at FROM report_folders WHERE customer_id=? ORDER BY name,id').all(customerId);
  const files = await db.prepare(`SELECT id,folder_id,title,sample_id,analysis,status,issued_at,filename,mime,
    LENGTH(content) AS size FROM reports WHERE customer_id=?${client ? " AND status='Ready' AND content IS NOT NULL" : ''} ORDER BY filename,id`).all(customerId);
  return {
    folders: folders.map(f => ({ id: Number(f.id), parent_id: numberOrNull(f.parent_id), name: f.name, created_at: f.created_at })),
    files: files.map(f => ({ ...f, id: Number(f.id), folder_id: numberOrNull(f.folder_id), size: numberOrNull(f.size) })),
  };
}

async function readJson(req) {
  const bytes = await readBody(req, 8192);
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { throw new InputError(400, 'Invalid JSON.'); }
}

/** A folder id from a request: null is the top level; otherwise it must be this customer's folder. */
async function folderOf(db, customerId, value) {
  if (value === null || value === undefined || value === '' || value === 'root') return null;
  const id = Number(value);
  const folder = Number.isSafeInteger(id) && await db.prepare('SELECT id,name FROM report_folders WHERE id=? AND customer_id=?').get(id, customerId);
  if (!folder) throw new InputError(404, 'Folder not found.');
  return { id: Number(folder.id), name: folder.name };
}

const sameParent = parentId => parentId === null ? 'parent_id IS NULL' : 'parent_id=?';
const sameFolder = folderId => folderId === null ? 'folder_id IS NULL' : 'folder_id=?';
const args = (...values) => values.filter(value => value !== null);

async function folderNameTaken(db, customerId, parentId, name, exceptId = 0) {
  return Boolean(await db.prepare(`SELECT 1 FROM report_folders WHERE customer_id=? AND ${sameParent(parentId)} AND lower(name)=lower(?) AND id<>?`)
    .get(...args(customerId, parentId), name, exceptId));
}

/** "Report.pdf" becomes "Report (2).pdf" when the folder already holds a file by that name. */
async function freeFileName(db, customerId, folderId, name, exceptId = 0) {
  const taken = new Set((await db.prepare(`SELECT filename FROM reports WHERE customer_id=? AND ${sameFolder(folderId)} AND id<>?`)
    .all(...args(customerId, folderId), exceptId)).map(row => String(row.filename ?? '').toLowerCase()));
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name, extension = dot > 0 ? name.slice(dot) : '';
  let candidate = name;
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${stem} (${n})${extension}`;
  return candidate;
}

const stemOf = name => name.lastIndexOf('.') > 0 ? name.slice(0, name.lastIndexOf('.')) : name;

/** Administrator requests for report folders and files. Returns false for other paths. */
export async function adminReportFiles(req, json, db, path) {
  const tree = reportFilesPath.exec(path);
  const createFolder = foldersPath.exec(path);
  const folderAction = folderActionPath.exec(path);
  const fileAction = fileActionPath.exec(path);
  if (!tree && !createFolder && !folderAction && !fileAction) return false;
  try {
    if (tree || createFolder) {
      const customerId = Number((tree || createFolder)[1]);
      if (!await db.prepare('SELECT 1 FROM customers WHERE id=?').get(customerId)) return json(404, { error: 'Customer not found.' });
      if (tree && req.method === 'GET') return json(200, await reportTree(db, customerId));
      if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
      if (createFolder) {
        const body = await readJson(req);
        const name = cleanName(body?.name, 'a folder name');
        const parent = await folderOf(db, customerId, body?.parent_id);
        if (await folderNameTaken(db, customerId, parent?.id ?? null, name)) return json(409, { error: `A folder named "${name}" already exists here.` });
        const { id } = await db.prepare('INSERT INTO report_folders(customer_id,parent_id,name,created_at) VALUES(?,?,?,?) RETURNING id')
          .get(customerId, parent?.id ?? null, name, new Date().toISOString());
        return json(201, { id: Number(id) });
      }
      return await upload(req, json, db, customerId);
    }
    if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
    const body = await readJson(req);

    if (folderAction) {
      const [, rawId, action] = folderAction;
      const folder = await db.prepare('SELECT id,customer_id,parent_id,name FROM report_folders WHERE id=?').get(Number(rawId));
      if (!folder) return json(404, { error: 'Folder not found.' });
      const id = Number(folder.id), customerId = Number(folder.customer_id), parentId = numberOrNull(folder.parent_id);
      if (action === 'rename') {
        const name = cleanName(body?.name, 'a folder name');
        if (await folderNameTaken(db, customerId, parentId, name, id)) return json(409, { error: `A folder named "${name}" already exists here.` });
        await db.prepare('UPDATE report_folders SET name=? WHERE id=?').run(name, id);
        return json(200, { id, name });
      }
      const all = await db.prepare('SELECT id,parent_id FROM report_folders WHERE customer_id=?').all(customerId);
      const children = new Map();
      for (const row of all) {
        const key = numberOrNull(row.parent_id);
        children.set(key, [...(children.get(key) ?? []), Number(row.id)]);
      }
      const subtree = [id];
      for (let i = 0; i < subtree.length; i++) subtree.push(...(children.get(subtree[i]) ?? []));
      if (action === 'move') {
        const target = await folderOf(db, customerId, body?.parent_id);
        if (target && subtree.includes(target.id)) return json(400, { error: 'A folder cannot be moved into itself or one of its subfolders.' });
        if (await folderNameTaken(db, customerId, target?.id ?? null, folder.name, id)) return json(409, { error: `The destination already has a folder named "${folder.name}".` });
        await db.prepare('UPDATE report_folders SET parent_id=? WHERE id=?').run(target?.id ?? null, id);
        return json(200, { id, parent_id: target?.id ?? null });
      }
      // Delete: the folder, its subfolders and every file in them.
      const removed = await transaction(db, async tx => {
        let files = 0;
        for (const folderId of subtree) files += Number((await tx.prepare('DELETE FROM reports WHERE folder_id=? AND customer_id=?').run(folderId, customerId))?.changes ?? 0);
        for (const folderId of [...subtree].reverse()) await tx.prepare('DELETE FROM report_folders WHERE id=?').run(folderId);
        return files;
      });
      return json(200, { deleted: id, folders: subtree.length, files: removed });
    }

    const [, rawId, action] = fileAction;
    const file = await db.prepare('SELECT id,customer_id,folder_id,filename FROM reports WHERE id=?').get(Number(rawId));
    if (!file) return json(404, { error: 'File not found.' });
    const id = Number(file.id), customerId = Number(file.customer_id), folderId = numberOrNull(file.folder_id);
    if (action === 'delete') {
      await db.prepare('DELETE FROM reports WHERE id=?').run(id);
      return json(200, { deleted: id });
    }
    if (action === 'rename') {
      let name = cleanName(body?.name, 'a file name');
      // The file type stays the same: a missing or different extension gets the original one back.
      const original = extensionOf(file.filename ?? '');
      if (original && extensionOf(name) !== original) name = `${name}.${original}`;
      if (name.length > 160) return json(400, { error: 'Enter a file name (1–150 characters).' });
      name = await freeFileName(db, customerId, folderId, name, id);
      await db.prepare('UPDATE reports SET filename=?, title=? WHERE id=?').run(name, stemOf(name), id);
      return json(200, { id, filename: name });
    }
    const target = await folderOf(db, customerId, body?.folder_id);
    const name = await freeFileName(db, customerId, target?.id ?? null, file.filename || 'report.pdf', id);
    await db.prepare('UPDATE reports SET folder_id=?, filename=?, title=? WHERE id=?').run(target?.id ?? null, name, stemOf(name), id);
    return json(200, { id, folder_id: target?.id ?? null, filename: name });
  } catch (error) {
    if (error instanceof InputError) return json(error.status, { error: error.message });
    throw error;
  }
}

async function upload(req, json, db, customerId) {
  const bytes = await readBody(req, MAX_UPLOAD + 256 * 1024);
  let data;
  try { data = await new Response(bytes, { headers: { 'Content-Type': req.headers['content-type'] } }).formData(); }
  catch { return json(400, { error: 'Invalid upload.' }); }
  const folder = await folderOf(db, customerId, data.get('folder_id'));
  const files = data.getAll('files').filter(file => file instanceof File);
  if (!files.length) return json(400, { error: 'Choose at least one file.' });
  if (files.length > MAX_FILES_PER_UPLOAD) return json(400, { error: `Upload up to ${MAX_FILES_PER_UPLOAD} files at a time.` });
  // A folder upload sends, for each file, its subfolder inside the uploaded folder ("Project A/Images");
  // those folders are found or created under the current folder, keeping the structure.
  const paths = data.getAll('paths').map(value => typeof value === 'string' ? value : '');
  if (paths.length && paths.length !== files.length) return json(400, { error: 'Invalid folder upload.' });
  const segments = [];
  for (const path of paths) {
    const parts = path.split('/').filter(part => part.trim() && part !== '.');
    if (parts.length > 10 || parts.includes('..')) return json(400, { error: 'Folders can be nested up to 10 levels.' });
    segments.push(parts.map(part => cleanName(part, 'a folder name')));
  }
  const contents = [];
  for (const [index, file] of files.entries()) {
    // Browsers may send a folder upload's file name with its path ("Project/Images/a.png"); keep the last part.
    const baseName = file.name.split(/[\\/]/).pop() || file.name;
    const extension = extensionOf(baseName);
    if (!TYPES[extension]) return json(400, { error: `${baseName}: this file type is not accepted.` });
    if (file.size < 1) return json(400, { error: `${baseName} is empty.` });
    if (file.size > MAX_REPORT_FILE) return json(413, { error: `${baseName} is larger than 25 MB.` });
    const content = Buffer.from(await file.arrayBuffer());
    if (extension === 'pdf' && content.subarray(0, 5).toString() !== '%PDF-') return json(400, { error: `${baseName} is not a PDF file.` });
    // Long names are shortened, keeping the extension.
    const stem = baseName.slice(0, baseName.length - extension.length - 1).slice(0, 140);
    contents.push({ name: cleanName(`${stem}.${extension}`, 'a file name'), extension, content, parts: segments[index] ?? [] });
  }
  const today = new Date().toISOString().slice(0, 10);
  const uploaded = [];
  let folders = 0;
  for (const { name, extension, content, parts } of contents) {
    let target = folder;
    for (const part of parts) {
      const parentId = target?.id ?? null;
      const found = await db.prepare(`SELECT id,name FROM report_folders WHERE customer_id=? AND ${sameParent(parentId)} AND lower(name)=lower(?) ORDER BY id`).get(...args(customerId, parentId), part);
      if (found) target = { id: Number(found.id), name: found.name };
      else {
        const { id } = await db.prepare('INSERT INTO report_folders(customer_id,parent_id,name,created_at) VALUES(?,?,?,?) RETURNING id').get(customerId, parentId, part, new Date().toISOString());
        target = { id: Number(id), name: part };
        folders++;
      }
    }
    const filename = await freeFileName(db, customerId, target?.id ?? null, name);
    const { id } = await db.prepare('INSERT INTO reports(customer_id,title,sample_id,analysis,status,issued_at,filename,mime,content,folder_id) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id')
      .get(customerId, stemOf(filename), target?.name ?? '', '', 'Ready', today, filename, TYPES[extension], content, target?.id ?? null);
    uploaded.push({ id: Number(id), filename, folder_id: target?.id ?? null });
  }
  return json(201, { uploaded, folders });
}

/** GET /api/reports/folders/:id/zip (the client) and /api/admin/customers/:customer/folders/:id/zip; "root" is every file. */
export const clientZipPath = /^\/api\/reports\/folders\/(\d{1,15}|root)\/zip$/;
export const adminZipPath = /^\/api\/admin\/customers\/(\d{1,15})\/folders\/(\d{1,15}|root)\/zip$/;

/**
 * Streams one folder of one customer as a .zip, subfolders included. A folder of another
 * customer is "not found". Clients get only published files (Ready, with content).
 */
export async function sendFolderZip(res, json, db, customerId, rawFolderId, { client = false } = {}) {
  const folders = (await db.prepare('SELECT id,parent_id,name FROM report_folders WHERE customer_id=?').all(customerId))
    .map(f => ({ id: Number(f.id), parent_id: numberOrNull(f.parent_id), name: f.name }));
  const rootId = rawFolderId === 'root' ? null : Number(rawFolderId);
  const root = rootId === null ? null : folders.find(f => f.id === rootId);
  if (rootId !== null && !root) return json(404, { error: 'Folder not found.' });
  // Each folder's path inside the zip; a folder download starts with that folder's own name.
  const paths = new Map([[rootId, root ? root.name + '/' : '']]);
  const queue = [rootId];
  while (queue.length) {
    const parent = queue.shift();
    for (const folder of folders.filter(f => f.parent_id === parent)) {
      paths.set(folder.id, `${paths.get(parent)}${folder.name}/`);
      queue.push(folder.id);
    }
  }
  const files = (await db.prepare(`SELECT id,folder_id,filename,LENGTH(content) AS size FROM reports WHERE customer_id=? AND content IS NOT NULL${client ? " AND status='Ready'" : ''} ORDER BY filename,id`).all(customerId))
    .map(f => ({ id: Number(f.id), folder_id: numberOrNull(f.folder_id), filename: f.filename || `report-${f.id}`, size: Number(f.size) }))
    .filter(f => paths.has(f.folder_id));
  if (files.length > 60000 || files.reduce((total, f) => total + f.size, 0) > MAX_ZIP_BYTES) return json(413, { error: 'This folder is too large to download as one .zip. Download its subfolders separately.' });
  const entries = [...[...paths.values()].filter(path => path).map(path => ({ dir: path })), ...files];
  // Two files can share a name after a move between folders: later ones get " (2)".
  const used = new Set();
  const unique = name => {
    const dot = name.lastIndexOf('.'), slash = name.lastIndexOf('/');
    const stem = dot > slash + 1 ? name.slice(0, dot) : name, ext = dot > slash + 1 ? name.slice(dot) : '';
    let candidate = name;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${stem} (${n})${ext}`;
    used.add(candidate.toLowerCase());
    return candidate;
  };
  res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': attachment(`${root ? root.name : 'Reports'}.zip`) });
  let index = 0;
  await writeZip(res, async () => {
    const entry = entries[index++];
    if (!entry) return null;
    if (entry.dir) return { name: unique(entry.dir) };
    const row = await db.prepare('SELECT content FROM reports WHERE id=? AND customer_id=?').get(entry.id, customerId);
    return { name: unique(paths.get(entry.folder_id) + entry.filename), content: row?.content ? Buffer.from(row.content) : Buffer.alloc(0) };
  });
  res.end();
}
