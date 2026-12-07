import { randomUUID } from 'node:crypto';
import { SERVICES } from '../src/app/data/site.data.ts';
import { MAX_QUOTE_SAMPLES, SERVICE_PRICING } from '../src/app/data/service-pricing.ts';
import { inquiryNotes } from './orders.mjs';
import { transaction } from './transactions.mjs';

export const inquiryServicePath = /^\/api\/inquiries\/([a-zA-Z0-9_-]{1,100})\/service$/;

/**
 * Turns an open inquiry into a service order that carries the inquiry at the top of its notes.
 * The lab does it with the agreed price (the order is then confirmed); a client can do it too by
 * choosing a service, which leaves the price for the lab to confirm. customerId limits it to that
 * client's inquiries. Returns { status, error?, orderId? }.
 */
export async function orderFromInquiry(db, inquiryId, { service: slug, quantity, totalUsd }, { customerId = null } = {}) {
  const service = SERVICES.find(entry => entry.slug === slug);
  const pricing = service && SERVICE_PRICING[service.slug];
  if (!pricing || (customerId !== null && pricing.startingUsd === null)) return { status: 400, error: 'Choose a laboratory service.' };
  const max = pricing.unit === 'sample' ? MAX_QUOTE_SAMPLES : 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) return { status: 400, error: `Enter a quantity from 1 to ${max}.` };
  const agreed = customerId === null;
  let cents;
  if (agreed) {
    cents = Math.round(Number(totalUsd) * 100);
    if (typeof totalUsd !== 'number' || !Number.isSafeInteger(cents) || cents < 0 || cents > 100_000_000) return { status: 400, error: 'Enter the agreed price between $0 and $1,000,000.' };
  } else cents = (pricing.startingUsd ?? 0) * 100 * quantity;
  return transaction(db, async tx => {
    const lock = tx.dialect === 'postgres' ? ' FOR UPDATE' : '';
    const inquiry = await tx.prepare('SELECT * FROM inquiries WHERE id=?' + lock).get(inquiryId);
    if (!inquiry || (customerId !== null && Number(inquiry.customer_id) !== Number(customerId))) return { status: 404, error: 'Inquiry not found.' };
    if (inquiry.status !== 'Open') return { status: 409, error: 'This inquiry is no longer open.' };
    const id = 'HEM-' + randomUUID();
    await tx.prepare(`INSERT INTO orders(id,customer_id,request_id,request_hash,status,subtotal_cents,shipping_name,shipping_email,shipping_address,notes,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(id, inquiry.customer_id, 'inquiry-' + inquiry.id, 'inquiry', agreed ? 'Confirmed - awaiting payment' : 'Awaiting lab confirmation', cents,
      inquiry.contact_name, inquiry.contact_email, '', inquiryNotes(inquiry), new Date().toISOString());
    await tx.prepare('INSERT INTO service_order_items(order_id,service_slug,name,quantity,unit,price_cents) VALUES(?,?,?,?,?,?)')
      .run(id, service.slug, service.title, quantity, pricing.unit, Math.round(cents / quantity));
    await tx.prepare("UPDATE inquiries SET status='Ordered',order_id=? WHERE id=?").run(id, inquiry.id);
    return { status: 201, orderId: id };
  });
}
