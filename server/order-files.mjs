import { transaction } from './transactions.mjs';
// Files a client attaches to a quote request or order: sample photos, drawings,
// data sheets, previous results. Stored in the database next to the order.
export const orderFilesPath = /^\/api\/orders\/([a-zA-Z0-9_-]{1,100})\/files$/;
/** The lab attaches report results to one service: POST /api/admin/orders/:id/files. */
export const adminOrderFilesPath = /^\/api\/admin\/orders\/([a-zA-Z0-9_-]{1,100})\/files$/;
const orderFilePath = /^\/api\/(?:admin\/)?orders\/([a-zA-Z0-9_-]{1,100})\/files\/(\d+)$/;
export const MAX_FILE = 20 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 5;
const MAX_FILES_PER_ORDER = 30;

// The stored type comes from the extension, never from what the browser claims.
export const TYPES = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  tif: 'image/tiff', tiff: 'image/tiff', bmp: 'image/bmp', txt: 'text/plain', csv: 'text/csv',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
};
export const ACCEPTED_EXTENSIONS = Object.keys(TYPES);

/**
 * Order and inquiry files are kept in the database. Large ones are stored in pieces (file_chunks),
 * each small enough for MySQL's max_allowed_packet (the driver sends binary data as hex, twice its
 * size), so hosting with a small packet limit, such as GoDaddy, still takes files up to 20 MB.
 */
const MB = 1024 * 1024;
const chunkBytes = db => Math.max(256 * 1024, Math.min(4 * MB, db.maxPacket ? Math.floor((db.maxPacket - 256 * 1024) / 2) : 4 * MB));

/** Inserts a file row (sql ends with RETURNING id, content is the last value) and its pieces when large. */
async function insertFile(db, tx, kind, sql, values, content) {
  const piece = chunkBytes(db);
  if (content.length <= piece) return tx.prepare(sql).get(...values, content);
  const { id } = await tx.prepare(sql).get(...values, Buffer.alloc(0));
  for (let seq = 0; seq * piece < content.length; seq++) {
    await tx.prepare('INSERT INTO file_chunks(kind,file_id,seq,data) VALUES(?,?,?,?)').run(kind, Number(id), seq, content.subarray(seq * piece, (seq + 1) * piece));
  }
  return { id };
}

/** Streams a stored file to the browser: its own content, or its pieces in order. */
async function sendStoredFile(res, db, kind, file) {
  res.writeHead(200, { 'Content-Type': file.mime, 'Content-Disposition': `attachment; filename="${file.filename.replace(/[^a-zA-Z0-9._-]/g, '_')}"` });
  const pieces = Number((await db.prepare('SELECT CAST(count(*) AS INTEGER) AS n FROM file_chunks WHERE kind=? AND file_id=?').get(kind, file.id))?.n ?? 0);
  if (!pieces) return res.end(Buffer.from(file.content));
  for (let seq = 0; seq < pieces; seq++) {
    const { data } = await db.prepare('SELECT data FROM file_chunks WHERE kind=? AND file_id=? AND seq=?').get(kind, file.id, seq);
    if (!res.write(Buffer.from(data))) await new Promise(resolve => { res.once('drain', resolve); res.once('close', resolve); });
    if (res.destroyed) return;
  }
  res.end();
}

/** Removes the pieces of every file of one inquiry or order (before deleting the file rows). */
export async function deleteFileChunks(tx, kind, ownerId) {
  const [table, column] = kind === 'inquiry' ? ['inquiry_files', 'inquiry_id'] : ['order_files', 'order_id'];
  await tx.prepare(`DELETE FROM file_chunks WHERE kind=? AND file_id IN (SELECT id FROM ${table} WHERE ${column}=?)`).run(kind, ownerId);
}

export const safeName = name => {
  const cleaned = name.replace(/[^a-zA-Z0-9._ -]/g, '_').replace(/^[.\s]+/, '').trim();
  const dot = cleaned.lastIndexOf('.');
  return cleaned.slice(0, dot).slice(0, 140) + cleaned.slice(dot).toLowerCase();
};

export async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) return null;
  const chunks = []; let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

/**
 * POST /api/orders/:id/files — the signed-in client adds files to one of their own orders.
 * With lab: true (admin only) the files are the lab's report results for that service; they are
 * stored in the database like every order file, so a redeploy or a temporary disk never loses them.
 */
export async function uploadOrderFiles(req, json, db, user, path, { lab = false } = {}) {
  const orderId = (lab ? adminOrderFilesPath : orderFilesPath).exec(path)[1];
  const order = lab ? await db.prepare('SELECT status FROM orders WHERE id=?').get(orderId)
    : await db.prepare('SELECT status FROM orders WHERE id=? AND customer_id=?').get(orderId, user.id);
  if (!order) return json(404, { error: 'Order not found.' });
  if (!lab && order.status === 'Cancelled') return json(409, { error: 'Files cannot be added to a cancelled order.' });
  const bytes = await readBody(req, MAX_FILES_PER_UPLOAD * MAX_FILE + 256 * 1024);
  if (!bytes) return json(413, { error: 'The upload is too large. Each file can be up to 20 MB.' });
  let data;
  try { data = await new Response(bytes, { headers: { 'Content-Type': req.headers['content-type'] } }).formData(); }
  catch { return json(400, { error: 'Invalid upload.' }); }
  const files = data.getAll('files').filter(file => file instanceof File);
  if (!files.length) return json(400, { error: 'Choose at least one file.' });
  if (files.length > MAX_FILES_PER_UPLOAD) return json(400, { error: `Upload up to ${MAX_FILES_PER_UPLOAD} files at a time.` });
  for (const file of files) {
    const extension = /\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1].toLowerCase();
    if (!extension || !TYPES[extension]) return json(400, { error: `${file.name}: this file type is not accepted.` });
    if (file.size < 1) return json(400, { error: `${file.name} is empty.` });
    if (file.size > MAX_FILE) return json(413, { error: `${file.name} is larger than 20 MB.` });
  }
  const { count } = await db.prepare('SELECT CAST(count(*) AS INTEGER) AS count FROM order_files WHERE order_id=?').get(orderId);
  if (Number(count) + files.length > MAX_FILES_PER_ORDER) return json(400, { error: `An order can hold up to ${MAX_FILES_PER_ORDER} files.` });
  const now = new Date().toISOString();
  for (const file of files) {
    const extension = /\.([a-z0-9]{1,5})$/i.exec(file.name)[1].toLowerCase();
    const content = Buffer.from(await file.arrayBuffer());
    await transaction(db, tx => insertFile(db, tx, 'order', 'INSERT INTO order_files(order_id,uploaded_by,filename,mime,size,created_at,content) VALUES(?,?,?,?,?,?,?) RETURNING id',
      [orderId, lab ? 'lab' : 'customer', safeName(file.name), TYPES[extension], file.size, now], content));
  }
  return json(201, { uploaded: files.length });
}

/** Attachments on a project inquiry: up to 10 files, 20 MB in total. */
export const MAX_INQUIRY_FILES = 10;
export const MAX_INQUIRY_BYTES = 20 * 1024 * 1024;
const inquiryFilePath = /^\/api\/(?:admin\/)?inquiries\/([a-zA-Z0-9_-]{1,100})\/files\/(\d+)$/;

/** Checks the files sent with an inquiry; returns an error message, or '' when they are fine. */
export function inquiryFilesProblem(files) {
  if (files.length > MAX_INQUIRY_FILES) return `Attach up to ${MAX_INQUIRY_FILES} files.`;
  let total = 0;
  for (const file of files) {
    const extension = /\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1].toLowerCase();
    if (!extension || !TYPES[extension]) return `${file.name}: this file type is not accepted.`;
    if (file.size < 1) return `${file.name} is empty.`;
    total += file.size;
  }
  return total > MAX_INQUIRY_BYTES ? 'The attached files add up to more than 20 MB. Remove some files or send smaller ones.' : '';
}

export async function storeInquiryFiles(db, tx, inquiryId, files) {
  const now = new Date().toISOString();
  for (const file of files) {
    const extension = /\.([a-z0-9]{1,5})$/i.exec(file.name)[1].toLowerCase();
    await insertFile(db, tx, 'inquiry', 'INSERT INTO inquiry_files(inquiry_id,filename,mime,size,created_at,content) VALUES(?,?,?,?,?,?) RETURNING id',
      [inquiryId, safeName(file.name), TYPES[extension], file.size, now], Buffer.from(await file.arrayBuffer()));
  }
}

/** GET a file attached to an inquiry. customerId limits it to that client's inquiries; null is the lab's own access. */
export async function sendInquiryFile(res, json, db, path, customerId) {
  const match = inquiryFilePath.exec(path);
  if (!match) return false;
  const file = await db.prepare(`SELECT f.id,f.filename,f.mime,f.content FROM inquiry_files f JOIN inquiries i ON i.id=f.inquiry_id
    WHERE f.id=? AND f.inquiry_id=? AND (CAST(? AS INTEGER) IS NULL OR i.customer_id=?)`).get(Number(match[2]), match[1], customerId, customerId);
  if (!file) { json(404, { error: 'File not found.' }); return true; }
  await sendStoredFile(res, db, 'inquiry', file);
  return true;
}

/** GET a stored file. customerId limits it to that client's orders; null is the lab's own access. */
export async function sendOrderFile(res, json, db, path, customerId) {
  const match = orderFilePath.exec(path);
  if (!match) return false;
  const file = await db.prepare(`SELECT f.id,f.filename,f.mime,f.content FROM order_files f JOIN orders o ON o.id=f.order_id
    WHERE f.id=? AND f.order_id=? AND (CAST(? AS INTEGER) IS NULL OR o.customer_id=?)`).get(Number(match[2]), match[1], customerId, customerId);
  if (!file) { json(404, { error: 'File not found.' }); return true; }
  await sendStoredFile(res, db, 'order', file);
  return true;
}
