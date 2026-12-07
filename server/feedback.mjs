// Client feedback: a public form saves entries here; only administrators can read or delete them.
export const FEEDBACK_SCHEMA = `CREATE TABLE IF NOT EXISTS feedback(
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', email TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comments TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created_at);`;

export const feedbackDeletePath = /^\/api\/admin\/feedback\/(\d{1,15})\/delete$/;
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
  return { entry: { name, company, email, rating, comments } };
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
    const row = await db.prepare('INSERT INTO feedback(name,company,email,rating,comments,created_at) VALUES(?,?,?,?,?,?) RETURNING id')
      .get(entry.name, entry.company, entry.email, entry.rating, entry.comments, new Date().toISOString());
    return json(201, { ok: true, id: Number(row.id) });
  };
}

export async function listFeedback(db, search, limit, offset) {
  const where = "WHERE lower(f.name || ' ' || f.company || ' ' || f.email || ' ' || f.comments) LIKE ? ESCAPE '!'";
  const { total } = await db.prepare('SELECT CAST(count(*) AS INTEGER) AS total FROM feedback f ' + where).get(search);
  const feedback = await db.prepare(`SELECT f.id,f.name,f.company,f.email,f.rating,f.comments,f.created_at FROM feedback f ${where}
    ORDER BY f.created_at DESC,f.id DESC LIMIT ? OFFSET ?`).all(search, limit, offset);
  const { average } = await db.prepare('SELECT AVG(rating) AS average FROM feedback').get();
  return { feedback: feedback.map(f => ({ ...f, id: Number(f.id), rating: Number(f.rating) })), total: Number(total), average: average === null ? null : Number(average) };
}

export async function deleteFeedback(json, db, id) {
  const result = await db.prepare('DELETE FROM feedback WHERE id=?').run(Number(id));
  if (!Number(result?.changes ?? 0)) return json(404, { error: 'Feedback not found.' });
  return json(200, { deleted: Number(id) });
}
