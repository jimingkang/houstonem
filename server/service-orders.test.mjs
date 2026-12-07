import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { openDatabase, addCustomer } from './db.mjs';
import { migrateInquiryOrders, updateOrderStatus } from './orders.mjs';
import { createPortalServer } from './index.mjs';

test('service quote requests keep internal estimates, hide prices, preserve old orders and stay private', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-service-orders-'));
  const db = openDatabase(dir);
  const buyer = addCustomer(db, 'buyer@example.com', 'buyer-password-123', 'Buyer', 'Buyer Inc');
  addCustomer(db, 'other@example.com', 'other-password-123', 'Other', 'Other Inc');
  db.prepare("INSERT INTO products VALUES ('legacy','SKU-1','Accessory','Storage','Historical product','box',2000,3,'box',1,1)").run();
  db.prepare("INSERT INTO orders VALUES ('legacy-order',?,'legacy-key','legacy-hash','Awaiting lab confirmation',2000,'USD','Buyer','buyer@example.com','Historical address','','2026-01-01')").run(buyer);
  db.prepare("INSERT INTO order_items VALUES ('legacy-order','legacy','Accessory','SKU-1',1,2000,1)").run();
  db.prepare('INSERT INTO subscriptions(customer_id,service,plan,status) VALUES(?,?,?,?)').run(buyer,'EDS','Standard','Active');
  const report = Number(db.prepare('INSERT INTO reports(customer_id,title,sample_id,analysis,status,filename,content) VALUES(?,?,?,?,?,?,?)').run(buyer,'EDS report','Sample A','EDS','Ready','eds.pdf',Buffer.from('%PDF-test')).lastInsertRowid);
  const staff = addCustomer(db, 'admin@example.com', 'admin-password-123', 'Lab Administrator', 'HEM');
  db.prepare('INSERT INTO administrators VALUES (?)').run(staff);
  const server = createPortalServer(db);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, cookie, extra = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...extra }, body: JSON.stringify(body) });
  const order = () => ({ requestId: randomUUID(), service: 'eds', quantity: 3, email: 'buyer@example.com', notes: 'Three mounted metal samples for elemental analysis.', price_cents: 1 });
  const signIn = async (email, password) => {
    const response = await post('/api/login', { email, password });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  };
  const portal = async cookie => (await fetch(base + '/api/portal', { headers: { Cookie: cookie } })).json();
  try {
    const cookie = await signIn('buyer@example.com', 'buyer-password-123');
    assert.equal((await post('/api/shop/orders', {}, cookie)).status, 404);
    assert.equal((await post('/api/service-orders', order(), cookie, { Origin: 'https://elsewhere.example' })).status, 403);
    for (const invalid of [{service:'unknown'}, {service:'gold-sputtering'}, {service:'failure-analysis',quantity:2}, {quantity:0}, {quantity:101}, {quantity:1.5}, {email:'bad'}, {notes:'   '}, {requestId:'bad'}]) {
      assert.equal((await post('/api/service-orders', {...order(),...invalid}, cookie)).status, 400);
    }
    const body = order();
    const responses = await Promise.all([post('/api/service-orders', body, cookie),post('/api/service-orders', body, cookie)]);
    assert.deepEqual(responses.map(r => r.status).sort(), [200,201]);
    const [{ order: saved }, { order: retried }] = await Promise.all(responses.map(r => r.json()));
    assert.equal(saved.id, retried.id);
    assert.equal(saved.status, 'Awaiting lab confirmation');
    assert.equal(saved.subtotal_cents, undefined);
    assert.equal(saved.items[0].unit, 'sample');
    assert.equal(saved.items[0].quantity, 3);
    assert.equal(saved.items[0].price_cents, undefined);
    assert.equal(db.prepare('SELECT subtotal_cents FROM orders WHERE id=?').get(saved.id).subtotal_cents, 75000);
    assert.equal(db.prepare('SELECT price_cents FROM service_order_items WHERE order_id=?').get(saved.id).price_cents, 25000);
    assert.equal((await post('/api/service-orders', {...body, quantity: 4}, cookie)).status, 409);
    const history = await portal(cookie);
    assert.equal(history.orders.length, 2);
    assert.equal(history.orders.find(o => o.id === 'legacy-order').items[0].name, 'Accessory');
    assert.equal(history.orders.find(o => o.id === saved.id).shipping_email, undefined);
    assert.ok(!JSON.stringify(history.orders).includes('_cents'), 'portal must not expose prices');
    const other = await signIn('other@example.com', 'other-password-123');
    assert.deepEqual((await portal(other)).orders, []);
    assert.equal((await post('/api/guest-session', {})).status, 401, 'guest accounts no longer exist');

    // A visitor without an account requests a quote; that creates their Client Portal account.
    const newClient = { name: 'New Client', company: 'Client Co', password: 'client-password-123', createAccount: true };
    assert.equal((await post('/api/service-orders', order())).status, 400, 'visitors must give a name and password');
    assert.equal((await post('/api/service-orders', { ...order(), ...newClient, password: 'short' })).status, 400);
    const taken = await post('/api/service-orders', { ...order(), ...newClient });
    assert.equal(taken.status, 409, 'an email that already has an account must sign in');
    assert.match((await taken.json()).error, /Sign in/);
    assert.equal(taken.headers.get('set-cookie'), null);
    const visitorBody = { ...order(), ...newClient, email: 'New.Client@Example.com' };
    const visitorOrder = await post('/api/service-orders', visitorBody);
    assert.equal(visitorOrder.status, 201);
    const guestCookie = visitorOrder.headers.get('set-cookie').split(';')[0];
    const visitorResult = await visitorOrder.json();
    const guestOrderId = visitorResult.order.id;
    assert.deepEqual(visitorResult.account, { email: 'new.client@example.com', name: 'New Client', company: 'Client Co' });
    assert.equal((await post('/api/service-orders', visitorBody, guestCookie)).status, 200, 'a retry from the new session stays idempotent');
    const signedUp = await portal(guestCookie);
    assert.equal(signedUp.customer.email, 'new.client@example.com');
    assert.equal(signedUp.customer.guest, undefined);
    assert.deepEqual(signedUp.orders.map(o => o.id), [guestOrderId]);
    const clientCookie = await signIn('new.client@example.com', 'client-password-123');
    assert.deepEqual((await portal(clientCookie)).orders.map(o => o.id), [guestOrderId]);
    assert.ok(!(await portal(cookie)).orders.some(o => o.id === guestOrderId));
    const guestCustomer = { id: signedUp.customer.id };

    // Without "create an account" the request is filed under a contact that cannot sign in.
    const inquiryBody = { ...order(), name: 'Walk In', company: '', email: 'buyer@example.com' };
    assert.equal((await post('/api/service-orders', { ...inquiryBody, name: '' })).status, 400, 'a name is still required');
    const inquiry = await post('/api/service-orders', inquiryBody);
    assert.equal(inquiry.status, 201);
    assert.equal(inquiry.headers.get('set-cookie'), null, 'no account means no session');
    const inquiryResult = await inquiry.json();
    assert.equal(inquiryResult.account, undefined);
    const retriedInquiry = await post('/api/service-orders', inquiryBody);
    assert.equal(retriedInquiry.status, 200, 'retrying the same request does not file it twice');
    assert.equal((await retriedInquiry.json()).order.id, inquiryResult.order.id);
    const contact = db.prepare('SELECT c.email,c.name FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.id=?').get(inquiryResult.order.id);
    assert.match(contact.email, /^inquiry-[a-f0-9]{32}@inquiry\.invalid$/);
    assert.equal(contact.name, 'Walk In');
    assert.equal(db.prepare('SELECT shipping_email FROM orders WHERE id=?').get(inquiryResult.order.id).shipping_email, 'buyer@example.com');
    assert.ok(!(await portal(cookie)).orders.some(o => o.id === inquiryResult.order.id), 'typing an email never exposes requests to that account');

    const adminGet = (resource, auth) => fetch(base + '/api/admin/' + resource, { headers: auth ? { Cookie: auth } : {} });
    for (const resource of ['customers', 'orders']) {
      assert.equal((await adminGet(resource)).status, 401);
      for (const auth of [cookie, other, guestCookie]) assert.equal((await adminGet(resource, auth)).status, 403);
    }
    const admin = await signIn('admin@example.com', 'admin-password-123');
    assert.equal((await portal(admin)).customer.isAdmin, true);
    const customers = await (await adminGet('customers', admin)).json();
    assert.equal(customers.total, 5);
    assert.equal(customers.customers.find(c => c.id === guestCustomer.id).name, 'New Client');
    assert.equal(customers.customers.find(c => c.id === buyer).order_count, 2);
    assert.ok(customers.customers.every(c => !('password_hash' in c) && !('salt' in c)));
    assert.equal((await (await adminGet('customers?q=buyer%40example.com', admin)).json()).total, 1);
    const orders = await (await adminGet('orders', admin)).json();
    assert.equal(orders.total, 4);
    const guestRow = orders.orders.find(o => o.id === guestOrderId);
    assert.equal(guestRow.customer_name, 'New Client');
    assert.equal(guestRow.shipping_email, 'New.Client@Example.com');
    assert.match(guestRow.notes, /mounted metal samples/);
    assert.equal(guestRow.items[0].quantity, 3);
    assert.ok(!('request_hash' in guestRow));
    assert.equal((await (await adminGet('orders?customerId=' + buyer, admin)).json()).total, 2);
    assert.equal((await adminGet('orders?customerId=invalid', admin)).status, 400);
    assert.equal((await post('/api/admin/orders', {}, admin)).status, 405);
    for (const auth of [cookie, guestCookie]) {
      assert.equal((await adminGet('customers/' + buyer, auth)).status, 403);
      assert.equal((await adminGet('reports/' + report + '/download', auth)).status, 403);
    }
    const record = await (await adminGet('customers/' + buyer, admin)).json();
    assert.equal(record.customer.id, buyer);
    assert.equal(record.subscriptions[0].service, 'EDS');
    assert.equal(record.reports[0].title, 'EDS report');
    assert.equal(record.reports[0].has_file, 1);
    assert.equal(record.reports[0].content, undefined);
    assert.equal(record.orders.length, 2);
    const download = await adminGet('reports/' + report + '/download', admin);
    assert.equal(download.status, 200);
    assert.equal(await download.text(), '%PDF-test');
    const subscriptionPath = '/api/admin/customers/' + buyer + '/subscriptions';
    const reportPath = '/api/admin/customers/' + buyer + '/reports';
    const statusPath = '/api/admin/orders/' + saved.id + '/status';
    const subscription = { service: 'Micro FT-IR', plan: 'Monthly', renewal_date: '2027-02-28' };
    const uploadReport = (auth, filename, content) => {
      const form = new FormData();
      form.set('title','Published microscopy report');
      form.set('sample_id','Sample B');
      form.set('analysis','SEM');
      form.set('file',new Blob([content],{type:'application/pdf'}),filename);
      return fetch(base + reportPath, { method:'POST', headers:auth ? { Cookie:auth } : {}, body:form });
    };
    for (const auth of [undefined, cookie, guestCookie]) {
      const expected = auth ? 403 : 401;
      assert.equal((await post(subscriptionPath, subscription, auth)).status, expected);
      assert.equal((await uploadReport(auth, 'report.pdf', '%PDF-test')).status, expected);
      assert.equal((await post(statusPath, {status:'Cancelled'}, auth)).status, expected);
    }
    assert.equal((await post(subscriptionPath, subscription, admin, { Origin: 'https://elsewhere.example' })).status, 403);
    assert.equal((await post(subscriptionPath, {...subscription,renewal_date:'2027-02-30'}, admin)).status, 400);
    assert.equal((await post('/api/admin/customers/999999/subscriptions', subscription, admin)).status, 404);
    const added = await post(subscriptionPath, subscription, admin);
    assert.equal(added.status, 201);
    const subscriptionId = (await added.json()).id;
    assert.equal((await uploadReport(admin, 'fake.pdf', 'not a PDF')).status, 400);
    const published = await uploadReport(admin, 'customer report.pdf', '%PDF-published');
    assert.equal(published.status, 201);
    const publishedId = (await published.json()).id;
    assert.equal((await post(statusPath, {status:'Fulfilled'}, admin)).status, 409);
    assert.equal((await post(statusPath, {status:'Confirmed - awaiting payment'}, admin)).status, 200);
    const updated = await portal(cookie);
    assert.ok(updated.subscriptions.some(s => s.id === subscriptionId && s.renewal_date === subscription.renewal_date));
    assert.ok(updated.reports.some(r => r.id === publishedId && r.status === 'Ready'));
    assert.equal(updated.orders.find(o => o.id === saved.id).status, 'Confirmed - awaiting payment');
    for (const auth of [other, guestCookie]) {
      const isolated = await portal(auth);
      assert.ok(!isolated.subscriptions.some(s => s.id === subscriptionId));
      assert.ok(!isolated.reports.some(r => r.id === publishedId));
      assert.ok(!isolated.orders.some(o => o.id === saved.id));
      assert.equal((await fetch(base + '/api/reports/' + publishedId + '/download', {headers:{Cookie:auth}})).status,404);
    }
    const publishedDownload = await fetch(base + '/api/reports/' + publishedId + '/download', {headers:{Cookie:cookie}});
    assert.equal(publishedDownload.status,200);
    assert.equal(await publishedDownload.text(),'%PDF-published');

    db.prepare('DELETE FROM administrators WHERE customer_id=?').run(staff);
    assert.equal((await adminGet('orders', admin)).status, 403);

    await updateOrderStatus(db, saved.id, 'Confirmed - awaiting payment');
    assert.equal((await portal(cookie)).orders.find(o => o.id === saved.id).status, 'Confirmed - awaiting payment');
    await updateOrderStatus(db, 'legacy-order', 'Cancelled');
    await updateOrderStatus(db, 'legacy-order', 'Cancelled');
    assert.equal(db.prepare("SELECT stock FROM products WHERE id='legacy'").get().stock, 4);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
    rmSync(dir, { recursive: true });
  }
});

test('project inquiries are kept apart from orders until the lab turns one into an order', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-inquiries-'));
  const db = openDatabase(dir);
  const server = createPortalServer(db);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = body => fetch(base + '/api/service-orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const inquiry = () => ({ requestId: randomUUID(), firstName: 'Ada', middleName: 'K', lastName: 'Lovelace', company: '', email: 'ada@example.com', phone: '713-555-0100', contactMethod: 'phone', notes: 'Sample: metal tube\nProblem statement: failure analysis' });
  try {
    for (const invalid of [{ lastName: '' }, { firstName: '' }, { contactMethod: 'fax' }, { contactMethod: 'phone', phone: '' }, { service: 'unknown' }, { notes: 'short' }]) {
      assert.equal((await post({ ...inquiry(), ...invalid })).status, 400, JSON.stringify(invalid));
    }
    const response = await post(inquiry());
    assert.equal(response.status, 201);
    const { inquiry: sent, order: notAnOrder } = await response.json();
    assert.equal(notAnOrder, undefined, 'an inquiry is not an order');
    assert.match(sent.id, /^INQ-/);
    assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n, 0);
    const stored = db.prepare('SELECT i.contact_name,i.contact_method,i.phone,i.project,i.status,c.name FROM inquiries i JOIN customers c ON c.id=i.customer_id WHERE i.id=?').get(sent.id);
    assert.deepEqual({ ...stored }, { contact_name: 'Ada K Lovelace', contact_method: 'phone', phone: '713-555-0100', project: 'Sample: metal tube\nProblem statement: failure analysis', status: 'Open', name: 'Ada K Lovelace' });
    assert.equal((await post({ ...inquiry(), middleName: '', contactMethod: 'email', phone: '' })).status, 201);

    addCustomer(db, 'client@example.com', 'client-password-123', 'Grace Hopper', 'Navy');
    const login = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'client@example.com', password: 'client-password-123' }) });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const clientPost = body => fetch(base + '/api/service-orders', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) });
    const signedIn = await clientPost({ ...inquiry(), firstName: 'Grace', middleName: 'B', lastName: 'Hopper', company: 'Lab X', contactMethod: 'email', phone: '' });
    assert.equal(signedIn.status, 201);
    const clientInquiry = (await signedIn.json()).inquiry;
    assert.equal(clientInquiry.contact_name, 'Grace B Hopper');
    assert.equal(clientInquiry.company, 'Lab X');
    assert.equal(db.prepare("SELECT company FROM customers WHERE email='client@example.com'").get().company, 'Navy', 'the account keeps its company');
    const portal = async () => (await fetch(base + '/api/portal', { headers: { Cookie: cookie } })).json();
    assert.deepEqual((await portal()).orders, []);
    assert.equal((await portal()).inquiries[0].id, clientInquiry.id);

    const staff = addCustomer(db, 'staff@example.com', 'staff-password-123', 'Staff', 'HEM');
    db.prepare('INSERT INTO administrators VALUES (?)').run(staff);
    const staffLogin = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'staff@example.com', password: 'staff-password-123' }) });
    const staffCookie = staffLogin.headers.get('set-cookie').split(';')[0];
    const adminPost = (path, body) => fetch(base + '/api/admin/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: staffCookie }, body: JSON.stringify(body) });
    const listed = await (await fetch(base + '/api/admin/inquiries', { headers: { Cookie: staffCookie } })).json();
    assert.equal(listed.total, 3);

    // The agreed service and price turn the inquiry into a confirmed order holding the inquiry details.
    for (const invalid of [{ service: 'unknown' }, { quantity: 0 }, { totalUsd: -1 }, { totalUsd: '5' }]) {
      assert.equal((await adminPost(`inquiries/${clientInquiry.id}/order`, { service: 'eds', quantity: 2, totalUsd: 900, ...invalid })).status, 400, JSON.stringify(invalid));
    }
    const converted = await adminPost(`inquiries/${clientInquiry.id}/order`, { service: 'eds', quantity: 2, totalUsd: 900 });
    assert.equal(converted.status, 201);
    const { orderId } = await converted.json();
    assert.equal((await adminPost(`inquiries/${clientInquiry.id}/order`, { service: 'eds', quantity: 2, totalUsd: 900 })).status, 409, 'an inquiry becomes one order');
    const after = await portal();
    const order = after.orders.find(entry => entry.id === orderId);
    assert.equal(order.status, 'Confirmed - awaiting payment');
    assert.equal(order.quoted_total, 900);
    assert.equal(order.items[0].name, 'Micro Chemical Analysis (EDS)');
    assert.equal(order.items[0].quantity, 2);
    assert.match(order.notes, new RegExp(`^From project inquiry ${clientInquiry.id} .*\\nCompany: Lab X\\nPreferred contact method: Email\\n\\nSample: metal tube`));
    assert.deepEqual({ status: after.inquiries[0].status, order_id: after.inquiries[0].order_id }, { status: 'Ordered', order_id: orderId });
    assert.equal((await adminPost(`inquiries/${sent.id}/status`, { status: 'Closed' })).status, 200);
    assert.equal((await adminPost(`inquiries/${clientInquiry.id}/status`, { status: 'Open' })).status, 409, 'an ordered inquiry stays ordered');

    // A client can choose a service for their own open inquiry; the lab then confirms the price.
    const another = (await (await clientPost({ ...inquiry(), firstName: 'Grace', lastName: 'Hopper', contactMethod: 'email', phone: '', notes: 'Sample: polymer film, identify it' })).json()).inquiry;
    const choose = (id, body, extra = cookie) => fetch(base + `/api/inquiries/${id}/service`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: extra }, body: JSON.stringify(body) });
    assert.equal((await choose(sent.id, { service: 'micro-ftir', quantity: 1 })).status, 404, 'only your own inquiries');
    assert.equal((await choose(another.id, { service: 'gold-sputtering', quantity: 1 })).status, 400);
    const chosen = await choose(another.id, { service: 'micro-ftir', quantity: 1 });
    assert.equal(chosen.status, 201);
    const chosenOrder = (await chosen.json()).order;
    assert.equal(chosenOrder.status, 'Awaiting lab confirmation');
    assert.match(chosenOrder.notes, /Sample: polymer film, identify it$/);
    assert.equal((await portal()).inquiries.find(entry => entry.id === another.id).order_id, chosenOrder.id);
    assert.equal((await choose(another.id, { service: 'micro-ftir', quantity: 1 })).status, 409);

    // A service request is an order from the start; its one client-facing price is set before confirmation.
    const request = await clientPost({ requestId: randomUUID(), service: 'eds', quantity: 1, email: 'client@example.com', contactMethod: 'email', notes: 'EDS on a weld cross-section' });
    assert.equal(request.status, 201);
    const requested = (await request.json()).order;
    const mine = async () => (await portal()).orders.find(o => o.id === requested.id);
    assert.equal((await mine()).quoted_total, null, 'no price before the lab confirms');
    assert.equal((await adminPost(`orders/${requested.id}/price`, { totalUsd: -1 })).status, 400);
    assert.equal((await adminPost(`orders/${requested.id}/price`, { totalUsd: 1234.5 })).status, 200);
    assert.equal((await mine()).quoted_total, null);
    assert.equal((await adminPost(`orders/${requested.id}/status`, { status: 'Confirmed - awaiting payment' })).status, 200);
    assert.equal((await mine()).quoted_total, 1234.5);
    assert.equal((await adminPost(`orders/${requested.id}/price`, { totalUsd: 1 })).status, 409, 'confirmation fixes the price');
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
    rmSync(dir, { recursive: true });
  }
});

test('inquiries saved as orders before the inquiries table move to inquiries', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-inquiry-migration-'));
  const db = openDatabase(dir);
  try {
    const customer = addCustomer(db, 'old@example.com', 'old-password-123', 'Old Client', 'Old Co');
    const insert = db.prepare("INSERT INTO orders(id,customer_id,request_id,request_hash,status,subtotal_cents,shipping_name,shipping_email,shipping_address,notes,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
    insert.run('HEM-aaa', customer, 'r1', 'h1', 'Awaiting lab confirmation', 0, 'Old Client', 'old@example.com', '', 'Preferred contact method: Phone\nPhone: 713-555-0100\n\nSample: debris', '2026-12-07T10:00:00Z');
    insert.run('HEM-bbb', customer, 'r2', 'h2', 'Confirmed - awaiting payment', 0, 'Old Client', 'old@example.com', '', 'Confirmed one', '2026-12-07T11:00:00Z');
    insert.run('HEM-ccc', customer, 'r3', 'h3', 'Awaiting lab confirmation', 0, 'Old Client', 'old@example.com', '', 'Has a service', '2026-12-07T12:00:00Z');
    db.prepare("INSERT INTO service_order_items VALUES ('HEM-ccc','sem','Scanning Electron Microscopy',1,'sample',0)").run();
    assert.equal(await migrateInquiryOrders(db), 1);
    assert.equal(await migrateInquiryOrders(db), 0, 'running again changes nothing');
    assert.deepEqual(db.prepare('SELECT id FROM orders ORDER BY id').all().map(row => row.id), ['HEM-bbb', 'HEM-ccc']);
    const moved = db.prepare('SELECT id,contact_method,phone,company,project,status FROM inquiries').get();
    assert.deepEqual({ ...moved }, { id: 'INQ-aaa', contact_method: 'phone', phone: '713-555-0100', company: 'Old Co', project: 'Sample: debris', status: 'Open' });
  } finally {
    db.close();
    rmSync(dir, { recursive: true });
  }
});
