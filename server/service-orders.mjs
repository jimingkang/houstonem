import { createHash, randomBytes, randomUUID, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { SERVICES } from '../src/app/data/site.data.ts';
import { MAX_QUOTE_SAMPLES, SERVICE_PRICING } from '../src/app/data/service-pricing.ts';
import { transaction } from './transactions.mjs';
import { customerInquiries, customerOrders } from './orders.mjs';
import { MAX_INQUIRY_BYTES, inquiryFilesProblem, readBody, storeInquiryFiles } from './order-files.mjs';

const derive = promisify(scrypt);
const EMAIL_TAKEN = 'An account already uses this email. Sign in to the Client Portal to send your inquiry.';

/**
 * Quote requests. A visitor without an account can tick "create an account" and
 * choose a password: that creates their Client Portal account and signs them in.
 * Otherwise the request is filed under a contact record that cannot sign in (its
 * email is a placeholder; the real one stays on the request), so nobody can later
 * claim those requests by typing the same email. Ordering a quoted service always
 * happens from a signed-in Client Portal account.
 */
export const INQUIRY_EMAIL = /^inquiry-[a-f0-9]{32}@inquiry\.invalid$/;
export async function submitServiceOrder(req, json, db, user, { allowSignup = () => true, startSession = async () => {}, clearSession = () => {} } = {}) {
  let body, files = [];
  if (/^multipart\/form-data/i.test(req.headers['content-type'] ?? '')) {
    // Inquiry with attachments: the form fields as JSON in "payload", the files in "files".
    const bytes = await readBody(req, MAX_INQUIRY_BYTES + 512 * 1024);
    if (!bytes) return json(413, { error: 'The attached files add up to more than 20 MB. Remove some files or send smaller ones.' });
    let data;
    try { data = await new Response(bytes, { headers: { 'Content-Type': req.headers['content-type'] } }).formData(); }
    catch { return json(400, { error: 'Invalid upload.' }); }
    try { body = JSON.parse(String(data.get('payload') ?? '')); } catch { return json(400, { error: 'Invalid order request.' }); }
    files = data.getAll('files').filter(file => file instanceof File);
    const problem = inquiryFilesProblem(files);
    if (problem) return json(400, { error: problem });
  } else {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (Buffer.byteLength(raw) > 12000) return json(413, { error: 'Order request is too large.' });
    }
    try { body = JSON.parse(raw); } catch { return json(400, { error: 'Invalid order request.' }); }
  }
  // Without a service the request is a general project inquiry: the lab picks the analysis and
  // adds service lines from the admin tools. With one (service pages), it is priced as before.
  const general = body?.service === undefined || body?.service === null || body?.service === '';
  const service = general ? null : SERVICES.find(entry => entry.slug === body?.service);
  if (!general && files.length) return json(400, { error: 'Attach files to a project inquiry, or add them to the service from the Client Portal.' });
  const price = service && SERVICE_PRICING[service.slug];
  if (!general && (!price || price.startingUsd === null)) return json(400, { error: 'This service is not available as a standalone order.' });
  const { requestId } = body;
  const quantity = general ? 1 : body.quantity;
  if (typeof requestId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId)) return json(400, { error: 'Invalid order reference.' });
  if (!general && (!Number.isInteger(quantity) || quantity < 1 || quantity > (price.unit === 'sample' ? MAX_QUOTE_SAMPLES : 1))) return json(400, { error: 'Invalid service quantity.' });
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const project = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: 'Enter a valid contact email.' });
  if (project.length < 10 || project.length > 1500) return json(400, { error: 'Describe your project and testing needs in 10–1,500 characters.' });
  // Preferred contact method and phone are optional for older clients; when given they head the notes.
  const contactMethod = body.contactMethod ?? '';
  if (!['', 'email', 'phone'].includes(contactMethod)) return json(400, { error: 'Choose email or phone as your preferred contact method.' });
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (phone.length > 40) return json(400, { error: 'Phone number is too long.' });
  if (contactMethod === 'phone' && !/\d{7,}/.test(phone.replace(/\D/g, ''))) return json(400, { error: 'Enter a phone number so the lab can call you.' });
  // New forms send first, middle and last name; older clients send one name (or none when signed in).
  const part = value => typeof value === 'string' ? value.trim() : '';
  const [first, middle, last] = [part(body.firstName), part(body.middleName), part(body.lastName)];
  const split = first || middle || last;
  if (split && (!first || !last)) return json(400, { error: 'Enter your first and last name.' });
  if ([first, middle, last].some(value => value.length > 60)) return json(400, { error: 'Name is too long.' });
  const name = split ? [first, middle, last].filter(Boolean).join(' ') : part(body.name);
  if (name.length > 120) return json(400, { error: 'Name is too long.' });
  const company = part(body.company);
  if (company.length > 160) return json(400, { error: 'Company name is too long.' });
  const header = [
    // A signed-in client's account keeps its own company; the one typed for this inquiry is noted.
    user && company && company !== (user.company ?? '') && `Company: ${company}`,
    contactMethod && `Preferred contact method: ${contactMethod === 'phone' ? 'Phone' : 'Email'}`,
    phone && `Phone: ${phone}`,
  ].filter(Boolean).join('\n');
  const notes = header ? `${header}\n\n${project}` : project;
  if (notes.length > 1600) return json(400, { error: 'Describe your project and testing needs in 10–1,500 characters.' });
  let account = null;
  if (!user) {
    const createAccount = body.createAccount === true;
    const password = typeof body.password === 'string' ? body.password : '';
    if (name.length < 1 || name.length > 120) return json(400, { error: 'Enter your name.' });
    if (createAccount && (password.length < 8 || password.length > 256)) return json(400, { error: 'Choose a password of at least 8 characters.' });
    if (!allowSignup()) return json(429, { error: 'Too many requests from this network. Please try again later or sign in.' });
    const salt = randomBytes(16).toString('hex');
    account = {
      createAccount,
      email: createAccount ? email.toLowerCase() : `inquiry-${randomBytes(16).toString('hex')}@inquiry.invalid`,
      name, company, salt,
      passwordHash: (await derive(createAccount ? password : randomBytes(32).toString('hex'), salt, 64)).toString('hex'),
    };
  }
  const requestHash = createHash('sha256').update(JSON.stringify({ service: service?.slug ?? null, quantity, email, notes })).digest('hex');
  const cents = general ? 0 : price.startingUsd * 100;
  // A request without a service is a project inquiry, kept apart from orders until the lab
  // agrees the service and price and turns it into an order.
  const table = general ? 'inquiries' : 'orders';
  let result;
  try {
    result = await transaction(db, async tx => {
      let customerId = user?.id;
      if (account && !account.createAccount) {
        // A retried request without an account reuses the contact record it created.
        const earlier = await tx.prepare(`SELECT o.id,o.customer_id FROM ${table} o JOIN customers c ON c.id=o.customer_id
          WHERE o.request_id=? AND o.request_hash=? AND c.email LIKE 'inquiry-%@inquiry.invalid'`).get(requestId, requestHash);
        if (earlier) return { id: earlier.id, customerId: earlier.customer_id, status: 200 };
      }
      if (account) {
        if (account.createAccount && await tx.prepare('SELECT id FROM customers WHERE email=?').get(account.email)) return { status: 'email-taken' };
        const created = await tx.prepare('INSERT INTO customers(email,name,company,salt,password_hash) VALUES(?,?,?,?,?) RETURNING id')
          .get(account.email, account.name, account.company, account.salt, account.passwordHash);
        customerId = Number(created.id);
        if (account.createAccount) await startSession(customerId, tx);
      }
      if (general) {
        const proposedId = 'INQ-' + randomUUID();
        const inserted = await tx.prepare(`INSERT INTO inquiries(id,customer_id,request_id,request_hash,contact_name,contact_email,company,phone,contact_method,project,created_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(customer_id,request_id) DO NOTHING RETURNING id`)
          .get(proposedId,customerId,requestId,requestHash,account ? account.name : (name || user.name),email,account ? account.company : (company || user.company || ''),phone,contactMethod,project,new Date().toISOString());
        if (inserted) {
          if (files.length) await storeInquiryFiles(db, tx, proposedId, files);
          return { id: proposedId, customerId, status: 201 };
        }
        const existing = await tx.prepare('SELECT id,request_hash FROM inquiries WHERE customer_id=? AND request_id=?').get(customerId,requestId);
        return existing?.request_hash === requestHash ? { id: existing.id, customerId, status: 200 } : { status: 409 };
      }
      const proposedId = 'HEM-' + randomUUID();
      const inserted = await tx.prepare(`INSERT INTO orders(id,customer_id,request_id,request_hash,subtotal_cents,shipping_name,shipping_email,shipping_address,notes,created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(customer_id,request_id) DO NOTHING RETURNING id`)
        .get(proposedId,customerId,requestId,requestHash,cents*quantity,account ? account.name : (name || user.name),email,'',notes,new Date().toISOString());
      if (!inserted) {
        const existing = await tx.prepare('SELECT id,request_hash FROM orders WHERE customer_id=? AND request_id=?').get(customerId,requestId);
        return existing?.request_hash === requestHash ? { id: existing.id, customerId, status: 200 } : { status: 409 };
      }
      if (service) await tx.prepare('INSERT INTO service_order_items(order_id,service_slug,name,quantity,unit,price_cents) VALUES(?,?,?,?,?,?)')
        .run(proposedId,service.slug,service.title,quantity,price.unit,cents);
      return { id: proposedId, customerId, status: 201 };
    });
  } catch (error) {
    if (account?.createAccount) clearSession();
    // Two requests racing for the same email: the UNIQUE constraint decides.
    if (account?.createAccount && /unique|23505|ER_DUP_ENTRY/i.test(`${error?.code} ${error?.message}`)) return json(409, { error: EMAIL_TAKEN });
    throw error;
  }
  if (result.status === 'email-taken') return json(409, { error: EMAIL_TAKEN });
  if (result.status === 409) return json(409,{error:'This order reference has already been used.'});
  const created = general ? { inquiry: (await customerInquiries(db,result.customerId,result.id))[0] } : { order: (await customerOrders(db,result.customerId,result.id))[0] };
  return json(result.status, account?.createAccount ? { ...created, account: { email: account.email, name: account.name, company: account.company } } : created);
}
