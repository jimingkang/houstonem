import { mutateAdmin } from './admin-actions.mjs';
import { isDbEditorPath, serveDbEditor } from './db-editor.mjs';
import { customerOrders, orderFiles, orderItems } from './orders.mjs';
import { adminOrderFilesPath, sendInquiryFile, sendOrderFile, uploadOrderFiles } from './order-files.mjs';
import { inquiryFiles } from './orders.mjs';
import { adminReportFiles, adminZipPath, REPORT_COUNT_SQL, sendFolderZip, sendReport } from './report-files.mjs';
import { deleteFeedback, feedbackDeletePath, feedbackPublishPath, listFeedback, setFeedbackPublished } from './feedback.mjs';

const PAGE_SIZE = 25;

export async function serveAdmin(req, res, json, db, user, url, asCustomer, databaseInfo = null) {
  if (!user) return json(401, { error: 'Sign in to access administration.' });
  if (!user.isAdmin) return json(403, { error: 'Administrator access is required.' });
  if (isDbEditorPath(url.pathname)) return serveDbEditor(req, json, db, user, url);
  const removeFeedback = req.method === 'POST' && feedbackDeletePath.exec(url.pathname);
  if (removeFeedback) return deleteFeedback(json, db, removeFeedback[1]);
  const publishFeedback = req.method === 'POST' && feedbackPublishPath.exec(url.pathname);
  if (publishFeedback) return setFeedbackPublished(req, json, db, publishFeedback[1]);
  if (req.method === 'POST' && adminOrderFilesPath.test(url.pathname)) return uploadOrderFiles(req, json, db, user, url.pathname, { lab: true });
  const zip = req.method === 'GET' && adminZipPath.exec(url.pathname);
  if (zip) return sendFolderZip(res, json, db, Number(zip[1]), zip[2]);
  // Report folders and files: list, upload, create, rename, move and delete.
  if (await adminReportFiles(req, json, db, url.pathname) !== false) return;
  if (req.method === 'POST') return mutateAdmin(req, json, db, url.pathname);
  if (req.method !== 'GET') return json(405, { error: 'Method not allowed.' });
  // Which database the live site uses (never the password), shown on the admin page.
  if (url.pathname === '/api/admin/status') {
    const counts = {};
    for (const table of ['customers', 'reports', 'inquiries', 'feedback']) counts[table] = Number((await db.prepare(`SELECT count(*) AS n FROM ${table}`).get()).n);
    return json(200, { database: databaseInfo ?? { kind: 'unknown', label: 'not reported' }, counts });
  }

  const detail = /^\/api\/admin\/customers\/(\d+)$/.exec(url.pathname);
  if (detail) {
    const id = Number(detail[1]);
    if (!Number.isSafeInteger(id)) return json(404, { error: 'Customer not found.' });
    const customer = await db.prepare(`SELECT c.id,c.name,c.email,c.company,
      EXISTS(SELECT 1 FROM administrators a WHERE a.customer_id=c.id) AS "isAdmin"
      FROM customers c WHERE c.id=?`).get(id);
    if (!customer) return json(404, { error: 'Customer not found.' });
    return json(200, {
      customer: asCustomer(customer),
      subscriptions: await db.prepare('SELECT id,service,plan,status,renewal_date FROM subscriptions WHERE customer_id=? ORDER BY id DESC').all(id),
      reports: await db.prepare('SELECT id,title,sample_id,analysis,status,issued_at,filename,content IS NOT NULL AS has_file FROM reports WHERE customer_id=? ORDER BY id DESC').all(id),
      orders: await customerOrders(db, id, null, { internal: true }),
      inquiries: await Promise.all((await db.prepare('SELECT id,status,project,order_id,created_at FROM inquiries WHERE customer_id=? ORDER BY created_at DESC').all(id))
        .map(async inquiry => ({ ...inquiry, files: await inquiryFiles(db, inquiry.id) }))),
    });
  }
  const download = /^\/api\/admin\/reports\/(\d+)\/download$/.exec(url.pathname);
  if (download) {
    const id = Number(download[1]);
    const report = Number.isSafeInteger(id) && await db.prepare('SELECT id,filename FROM reports WHERE id=? AND content IS NOT NULL').get(id);
    if (!report) return json(404, { error: 'Report file not found.' });
    return sendReport(res, db, { id: Number(report.id), filename: report.filename }, 'application/octet-stream');
  }

  if (await sendOrderFile(res, json, db, url.pathname, null)) return;
  if (await sendInquiryFile(res, json, db, url.pathname, null)) return;

  const params = url.searchParams;
  const requested = Number(params.get('page') || '1');
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 1_000_000) : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const search = '%' + (params.get('q') || '').trim().slice(0,120).toLowerCase().replace(/[!%_]/g, ch => '!' + ch) + '%';

  if (url.pathname === '/api/admin/customers') {
    const where = "WHERE lower(c.name || ' ' || c.email || ' ' || c.company || ' ' || c.id) LIKE ? ESCAPE '!'";
    const { total } = await db.prepare('SELECT CAST(count(*) AS INTEGER) AS total FROM customers c ' + where).get(search);
    const customers = await db.prepare(`SELECT c.id,c.name,c.email,c.company,
      EXISTS(SELECT 1 FROM administrators a WHERE a.customer_id=c.id) AS "isAdmin",
      (SELECT CAST(count(*) AS INTEGER) FROM orders o WHERE o.customer_id=c.id) AS order_count,
      (SELECT CAST(count(*) AS INTEGER) FROM inquiries i WHERE i.customer_id=c.id) AS inquiry_count,
      ${REPORT_COUNT_SQL} AS report_count
      FROM customers c ${where} ORDER BY c.id DESC LIMIT ? OFFSET ?`).all(search, PAGE_SIZE, offset);
    return json(200, { customers: customers.map(asCustomer), total, page, pageSize: PAGE_SIZE });
  }

  if (url.pathname === '/api/admin/orders') {
    const filter = params.get('customerId');
    const customerId = filter === null ? null : Number(filter);
    if (customerId !== null && (!Number.isSafeInteger(customerId) || customerId < 1)) return json(400, { error: 'Invalid customer ID.' });
    const from = `FROM orders o JOIN customers c ON c.id=o.customer_id
      WHERE (CAST(? AS INTEGER) IS NULL OR o.customer_id=?) AND
      lower(o.id || ' ' || o.shipping_email || ' ' || c.name || ' ' || c.email || ' ' || o.status) LIKE ? ESCAPE '!'`;
    const bindings = [customerId, customerId, search];
    const { total } = await db.prepare('SELECT CAST(count(*) AS INTEGER) AS total ' + from).get(...bindings);
    const orders = await db.prepare(`SELECT o.id,o.customer_id,o.status,o.created_at,o.subtotal_cents,o.currency,
      o.shipping_name,o.shipping_email,o.shipping_address,o.notes,
      c.name AS customer_name,c.email AS customer_email ${from}
      ORDER BY o.created_at DESC,o.id DESC LIMIT ? OFFSET ?`).all(...bindings, PAGE_SIZE, offset);
    return json(200, { orders: await Promise.all(orders.map(async order => {
      const { customer_name, customer_email, ...details } = order;
      return { ...details, customer_name: asCustomer({ name: customer_name, email: customer_email }).name, items: await orderItems(db, order.id), files: await orderFiles(db, order.id) };
    })), total, page, pageSize: PAGE_SIZE });
  }

  if (url.pathname === '/api/admin/feedback') {
    return json(200, { ...await listFeedback(db, search, PAGE_SIZE, offset), page, pageSize: PAGE_SIZE });
  }

  if (url.pathname === '/api/admin/inquiries') {
    const from = `FROM inquiries i JOIN customers c ON c.id=i.customer_id
      WHERE lower(i.id || ' ' || i.contact_name || ' ' || i.contact_email || ' ' || i.company || ' ' || i.status || ' ' || i.project) LIKE ? ESCAPE '!'`;
    const { total } = await db.prepare('SELECT CAST(count(*) AS INTEGER) AS total ' + from).get(search);
    const inquiries = await db.prepare(`SELECT i.id,i.customer_id,i.status,i.contact_name,i.contact_email,i.company,i.phone,i.contact_method,i.project,i.order_id,i.created_at ${from}
      ORDER BY i.created_at DESC,i.id DESC LIMIT ? OFFSET ?`).all(search, PAGE_SIZE, offset);
    return json(200, { inquiries: await Promise.all(inquiries.map(async inquiry => ({ ...inquiry, files: await inquiryFiles(db, inquiry.id) }))), total, page, pageSize: PAGE_SIZE });
  }

  // Reports by folder: one row per top-level folder (a service or project, files of its
  // subfolders included) and one per file outside any folder, newest first.
  if (url.pathname === '/api/admin/reports') {
    const customerId = Number(url.searchParams.get('customerId'));
    const byCustomer = Number.isSafeInteger(customerId) && customerId > 0;
    const where = byCustomer ? ' WHERE customer_id=?' : '';
    const args = byCustomer ? [customerId] : [];
    const customers = new Map((await db.prepare('SELECT id,name,email,company FROM customers' + (byCustomer ? ' WHERE id=?' : '')).all(...args))
      .map(c => [Number(c.id), { name: c.name, email: asCustomer({ email: c.email }).email, company: c.company }]));
    const folders = (await db.prepare('SELECT id,customer_id,parent_id,name,created_at FROM report_folders' + where).all(...args))
      .map(f => ({ id: Number(f.id), customer_id: Number(f.customer_id), parent_id: f.parent_id == null ? null : Number(f.parent_id), name: f.name, created_at: f.created_at }));
    const files = (await db.prepare('SELECT id,customer_id,folder_id,title,filename,issued_at,status,content IS NOT NULL AS has_file FROM reports' + where).all(...args))
      .map(f => ({ ...f, id: Number(f.id), customer_id: Number(f.customer_id), folder_id: f.folder_id == null ? null : Number(f.folder_id) }));
    const parent = new Map(folders.map(f => [f.id, f.parent_id]));
    const topOf = id => { for (let at = id, steps = 0; steps < 50; steps++) { const up = parent.get(at); if (up == null) return at; at = up; } return id; };
    const groups = new Map(folders.filter(f => f.parent_id === null).map(f => [f.id, { folder: f, files: [], subfolders: 0 }]));
    for (const f of folders) if (f.parent_id !== null) { const group = groups.get(topOf(f.id)); if (group) group.subfolders++; }
    const loose = [];
    for (const file of files) {
      const group = file.folder_id === null ? null : groups.get(topOf(file.folder_id));
      if (group) group.files.push(file); else if (file.folder_id === null) loose.push(file);
    }
    const who = id => ({ customer_id: id, customer_name: customers.get(id)?.name ?? '#' + id, customer_email: customers.get(id)?.email ?? '', customer_company: customers.get(id)?.company ?? '' });
    const latest = list => list.reduce((max, f) => (f.issued_at || '') > max ? f.issued_at : max, '') || null;
    const rows = [
      ...[...groups.values()].map(({ folder, files: inside, subfolders }) => ({ kind: 'folder', id: folder.id, name: folder.name, file_count: inside.length, subfolder_count: subfolders,
        issued_at: latest(inside) || String(folder.created_at || '').slice(0, 10) || null, ...who(folder.customer_id), search: [folder.name, ...inside.map(f => `${f.filename ?? ''} ${f.title ?? ''}`)].join(' ') })),
      ...loose.map(file => ({ kind: 'file', id: file.id, name: file.filename || file.title, title: file.title, status: file.status, has_file: Boolean(Number(file.has_file)),
        issued_at: file.issued_at, ...who(file.customer_id), search: `${file.filename ?? ''} ${file.title ?? ''}` })),
    ].filter(row => customers.has(row.customer_id));
    const text = (params.get('q') || '').trim().toLowerCase();
    const matching = rows.filter(row => !text || `${row.search} ${row.customer_name} ${row.customer_email} ${row.customer_company}`.toLowerCase().includes(text))
      .sort((x, y) => (y.issued_at || '').localeCompare(x.issued_at || '') || y.id - x.id);
    return json(200, { reports: matching.slice(offset, offset + PAGE_SIZE).map(({ search, ...row }) => row), total: matching.length, page, pageSize: PAGE_SIZE });
  }

  // Every customer by name, for choosing who a report belongs to.
  if (url.pathname === '/api/admin/customer-options') {
    const customers = await db.prepare('SELECT id,name,email,company FROM customers ORDER BY name LIMIT 2000').all();
    return json(200, { customers: customers.map(asCustomer).map(({ id, name, email, company }) => ({ id, name, email, company })) });
  }

  return json(404, { error: 'Not found.' });
}
