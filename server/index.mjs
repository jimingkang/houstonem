import { createServer } from 'node:http';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify, parseEnv } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { databaseInfo, databaseUrl, openDatabaseUrl } from './database-url.mjs';
import { transaction } from './transactions.mjs';
import { seedPostgresDemo } from './seed-postgres.mjs';
import { addCustomer, openDatabase } from './db.mjs';
import { seedLocalAdministrator, seedTestCustomer } from './seed-test.mjs';
import { createBuiltInAdmin, upgradeSeededAdmin } from './builtin-admin.mjs';
import { createChatHandler } from './chat.mjs';
import { customerInquiries, customerOrders, migrateInquiryOrders } from './orders.mjs';
import { INQUIRY_EMAIL, submitServiceOrder } from './service-orders.mjs';
import { reportUploadPath } from './admin-actions.mjs';
import { adminOrderFilesPath, orderFilesPath, uploadOrderFiles, sendInquiryFile, sendOrderFile } from './order-files.mjs';
import { serveAdmin } from './admin.mjs';
import { clientZipPath, sendReport, reportCount, reportFilesPath, reportTree, sendFolderZip } from './report-files.mjs';
import { createFeedbackHandler, publicFeedback } from './feedback.mjs';
import { createStaticHandler } from './static.mjs';
const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest('hex');
function asCustomer(user) {
  // Contacts from quote requests sent without an account have a placeholder email and cannot sign in.
  const inquiry = INQUIRY_EMAIL.test(user.email ?? '');
  return { ...user, email: inquiry ? '' : user.email, portalAccount: !inquiry, isAdmin: !inquiry && Boolean(user.isAdmin) };
}
export function createPortalServer(db = openDatabase(), options = {}) {
  const chat = createChatHandler(options.chat);
  const submitFeedback = createFeedbackHandler();
  const site = options.staticDir ? createStaticHandler(options.staticDir, { noCache: process.env.STATIC_NO_CACHE === '1' }) : null;
  const attempts = new Map();
  // Limits how many new accounts one address can open through quote requests.
  const signupAttempts = new Map();
  const allowSignup = ip => {
    const now = Date.now();
    for (const [key, limit] of signupAttempts) if (limit.until <= now) signupAttempts.delete(key);
    const limit = signupAttempts.get(ip) || { count: 0, until: now + 900000 };
    if (limit.count >= 20 || (!signupAttempts.has(ip) && signupAttempts.size >= 4096)) return false;
    limit.count++;
    signupAttempts.set(ip, limit);
    return true;
  };
  const sessionCookie = async (res, customerId, seconds, target = db) => {
    const session = randomBytes(32).toString('hex');
    await target.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
    await target.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session), customerId, Date.now() + seconds * 1000);
    res.setHeader('Set-Cookie', `hem_session=${session}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${seconds}${process.env.NODE_ENV==='production'?'; Secure':''}`);
  };
  const builtInAdmin = createBuiltInAdmin(options.builtInAdmin);
  const dummySalt = randomBytes(16).toString('hex');
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const json = (status, body) => { res.writeHead(status, {'Content-Type':'application/json'}); res.end(JSON.stringify(body)); };
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      if (site && path !== '/api' && !path.startsWith('/api/')) return site(req,res,path);
      if (req.method === 'POST') {
        const origin = req.headers.origin;
        // Behind an HTTPS proxy the browser origin is https:// while the request reaches Node as http://.
        const allowed = process.env.APP_ORIGIN ? [process.env.APP_ORIGIN] : [`http://${req.headers.host}`,`https://${req.headers.host}`];
        if (origin && !allowed.includes(origin)) return json(403,{error:'Invalid request origin.'});
        const media = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
        const requiredMedia = reportUploadPath.test(path) || reportFilesPath.test(path) || orderFilesPath.test(path) || adminOrderFilesPath.test(path) ? 'multipart/form-data' : 'application/json';
        // An inquiry with attachments arrives as multipart (payload JSON + files); without them as JSON.
        const inquiryUpload = path === '/api/service-orders' && media === 'multipart/form-data';
        if (media !== requiredMedia && !inquiryUpload) return json(415,{error:'Expected ' + requiredMedia + '.'});
      }
      const token = /(?:^|;\s*)hem_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
      const user = builtInAdmin.verify(token) || token && await db.prepare('SELECT c.id,c.email,c.name,c.company,EXISTS(SELECT 1 FROM administrators a WHERE a.customer_id=c.id) AS "isAdmin" FROM sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=? AND s.expires>?').get(hash(token),Date.now());
      if (path.startsWith('/api/admin/')) return await serveAdmin(req,res,json,db,user && asCustomer(user),url,asCustomer,options.databaseInfo);
      if (path === '/api/service-orders' && req.method === 'POST') return await submitServiceOrder(req,json,db,user && !user.builtIn ? asCustomer(user) : null,{ allowSignup: () => allowSignup(req.socket.remoteAddress), startSession: (customerId, tx) => sessionCookie(res, customerId, 8 * 60 * 60, tx), clearSession: () => res.removeHeader('Set-Cookie') });
      if (path === '/api/feedback' && req.method === 'GET') return json(200,{feedback:await publicFeedback(db)});
      if (path === '/api/feedback' && req.method === 'POST') return await submitFeedback(req,json,db);
      if (path === '/api/chat' && req.method === 'POST') return await chat(req,json,db,user);
      if (path === '/api/login' && req.method === 'POST') {
        const ip = req.socket.remoteAddress;
        const recent = (attempts.get(ip) || []).filter(t => t > Date.now()-900000);
        if (recent.length >= 10) return json(429,{error:'Too many attempts. Please try again in 15 minutes.'});
        attempts.set(ip,[...recent,Date.now()]);
        let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 4096) return json(413,{error:'Request too large.'}); }
        let body; try { body=JSON.parse(raw); } catch { return json(400,{error:'Invalid request.'}); }
        if (typeof body?.email !== 'string' || typeof body.password !== 'string' || body.password.length>256) return json(400,{error:'Email and password required.'});
        if (builtInAdmin.matches(body.email, body.password)) {
          attempts.delete(ip);
          const seconds = 8 * 60 * 60;
          res.setHeader('Set-Cookie', `hem_session=${builtInAdmin.token(seconds)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${seconds}${process.env.NODE_ENV==='production'?'; Secure':''}`);
          return json(200,{ok:true});
        }
        const customer = await db.prepare('SELECT * FROM customers WHERE email=?').get(body.email.trim().toLowerCase());
        const candidate = await derive(body.password,customer?.salt || dummySalt,64);
        if (!customer || !timingSafeEqual(candidate,Buffer.from(customer.password_hash,'hex'))) return json(401,{error:'Email or password is incorrect.'});
        attempts.delete(ip);
        await sessionCookie(res, customer.id, 8 * 60 * 60);
        return json(200,{ok:true});
      }
      // Forms ask who is signed in; a logged-out visitor is a normal answer, not an error.
      if (path === '/api/session' && req.method === 'GET') return json(200,{customer:user?asCustomer(user):null});
      if (!user) return json(401,{error:'Please sign in to your client account.'});
      if (path === '/api/logout' && req.method === 'POST') {
        await db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));
        res.setHeader('Set-Cookie',`hem_session=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${process.env.NODE_ENV==='production'?'; Secure':''}`);
        return json(200,{ok:true});
      }
      if (path === '/api/portal' && req.method === 'GET') return json(200,{customer:asCustomer(user),report_count:await reportCount(db,user.id),orders:await customerOrders(db,user.id),inquiries:await customerInquiries(db,user.id),subscriptions:await db.prepare('SELECT id,service,plan,status,renewal_date FROM subscriptions WHERE customer_id=?').all(user.id),reports:await db.prepare('SELECT id,title,sample_id,analysis,status,issued_at,filename FROM reports WHERE customer_id=? ORDER BY id DESC').all(user.id)});
      // The client's report folders and files, read-only.
      if (path === '/api/reports/files' && req.method === 'GET') return json(200,await reportTree(db,user.id,{client:true}));
      // A whole folder of the client's own reports as one .zip.
      const zip = req.method === 'GET' && clientZipPath.exec(path);
      if (zip) return await sendFolderZip(res,json,db,user.id,zip[1],{client:true});
      if (orderFilesPath.test(path) && req.method === 'POST') return await uploadOrderFiles(req,json,db,user,path);
      if (req.method === 'GET' && await sendOrderFile(res,json,db,path,user.id)) return;
      if (req.method === 'GET' && await sendInquiryFile(res,json,db,path,user.id)) return;
      const match = /^\/api\/reports\/(\d+)\/download$/.exec(path);
      if (match && req.method === 'GET') {
        const report = await db.prepare("SELECT id,filename,mime FROM reports WHERE id=? AND customer_id=? AND status='Ready' AND content IS NOT NULL").get(Number(match[1]),user.id);
        if (!report) return json(404,{error:'Report not available.'});
        return await sendReport(res,db,{id:Number(report.id),filename:report.filename},report.mime || 'application/octet-stream');
      }
      return json(404,{error:'Not found.'});
    } catch (error) { console.error(error); if (!res.headersSent) json(500,{error:'Unable to complete request. Please try again.'}); else res.end(); }
  });
}
// Opens the database and starts serving the site and /api. `npm start` runs this
// file directly; hosts that load a CommonJS startup file (cPanel) call it from app.cjs.
export async function startServer() {
  // Node's --env-file preserves inherited empty variables; use local values for those.
  if (existsSync('.env.local')) {
    for (const [key,value] of Object.entries(parseEnv(readFileSync('.env.local','utf8')))) {
      if (!process.env[key]?.trim()) process.env[key]=value;
    }
  }
  // This marker is packaged only for the separately authorized demo deployment.
  // Demo startup always uses a separate database directory, even if DATA_DIR is set.
  const demo = existsSync('deploy/pocketbay-demo.enabled');
  let db, url;
  try { url = databaseUrl(); } catch (error) { console.error('Database settings:', error.message); process.exit(1); }
  const external = Boolean(url);
  const schema = process.env.DATABASE_SCHEMA || 'houstonem_demo';
  // In production a missing database setting is an error, not a silent switch to an
  // SQLite file that a redeploy could replace. ALLOW_SQLITE=1 (or DATA_DIR) opts in.
  const production = process.env.NODE_ENV === 'production';
  const sqliteChosen = Boolean(process.env.DATA_DIR || process.env.POCKETBAY_DATA_DIR || process.env.ALLOW_SQLITE === '1');
  if (!external && production && !demo && !sqliteChosen) {
    console.error('Database initialization failed: no database is configured. Set DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD '
      + '(or DATABASE_URL) in the hosting panel, then restart. To use a local SQLite file instead, set ALLOW_SQLITE=1.');
    process.exit(1);
  }
  // SQLite chosen in production without DATA_DIR lives outside the app folder, so uploading a new version never replaces it.
  const sqliteDir = demo ? resolve(process.env.POCKETBAY_DATA_DIR || 'server/data', 'demo')
    : process.env.DATA_DIR || process.env.POCKETBAY_DATA_DIR || (production ? join(homedir(), 'houstonem-data') : resolve('server/data'));
  let info;
  try { info = external ? databaseInfo(url, schema) : { kind: 'SQLite', file: join(sqliteDir, 'portal.sqlite'), label: `SQLite file ${join(sqliteDir, 'portal.sqlite')}` }; }
  catch (error) { console.error('Database settings:', error.message); process.exit(1); }
  try {
    db = external ? await openDatabaseUrl(url, schema) : openDatabase(sqliteDir);
    if (external && process.env.DATABASE_SEED_DEMO === '1') await seedPostgresDemo(db, schema);
    if (!external && (demo || process.env.NODE_ENV !== 'production')) seedTestCustomer(db);
    if (!external && (demo || (process.env.NODE_ENV === 'development' && process.env.HOST === '127.0.0.1'))) seedLocalAdministrator(db);
    if (await upgradeSeededAdmin(db)) console.log('Changed the password of the database account "admin" from the old default to the administrator password.');
    if (process.env.ADMIN_BOOTSTRAP !== '0') console.warn(`Built-in administrator "admin" is on (password: ${process.env.ADMIN_BOOTSTRAP_PASSWORD ? 'ADMIN_BOOTSTRAP_PASSWORD' : 'the default administrator password'}). Set ADMIN_BOOTSTRAP=0 to turn it off.`);
    const moved = await migrateInquiryOrders(db);
    if (moved) console.log(`Moved ${moved} project inquiries saved as orders to inquiries.`);
    console.log(`Database: ${info.label}${external ? ' (tables created if missing; existing data is kept)' : ''}`);
  } catch (error) {
    console.error('Database initialization failed:', error.code || error.name);
    await db?.close();
    process.exit(1);
  }
  // One process serves both the built site and /api. Hosts such as PocketBay set PORT and need 0.0.0.0.
  const port = Number(process.env.PORT || 3000), host = process.env.HOST || '0.0.0.0';
  const server=createPortalServer(db,{staticDir:process.env.STATIC_DIR ?? 'dist/houston-em',databaseInfo:info});
  server.listen(port,host,()=>console.log(`Houston EM site and API listening on http://${host}:${port}`));
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await startServer();
