import { randomUUID } from 'node:crypto';
import { inquiryNotes, updateOrderStatus } from './orders.mjs';
import { transaction } from './transactions.mjs';
import { SERVICES } from '../src/app/data/site.data.ts';
import { MAX_QUOTE_SAMPLES, SERVICE_PRICING } from '../src/app/data/service-pricing.ts';

export const reportUploadPath = /^\/api\/admin\/customers\/(\d+)\/reports$/;
const subscriptionPath = /^\/api\/admin\/customers\/(\d+)\/subscriptions$/;
const orderStatusPath = /^\/api\/admin\/orders\/([a-zA-Z0-9_-]{1,100})\/status$/;
const orderPricePath = /^\/api\/admin\/orders\/([a-zA-Z0-9_-]{1,100})\/price$/;
const inquiryOrderPath = /^\/api\/admin\/inquiries\/([a-zA-Z0-9_-]{1,100})\/order$/;
const inquiryStatusPath = /^\/api\/admin\/inquiries\/([a-zA-Z0-9_-]{1,100})\/status$/;
const MAX_PDF = 25 * 1024 * 1024;

class InputError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) throw new InputError(413, 'Request is too large.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) throw new InputError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

async function readJson(req) {
  const bytes = await readBody(req, 8192);
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { throw new InputError(400, 'Invalid JSON.'); }
}

function field(value, label, max) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  if (!normalized || normalized.length > max) throw new InputError(400, `Enter ${label} (1–${max} characters).`);
  return normalized;
}

function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = new Date(value + 'T00:00:00Z');
  return Number.isFinite(time.valueOf()) && time.toISOString().slice(0, 10) === value;
}

export async function mutateAdmin(req, json, db, path) {
  const report = reportUploadPath.exec(path);
  const subscription = subscriptionPath.exec(path);
  const order = orderStatusPath.exec(path);
  const priceFor = orderPricePath.exec(path);
  const fromInquiry = inquiryOrderPath.exec(path);
  const inquiryStatus = inquiryStatusPath.exec(path);

  try {
    if (report || subscription) {
      const customerId = Number((report || subscription)[1]);
      if (!Number.isSafeInteger(customerId) || !await db.prepare('SELECT 1 FROM customers WHERE id=?').get(customerId)) {
        return json(404, { error: 'Customer not found.' });
      }
      if (subscription) {
        const body = await readJson(req);
        const service = field(body?.service, 'a service', 120);
        const plan = field(body?.plan, 'a plan', 120);
        const renewal = body?.renewal_date || null;
        if (renewal !== null && !date(renewal)) return json(400, { error: 'Enter a valid renewal date.' });
        const { id } = await db.prepare('INSERT INTO subscriptions(customer_id,service,plan,status,renewal_date) VALUES(?,?,?,?,?) RETURNING id').get(customerId,service,plan,'Active',renewal);
        return json(201, { id: Number(id) });
      }

      const bytes = await readBody(req, MAX_PDF + 64 * 1024);
      let data;
      try { data = await new Response(bytes, { headers: { 'Content-Type': req.headers['content-type'] } }).formData(); }
      catch { return json(400, { error: 'Invalid report upload.' }); }
      const title = field(data.get('title'), 'a report title', 150);
      const sample = field(data.get('sample_id'), 'a project ID', 100);
      const analysis = field(data.get('analysis'), 'an analysis type', 120);
      const file = data.get('file');
      if (!(file instanceof File) || !/\.pdf$/i.test(file.name) || file.size < 5) return json(400, { error: 'Choose a PDF report.' });
      if (file.size > MAX_PDF) return json(413, { error: 'The PDF must be no larger than 25 MB.' });
      const content = Buffer.from(await file.arrayBuffer());
      if (content.subarray(0,5).toString() !== '%PDF-') return json(400, { error: 'The file is not a PDF.' });
      const filename = file.name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,-4).slice(0,145) + '.pdf';
      const { id } = await db.prepare('INSERT INTO reports(customer_id,title,sample_id,analysis,status,issued_at,filename,mime,content) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id')
        .get(customerId,title,sample,analysis,'Ready',new Date().toISOString().slice(0,10),filename,'application/pdf',content);
      return json(201, { id: Number(id) });
    }

    // Once the lab and client agree a service and price, the inquiry becomes a confirmed order
    // that carries the inquiry details as its notes.
    if (fromInquiry) {
      const body = await readJson(req);
      const service = SERVICES.find(entry => entry.slug === body?.service);
      const pricing = service && SERVICE_PRICING[service.slug];
      if (!pricing) return json(400, { error: 'Choose a laboratory service.' });
      const quantity = body.quantity;
      const max = pricing.unit === 'sample' ? MAX_QUOTE_SAMPLES : 1;
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) return json(400, { error: `Enter a quantity from 1 to ${max}.` });
      const cents = Math.round(Number(body.totalUsd) * 100);
      if (typeof body.totalUsd !== 'number' || !Number.isSafeInteger(cents) || cents < 0 || cents > 100_000_000) return json(400, { error: 'Enter the agreed price between $0 and $1,000,000.' });
      const result = await transaction(db, async tx => {
        const lock = tx.dialect === 'postgres' ? ' FOR UPDATE' : '';
        const inquiry = await tx.prepare('SELECT * FROM inquiries WHERE id=?' + lock).get(fromInquiry[1]);
        if (!inquiry) return { status: 404 };
        if (inquiry.status !== 'Open') return { status: 409 };
        const id = 'HEM-' + randomUUID();
        await tx.prepare(`INSERT INTO orders(id,customer_id,request_id,request_hash,status,subtotal_cents,shipping_name,shipping_email,shipping_address,notes,created_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(id, inquiry.customer_id, 'inquiry-' + inquiry.id, 'inquiry', 'Confirmed - awaiting payment', cents,
          inquiry.contact_name, inquiry.contact_email, '', inquiryNotes(inquiry), new Date().toISOString());
        await tx.prepare('INSERT INTO service_order_items(order_id,service_slug,name,quantity,unit,price_cents) VALUES(?,?,?,?,?,?)')
          .run(id, service.slug, service.title, quantity, pricing.unit, Math.round(cents / quantity));
        await tx.prepare("UPDATE inquiries SET status='Ordered',order_id=? WHERE id=?").run(id, inquiry.id);
        return { status: 201, id };
      });
      if (result.status === 404) return json(404, { error: 'Inquiry not found.' });
      if (result.status === 409) return json(409, { error: 'This inquiry is no longer open.' });
      return json(201, { orderId: result.id });
    }

    if (inquiryStatus) {
      const body = await readJson(req);
      if (!['Open', 'Closed'].includes(body?.status)) return json(400, { error: 'Choose Open or Closed.' });
      const result = await db.prepare("UPDATE inquiries SET status=? WHERE id=? AND status IN ('Open','Closed')").run(body.status, inquiryStatus[1]);
      if (!Number(result?.changes ?? 0)) return json(409, { error: 'This inquiry cannot change status.' });
      return json(200, { status: body.status });
    }

    // The one price the client sees: set while the order awaits confirmation, fixed once confirmed.
    if (priceFor) {
      const body = await readJson(req);
      const cents = Math.round(Number(body?.totalUsd) * 100);
      if (typeof body?.totalUsd !== 'number' || !Number.isSafeInteger(cents) || cents < 0 || cents > 100_000_000) return json(400, { error: 'Enter a price between $0 and $1,000,000.' });
      const result = await db.prepare("UPDATE orders SET subtotal_cents=? WHERE id=? AND status='Awaiting lab confirmation'").run(cents, priceFor[1]);
      if (!Number(result?.changes ?? result?.rowCount ?? 0)) {
        return await db.prepare('SELECT 1 FROM orders WHERE id=?').get(priceFor[1]) ? json(409, { error: 'The price can change only while the order awaits lab confirmation.' }) : json(404, { error: 'Order not found.' });
      }
      return json(200, { subtotal_cents: cents });
    }

    if (order) {
      const body = await readJson(req);
      if (!['Confirmed - awaiting payment','Fulfilled','Cancelled'].includes(body?.status)) {
        return json(400, { error: 'Choose a supported order status.' });
      }
      try { await updateOrderStatus(db,order[1],body.status); }
      catch (error) {
        if (error.message === 'Order not found.') return json(404,{error:error.message});
        if (error.message === 'Invalid order status transition.') return json(409,{error:'This order status has changed or cannot be set.'});
        throw error;
      }
      return json(200,{status:body.status});
    }

    return json(405, { error: 'Method not allowed.' });
  } catch (error) {
    if (error instanceof InputError) return json(error.status, { error: error.message });
    throw error;
  }
}
