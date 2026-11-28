// =====================================================================
//  ACME Employee Portal - FIXED (REMEDIATED) BUILD
//  Visio Spark 2026 lab target. Runs on 127.0.0.1:5000 ONLY.
//  Each remediation is marked "FIX (Vn)". Passing the five lab tests does
//  NOT make this application production-secure.
// =====================================================================
import express from 'express';
import session from 'express-session';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDb } from './db.js';
import { seedUsers } from './seed.js';
import { verifyPassword } from './passwords.js';
import User from './models/User.js';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 5000; // override with PORT (e.g. 5002) for a side-by-side demo
const BUILD = 'FIXED';
export const ADMIN_MARKER = 'ADMIN-ONLY-MARKER-7F3A';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'client', 'dist');

// FIX (V1, defence in depth): Mongoose strips query operators ($ne, $gt, ...)
// that arrive inside filter values, so user input can never become an operator.
mongoose.set('sanitizeFilter', true);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false })); // no nested objects from forms
app.use(session({
  // Strong random secret per start (or SESSION_SECRET from the environment).
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  name: 'portal.sid',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict', maxAge: 60 * 60 * 1000 },
}));

const publicUser = (u) => ({
  id: u.uid, username: u.username, role: u.role,
  display_name: u.display_name, email: u.email,
});

const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// FIX (V3/V4): identity and role always come from the trusted database
// record of the session's user - never from the request.
async function currentUser(req) {
  if (!req.session.userId) return null;
  return User.findOne({ uid: req.session.userId });
}

async function requireLogin(req, res, next) {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    req.user = user;
    next();
  } catch (err) { next(err); }
}

// FIX (V1 + V2): ONE shared authentication routine used by every login path.
// - rejects anything that is not a plain string (blocks {"$ne": null})
// - looks the user up by username only, with a parameterised filter
// - verifies the password against the salted scrypt hash
async function authenticate(username, password) {
  if (typeof username !== 'string' || typeof password !== 'string') return null;
  if (!username || !password || username.length > 64 || password.length > 128) return null;
  const user = await User.findOne({ username: { $eq: username } });
  if (!user || !verifyPassword(password, user.password)) return null;
  return user;
}

// Session fixation protection: issue a new session ID on login.
function startSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = user.uid; // only the ID is stored; role is re-read from DB
      resolve();
    });
  });
}

app.get('/api/health', (req, res) => {
  res.set('Cache-Control', 'no-store'); // badge must always reflect the LIVE build
  res.json({ app: 'employee-portal', build: BUILD });
});

// FIX (V1): typed input, parameterised lookup, hashed password verification.
app.post('/api/login', async (req, res, next) => {
  try {
    const user = await authenticate(req.body.username, req.body.password);
    if (!user) return res.status(401).json({ error: 'Invalid username or password' });
    await startSession(req, user);
    res.json({ ok: true, user: publicUser(user) });
  } catch (err) { next(err); }
});

// FIX (V2): quick-login now uses exactly the same authenticate() routine.
// A missing or wrong password can never create a session.
app.post('/api/quick-login', async (req, res, next) => {
  try {
    const user = await authenticate(req.body.username, req.body.password);
    if (!user) return res.status(401).json({ error: 'Invalid username or password' });
    await startSession(req, user);
    res.json({ ok: true, user: publicUser(user) });
  } catch (err) { next(err); }
});

app.get('/api/me', requireLogin, (req, res) => {
  res.json({ logged_in: true, marker: 'LOGGED-IN-AS', user: publicUser(req.user) });
});

// FIX (V3): the role is taken from the database record of the signed-in
// user. Any client-supplied ?role= value is ignored.
app.get('/api/admin', requireLogin, async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied: administrators only' });
    }
    const users = await User.find({}, { _id: 0, uid: 1, username: 1, role: 1, display_name: 1 }).sort({ uid: 1 });
    res.json({
      marker: ADMIN_MARKER,
      panel: 'ADMIN PANEL',
      viewer: publicUser(req.user),
      effective_role: req.user.role,
      stats: { total_users: users.length, admins: users.filter((u) => u.role === 'admin').length },
      users,
    });
  } catch (err) { next(err); }
});

// FIX (V4): object-level authorization - only the profile owner or a
// genuine (database-verified) administrator may read a profile.
app.get('/api/profile/:id', requireLogin, async (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || String(id) !== req.params.id) {
      return res.status(400).json({ error: 'Invalid profile id' });
    }
    const isOwner = req.user.uid === id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Access denied: you can only view your own profile' });
    }
    const user = await User.findOne({ uid: id });
    if (!user) return res.status(404).json({ error: 'Profile not found' });
    res.json({ profile: { ...publicUser(user), marker: user.marker } });
  } catch (err) { next(err); }
});

// FIX (V6): CSRF protection with a per-session synchronizer token.
// State-changing requests must carry the token issued to the real form,
// so a forged cross-site request (which cannot read the token) is rejected.
// SameSite=strict cookies (set above) add defence in depth.
function csrfToken(req) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  return req.session.csrf;
}
app.get('/api/csrf', requireLogin, (req, res) => res.json({ token: csrfToken(req) }));

app.post('/api/profile/update', requireLogin, async (req, res, next) => {
  try {
    const sent = req.get('x-csrf-token') || req.body.csrf_token;
    if (!sent || sent !== req.session.csrf) {
      return res.status(403).json({ error: 'CSRF token missing or invalid' }); // FIX (V6)
    }
    const update = {};
    if (typeof req.body.display_name === 'string' && req.body.display_name.length <= 80) update.display_name = req.body.display_name;
    if (typeof req.body.email === 'string' && req.body.email.length <= 120) update.email = req.body.email;
    const user = await User.findOneAndUpdate({ uid: req.user.uid }, update, { new: true });
    res.json({ ok: true, csrf_protected: true, profile: publicUser(user) });
  } catch (err) { next(err); }
});

// FIX (V7): validate input and never leak internals. A malformed request
// gets a generic 400; the error handler below returns no stack trace.
app.get('/api/report', (req, res) => {
  const rows = Number.parseInt(req.query.rows, 10);
  if (!Number.isInteger(rows) || rows < 0 || rows > 1000) {
    return res.status(400).json({ error: 'Parameter "rows" must be a whole number between 0 and 1000' });
  }
  res.json({ requested: req.query.rows, count: rows });
});

function destroySession(req, res, done) {
  req.session.destroy(() => {
    res.clearCookie('portal.sid');
    done();
  });
}
app.post('/api/logout', (req, res) => destroySession(req, res, () => res.json({ ok: true })));
app.post('/logout', (req, res) => destroySession(req, res, () => res.redirect(303, '/login')));

// FIX (V5): every value placed in the HTML response is HTML-escaped
// (the equivalent of template auto-escaping), and a Content-Security-Policy
// blocks inline script as defence in depth.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

app.get('/search', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 200) : '';
    let results = [];
    if (q) {
      results = await User.find(
        // A RegExp object (built from the regex-escaped term) instead of a
        // {$regex} operator object, which sanitizeFilter would neutralise.
        { display_name: new RegExp(escapeRegex(q), 'i') },
        { _id: 0, uid: 1, display_name: 1, role: 1 },
      ).limit(10);
    }
    const me = await currentUser(req);
    const who = me ? `Signed in as ${escapeHtml(me.display_name)}` : 'Not signed in';
    const rows = results.map((r) =>
      `<li><a href="/profile/${r.uid}">${escapeHtml(r.display_name)}</a> <span class="tag">${escapeHtml(r.role)}</span></li>`).join('');

    res.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'");
    res.set('X-Content-Type-Options', 'nosniff');
    res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Search - ACME Employee Portal</title><link rel="stylesheet" href="/portal.css"></head>
<body>
<header class="topbar"><a class="brand" href="/dashboard">ACME <span>Employee Portal</span></a>
<nav><a href="/dashboard">Dashboard</a><a href="/search" class="active">Search</a><a href="/admin">Admin</a></nav>
<span class="build-badge fixed">FIXED BUILD</span></header>
<div class="mode-banner fixed"><b>SECURE MODE</b><span>— Vulnerabilities fixed · security controls enabled</span></div>
<main class="container">
  <section class="card">
    <h1>Employee directory search</h1>
    <p class="muted">${who}</p>
    <form method="get" action="/search" class="search-form">
      <input name="q" placeholder="Search by name..." autocomplete="off">
      <button class="btn">Search</button>
    </form>
    ${q ? `<div class="reflect" id="search-reflection">Results for: <b>${escapeHtml(q)}</b></div>` /* FIX (V5) */ : ''}
    ${q ? (rows ? `<ul class="results">${rows}</ul>` : '<p class="muted">No matching employees.</p>') : ''}
  </section>
</main></body></html>`);
  } catch (err) { next(err); }
});

app.use(express.static(DIST));
app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(DIST, 'index.html')));

// "Debug mode off": generic error responses, no stack traces sent to clients.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  res.status(err.status === 400 ? 400 : 500).json({ error: 'Request could not be processed' });
});

await connectDb();
await seedUsers();
app.listen(PORT, HOST, () => {
  console.log(`\n  ACME Employee Portal [${BUILD} BUILD] -> http://${HOST}:${PORT}`);
  console.log('  Lab use only. Accounts: alice/alice123, bob/bob123, admin/admin123\n');
});
