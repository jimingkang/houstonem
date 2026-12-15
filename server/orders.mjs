import { transaction } from './transactions.mjs';
export const ORDER_SCHEMA = `CREATE TABLE IF NOT EXISTS products(
    id TEXT PRIMARY KEY, sku TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
    unit TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents>=0), stock INTEGER NOT NULL CHECK(stock>=0),
    illustration TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS orders(
    id TEXT PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES customers(id),request_id TEXT NOT NULL,request_hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Awaiting lab confirmation', subtotal_cents INTEGER NOT NULL,currency TEXT NOT NULL DEFAULT 'USD',
    shipping_name TEXT NOT NULL,shipping_email TEXT NOT NULL,shipping_address TEXT NOT NULL,notes TEXT NOT NULL,created_at TEXT NOT NULL,
    UNIQUE(customer_id,request_id));
    CREATE TABLE IF NOT EXISTS order_items(
    order_id TEXT NOT NULL REFERENCES orders(id),product_id TEXT NOT NULL REFERENCES products(id),name TEXT NOT NULL,sku TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity>0),price_cents INTEGER NOT NULL,demo INTEGER NOT NULL,PRIMARY KEY(order_id,product_id));
    CREATE TABLE IF NOT EXISTS service_order_items(
    order_id TEXT PRIMARY KEY REFERENCES orders(id),service_slug TEXT NOT NULL,name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity>0),unit TEXT NOT NULL CHECK(unit IN ('sample','project')),price_cents INTEGER NOT NULL CHECK(price_cents>=0));
    CREATE TABLE IF NOT EXISTS order_files(
    id INTEGER PRIMARY KEY,order_id TEXT NOT NULL REFERENCES orders(id),uploaded_by TEXT NOT NULL CHECK(uploaded_by IN ('customer','lab')),
    filename TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,content BLOB NOT NULL,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS inquiries(
    id TEXT PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES customers(id),request_id TEXT NOT NULL,request_hash TEXT NOT NULL,
    contact_name TEXT NOT NULL,contact_email TEXT NOT NULL,company TEXT NOT NULL,phone TEXT NOT NULL,contact_method TEXT NOT NULL,
    project TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Open',order_id TEXT REFERENCES orders(id),created_at TEXT NOT NULL,
    UNIQUE(customer_id,request_id));
    CREATE INDEX IF NOT EXISTS inquiries_customer ON inquiries(customer_id,created_at);
    CREATE TABLE IF NOT EXISTS inquiry_files(
    id INTEGER PRIMARY KEY,inquiry_id TEXT NOT NULL REFERENCES inquiries(id),filename TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,
    content BLOB NOT NULL,created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS inquiry_files_inquiry ON inquiry_files(inquiry_id);
    CREATE TABLE IF NOT EXISTS file_chunks(kind TEXT NOT NULL,file_id INTEGER NOT NULL,seq INTEGER NOT NULL,data BLOB NOT NULL,PRIMARY KEY(kind,file_id,seq));
    CREATE INDEX IF NOT EXISTS orders_customer ON orders(customer_id,created_at);
    CREATE INDEX IF NOT EXISTS order_files_order ON order_files(order_id);`;
export function initializeOrders(db) { db.exec(ORDER_SCHEMA); }
// Customer-facing view: prices are negotiated by email, so the stored reference
// estimates (subtotal_cents, price_cents) stay internal to the lab's admin tools,
// which pass { internal: true }.
export async function customerOrders(db, customerId, orderId = null, { internal = false } = {}) {
  const select = `SELECT id,status,${internal ? 'subtotal_cents,currency,' : ''}notes,created_at FROM orders WHERE customer_id=?`;
  const orders = orderId === null ? await db.prepare(select + ' ORDER BY created_at DESC').all(customerId) : await db.prepare(select + ' AND id=?').all(customerId, orderId);
  return Promise.all(orders.map(async order => {
    const items = await orderItems(db, order.id);
    // Clients see one price: the total the lab confirmed. Until then it stays internal.
    const quoted = internal ? {} : { quoted_total: PRICED_STATUSES.includes(order.status) ? await orderTotal(db, order.id) : null };
    return { ...order, ...quoted, items: internal ? items : items.map(({ price_cents, ...item }) => item), files: await orderFiles(db, order.id) };
  }));
}

const PRICED_STATUSES = ['Price set', 'Confirmed - awaiting payment', 'Paid', 'Fulfilled'];
async function orderTotal(db, id) {
  const row = await db.prepare('SELECT subtotal_cents FROM orders WHERE id=?').get(id);
  return row ? Number(row.subtotal_cents) / 100 : null;
}

/** Metadata of the files attached to an order (sample photos, drawings, data sheets). */
export function orderFiles(db, orderId) {
  return db.prepare('SELECT id,filename,mime,size,uploaded_by,created_at FROM order_files WHERE order_id=? ORDER BY id').all(orderId);
}

export function orderItems(db, id) {
  return db.prepare(`SELECT name,sku,quantity,price_cents,demo,CAST(NULL AS TEXT) AS unit FROM order_items WHERE order_id=?
    UNION ALL SELECT name,service_slug,quantity,price_cents,0,unit FROM service_order_items WHERE order_id=?`).all(id,id);
}

export async function updateOrderStatus(db,id,next) {
  const transitions = new Map([
    ['Awaiting lab confirmation',['Confirmed - awaiting payment','Cancelled']],
    ['Price set',['Confirmed - awaiting payment','Cancelled']],
    ['Confirmed - awaiting payment',['Fulfilled','Cancelled']],
  ]);
  return transaction(db, async tx => {
    const lock = tx.dialect ? ' FOR UPDATE' : '';
    const order = await tx.prepare('SELECT status FROM orders WHERE id=?' + lock).get(id);
    if (!order) throw Error('Order not found.');
    if (order.status === next) return;
    if (!transitions.get(order.status)?.includes(next)) throw Error('Invalid order status transition.');
    if (next === 'Cancelled') {
      const items = await tx.prepare('SELECT product_id,quantity FROM order_items WHERE order_id=?').all(id);
      for (const item of items) await tx.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(item.quantity,item.product_id);
    }
    await tx.prepare('UPDATE orders SET status=? WHERE id=?').run(next,id);
  });
}

// Project inquiries are managed on their own and never become orders; services are ordered separately.
export const INQUIRY_COLUMNS = 'id,status,contact_name,contact_email,company,phone,contact_method,project,order_id,created_at';
export async function customerInquiries(db, customerId, inquiryId = null) {
  const select = `SELECT ${INQUIRY_COLUMNS} FROM inquiries WHERE customer_id=?`;
  const inquiries = inquiryId === null ? await db.prepare(select + ' ORDER BY created_at DESC').all(customerId) : await db.prepare(select + ' AND id=?').all(customerId, inquiryId);
  return Promise.all(inquiries.map(async inquiry => ({ ...inquiry, files: await inquiryFiles(db, inquiry.id) })));
}

/** Metadata of the files a visitor attached to a project inquiry. */
export function inquiryFiles(db, inquiryId) {
  return db.prepare('SELECT id,filename,mime,size,created_at FROM inquiry_files WHERE inquiry_id=? ORDER BY id').all(inquiryId);
}

/**
 * Before inquiries had their own table, a project inquiry was saved as an order with no service.
 * Those that the lab has not acted on (still awaiting confirmation, no files, no payment) move to
 * inquiries, keeping their reference number with an INQ- prefix. Safe to run on every start.
 */
export async function migrateInquiryOrders(db) {
  const legacy = await db.prepare(`SELECT o.* FROM orders o WHERE o.status='Awaiting lab confirmation' AND o.request_hash<>'admin-created'
    AND NOT EXISTS(SELECT 1 FROM service_order_items s WHERE s.order_id=o.id) AND NOT EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id)
    AND NOT EXISTS(SELECT 1 FROM order_files f WHERE f.order_id=o.id)`).all();
  let moved = 0;
  for (const order of legacy) {
    await transaction(db, async tx => {
      if (tx.dialect) {
        const paid = await tx.prepare("SELECT 1 AS found FROM information_schema.tables WHERE table_name='order_payments' AND table_schema=current_schema()").get();
        if (paid && await tx.prepare('SELECT 1 FROM order_payments WHERE order_id=?').get(order.id)) return;
      } else if (await tx.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='order_payments'").get()
        && await tx.prepare('SELECT 1 FROM order_payments WHERE order_id=?').get(order.id)) return;
      const customer = await tx.prepare('SELECT company FROM customers WHERE id=?').get(order.customer_id);
      const notes = String(order.notes ?? '');
      const [head, ...rest] = notes.split('\n\n');
      const fields = /^(?:(?:Company|Preferred contact method|Phone): .*(?:\n|$))+$/.test(head) && rest.length ? head : '';
      const pick = label => new RegExp(`^${label}: (.+)$`, 'm').exec(fields)?.[1]?.trim() ?? '';
      const method = pick('Preferred contact method').toLowerCase();
      await tx.prepare(`INSERT INTO inquiries(id,customer_id,request_id,request_hash,contact_name,contact_email,company,phone,contact_method,project,created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`).run(
        String(order.id).replace(/^HEM-/, 'INQ-'), order.customer_id, order.request_id, order.request_hash, order.shipping_name, order.shipping_email,
        pick('Company') || customer?.company || '', pick('Phone'), ['email', 'phone'].includes(method) ? method : '', fields ? rest.join('\n\n') : notes, order.created_at);
      await tx.prepare('DELETE FROM orders WHERE id=?').run(order.id);
      moved++;
    });
  }
  return moved;
}
