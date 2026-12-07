// Client feedback: a public form saves entries here; only administrators can read or delete them.
export const FEEDBACK_SCHEMA = `CREATE TABLE IF NOT EXISTS feedback(
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', email TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comments TEXT NOT NULL, created_at TEXT NOT NULL,
    allow_public INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created_at);`;

export const feedbackDeletePath = /^\/api\/admin\/feedback\/(\d{1,15})\/delete$/;
export const feedbackPublishPath = /^\/api\/admin\/feedback\/(\d{1,15})\/publish$/;
/** The most entries the public Feedback page shows. */
export const PUBLIC_LIMIT = 10;

// Tables created before the publish option existed get the two columns added.
export const FEEDBACK_POSTGRES_COLUMNS = `
    ALTER TABLE feedback ADD COLUMN IF NOT EXISTS allow_public INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE feedback ADD COLUMN IF NOT EXISTS published INTEGER NOT NULL DEFAULT 0;`;
export function initializeFeedbackSqlite(db) {
  db.exec(FEEDBACK_SCHEMA);
  const columns = new Set(db.prepare('PRAGMA table_info(feedback)').all().map(c => c.name));
  for (const column of ['allow_public', 'published']) {
    if (!columns.has(column)) db.exec(`ALTER TABLE feedback ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`);
  }
}

/** Shows a person's first name and last initial, e.g. "Dana L.". */
export function displayName(name) {
  const parts = String(name).trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)[0].toUpperCase()}.` : parts[0];
}

/** Published entries for the public Feedback page: no email addresses. */
export async function publicFeedback(db) {
  const rows = await db.prepare(`SELECT id,name,company,rating,comments,created_at FROM feedback
    WHERE published=1 AND allow_public=1 ORDER BY created_at DESC,id DESC LIMIT ?`).all(PUBLIC_LIMIT);
  return rows.map(r => ({ id: Number(r.id), name: displayName(r.name), company: r.company, rating: Number(r.rating), comments: r.comments, date: String(r.created_at).slice(0, 10) }));
}

export async function setFeedbackPublished(req, json, db, id) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 1024) return json(413, { error: 'Request is too large.' }); }
  let body; try { body = JSON.parse(raw); } catch { return json(400, { error: 'Invalid JSON.' }); }
  if (typeof body?.published !== 'boolean') return json(400, { error: 'Choose publish or unpublish.' });
  const entry = await db.prepare('SELECT allow_public FROM feedback WHERE id=?').get(Number(id));
  if (!entry) return json(404, { error: 'Feedback not found.' });
  if (body.published && !Number(entry.allow_public)) return json(409, { error: 'This client did not agree to have their feedback shown on the website.' });
  await db.prepare('UPDATE feedback SET published=? WHERE id=?').run(body.published ? 1 : 0, Number(id));
  return json(200, { published: body.published });
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max + 1) : '';
}

/** Validates a feedback submission. Returns { error } or { entry }. */
export function validateFeedback(body) {
  const name = text(body?.name, 120), company = text(body?.company, 160), email = text(body?.email, 254).toLowerCase();
  const comments = text(body?.comments, 4000), rating = Number(body?.rating);
  if (!name || name.length > 120) return { error: 'Enter your name (up to 120 characters).' };
  if (company.length > 160) return { error: 'Company name must be 160 characters or fewer.' };
  if (!EMAIL.test(email) || email.length > 254) return { error: 'Enter a valid email address.' };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Choose a rating from 1 to 5.' };
  if (!comments || comments.length > 4000) return { error: 'Enter your comments (up to 4,000 characters).' };
  return { entry: { name, company, email, rating, comments, allowPublic: body?.allowPublic === true } };
}

export function createFeedbackHandler() {
  // Limits each address to 10 submissions per 15 minutes.
  const recent = new Map();
  const allow = ip => {
    const now = Date.now();
    for (const [key, times] of recent) if (times.every(t => t <= now - 900000)) recent.delete(key);
    const times = (recent.get(ip) || []).filter(t => t > now - 900000);
    if (times.length >= 10 || (!recent.has(ip) && recent.size >= 4096)) return false;
    recent.set(ip, [...times, now]);
    return true;
  };
  return async function submitFeedback(req, json, db) {
    if (!allow(req.socket.remoteAddress)) return json(429, { error: 'Too many submissions. Please try again later.' });
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (Buffer.byteLength(raw) > 12000) return json(413, { error: 'Feedback is too long.' });
    }
    let body;
    try { body = JSON.parse(raw); } catch { return json(400, { error: 'Invalid feedback request.' }); }
    // Hidden field that people leave empty; bots tend to fill it in.
    if (typeof body?.website === 'string' && body.website.trim()) return json(201, { ok: true });
    const { error, entry } = validateFeedback(body);
    if (error) return json(400, { error });
    const row = await db.prepare('INSERT INTO feedback(name,company,email,rating,comments,created_at,allow_public) VALUES(?,?,?,?,?,?,?) RETURNING id')
      .get(entry.name, entry.company, entry.email, entry.rating, entry.comments, new Date().toISOString(), entry.allowPublic ? 1 : 0);
    return json(201, { ok: true, id: Number(row.id) });
  };
}

export async function listFeedback(db, search, limit, offset) {
  const where = "WHERE lower(f.name || ' ' || f.company || ' ' || f.email || ' ' || f.comments) LIKE ? ESCAPE '!'";
  const { total } = await db.prepare('SELECT CAST(count(*) AS INTEGER) AS total FROM feedback f ' + where).get(search);
  const feedback = await db.prepare(`SELECT f.id,f.name,f.company,f.email,f.rating,f.comments,f.created_at,f.allow_public,f.published FROM feedback f ${where}
    ORDER BY f.created_at DESC,f.id DESC LIMIT ? OFFSET ?`).all(search, limit, offset);
  const { average } = await db.prepare('SELECT AVG(rating) AS average FROM feedback').get();
  return { feedback: feedback.map(f => ({ ...f, id: Number(f.id), rating: Number(f.rating), allow_public: Boolean(Number(f.allow_public)), published: Boolean(Number(f.published)) })), total: Number(total), average: average === null ? null : Number(average) };
}

export async function deleteFeedback(json, db, id) {
  const result = await db.prepare('DELETE FROM feedback WHERE id=?').run(Number(id));
  if (!Number(result?.changes ?? 0)) return json(404, { error: 'Feedback not found.' });
  return json(200, { deleted: Number(id) });
}
