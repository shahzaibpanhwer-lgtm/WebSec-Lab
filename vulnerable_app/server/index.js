// =====================================================================
//  ACME Employee Portal - INTENTIONALLY VULNERABLE BUILD
//  Visio Spark 2026 lab target. Runs on 127.0.0.1:5000 ONLY.
//  Contains five deliberate flaws (V1-V5), each marked "VULNERABLE (Vn)".
//  Never expose this server to a public or shared network.
// =====================================================================
import express from 'express';
import session from 'express-session';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDb } from './db.js';
import { seedUsers } from './seed.js';
import User from './models/User.js';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 5000; // override with PORT to run elsewhere
const BUILD = 'VULNERABLE';
export const ADMIN_MARKER = 'ADMIN-ONLY-MARKER-7F3A';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'client', 'dist');

const app = express();
app.use(express.json());
// extended:true parses "password[$ne]=x" into an object - part of the V1 attack surface.
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'dev-secret', // weak hard-coded secret (fixed build uses a random one)
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' },
}));

const publicUser = (u) => ({
  id: u.uid, username: u.username, role: u.role,
  display_name: u.display_name, email: u.email,
});

function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Not signed in' });
  next();
}

// ---------------------------------------------------------------------
// Health / build identification (used by the testing tool's banner only)
// ---------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.set('Cache-Control', 'no-store'); // badge must always reflect the LIVE build
  res.json({ app: 'employee-portal', build: BUILD });
});

// ---------------------------------------------------------------------
// V1 - NoSQL INJECTION in the normal login route.
// VULNERABLE (V1): request values are placed straight into the MongoDB
// query filter with no type checking. Sending an object such as
//   {"username":"admin","password":{"$ne":null}}
// turns the password check into "password is not null" -> login bypass.
// ---------------------------------------------------------------------
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username, password }); // VULNERABLE (V1)
    if (!user) return res.status(401).json({ error: 'Invalid username or password' });
    req.session.user = publicUser(user);
    res.json({ ok: true, user: req.session.user });
  } catch (err) {
    res.status(400).json({ error: 'Login failed' });
  }
});

// ---------------------------------------------------------------------
// V2 - AUTHENTICATION BYPASS on the separate quick-login route.
// VULNERABLE (V2): the password comparison is computed but never
// enforced. Any existing username gets a session, with a wrong or
// missing password. Independent of V1 (no injection needed).
// ---------------------------------------------------------------------
app.post('/api/quick-login', async (req, res) => {
  const username = String(req.body.username || '');
  const password = req.body.password;
  const user = await User.findOne({ username });
  if (!user) return res.status(401).json({ error: 'Unknown user' });

  const passwordOk = user.password === password;
  if (!passwordOk) {
    console.warn(`[quick-login] password mismatch for "${username}" (ignored)`); // VULNERABLE (V2)
  }
  req.session.user = publicUser(user);
  res.json({ ok: true, user: req.session.user, note: 'quick-login session created' });
});

// Dashboard identity (signed-in marker comes from here).
app.get('/api/me', requireLogin, (req, res) => {
  res.json({ logged_in: true, marker: 'LOGGED-IN-AS', user: req.session.user });
});

// ---------------------------------------------------------------------
// V3 - PRIVILEGE ESCALATION via URL-supplied role.
// VULNERABLE (V3): after normal login, a ?role= query parameter
// overrides the role stored in the session. /admin?role=admin lets a
// standard user into the admin-only panel.
// ---------------------------------------------------------------------
app.get('/api/admin', requireLogin, async (req, res) => {
  const role = req.query.role || req.session.user.role; // VULNERABLE (V3)
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: administrators only' });
  }
  const users = await User.find({}, { _id: 0, uid: 1, username: 1, role: 1, display_name: 1 }).sort({ uid: 1 });
  res.json({
    marker: ADMIN_MARKER,
    panel: 'ADMIN PANEL',
    viewer: req.session.user,
    effective_role: role,
    stats: { total_users: users.length, admins: users.filter((u) => u.role === 'admin').length },
    users,
  });
});

// ---------------------------------------------------------------------
// V4 - IDOR / broken object-level authorization.
// VULNERABLE (V4): any signed-in user can read ANY profile by numeric ID.
// There is no ownership or admin check.
// ---------------------------------------------------------------------
app.get('/api/profile/:id', requireLogin, async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid profile id' });
  const user = await User.findOne({ uid: id }); // VULNERABLE (V4) - no ownership check
  if (!user) return res.status(404).json({ error: 'Profile not found' });
  res.json({ profile: { ...publicUser(user), marker: user.marker } });
});

// ---------------------------------------------------------------------
// V6 - CSRF on the profile-update form (OPTIONAL / bonus).
// VULNERABLE (V6): a state-changing POST is trusted on the session cookie
// alone. There is no anti-CSRF token, so a forged request (e.g. an
// auto-submitting form on another page) can update the victim's profile.
// ---------------------------------------------------------------------
app.get('/api/csrf', requireLogin, (req, res) => {
  // The vulnerable form needs no token; this returns an empty one so the
  // same client code works against both builds.
  res.json({ token: '' });
});
app.post('/api/profile/update', requireLogin, async (req, res) => {
  const update = {};
  if (typeof req.body.display_name === 'string' && req.body.display_name.length <= 80) update.display_name = req.body.display_name;
  if (typeof req.body.email === 'string' && req.body.email.length <= 120) update.email = req.body.email;
  // VULNERABLE (V6): no CSRF token is checked before changing data.
  const user = await User.findOneAndUpdate({ uid: req.session.user.id }, update, { new: true });
  req.session.user = publicUser(user);
  res.json({ ok: true, csrf_protected: false, profile: publicUser(user) });
});

// ---------------------------------------------------------------------
// V7 - Verbose error / information disclosure (OPTIONAL / bonus).
// VULNERABLE (V7): on a malformed request this route throws, and the
// verbose error handler below returns the stack trace and runtime details.
// ---------------------------------------------------------------------
app.get('/api/report', (req, res) => {
  // A non-numeric 'rows' makes Array(NaN) throw a RangeError on purpose.
  const rows = Number.parseInt(req.query.rows, 10);
  const data = new Array(rows).fill(0).map((_, i) => ({ row: i + 1 })); // throws if rows is NaN
  res.json({ requested: req.query.rows, count: data.length });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

// Brief route: POST /logout -> clear session, back to login page.
app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect(303, '/login');
  });
});

// ---------------------------------------------------------------------
// V5 - REFLECTED XSS on the server-rendered search page.
// VULNERABLE (V5): the q parameter is concatenated into the HTML
// response with NO escaping, so markup/script in q is interpreted.
// ---------------------------------------------------------------------
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

app.get('/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  let results = [];
  if (q) {
    results = await User.find(
      { display_name: { $regex: escapeRegex(q), $options: 'i' } },
      { _id: 0, uid: 1, display_name: 1, role: 1 },
    ).limit(10);
  }
  const who = req.session.user ? `Signed in as ${req.session.user.display_name}` : 'Not signed in';
  const rows = results.map((r) =>
    `<li><a href="/profile/${r.uid}">${r.display_name}</a> <span class="tag">${r.role}</span></li>`).join('');

  res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Search - ACME Employee Portal</title><link rel="stylesheet" href="/portal.css"></head>
<body>
<header class="topbar"><a class="brand" href="/dashboard">ACME <span>Employee Portal</span></a>
<nav><a href="/dashboard">Dashboard</a><a href="/search" class="active">Search</a><a href="/admin">Admin</a></nav>
<span class="build-badge vuln">VULNERABLE BUILD</span></header>
<div class="mode-banner vuln"><b>VULNERABLE LAB MODE</b><span>— Intentionally vulnerable testing environment · synthetic data only</span></div>
<main class="container">
  <section class="card">
    <h1>Employee directory search</h1>
    <p class="muted">${who}</p>
    <form method="get" action="/search" class="search-form">
      <input name="q" placeholder="Search by name..." autocomplete="off">
      <button class="btn">Search</button>
    </form>
    ${q ? `<div class="reflect" id="search-reflection">Results for: <b>${q}</b></div>` /* VULNERABLE (V5) */ : ''}
    ${q ? (rows ? `<ul class="results">${rows}</ul>` : '<p class="muted">No matching employees.</p>') : ''}
  </section>
</main></body></html>`);
});

// ---------------------------------------------------------------------
// React SPA (login, quick-login, dashboard, admin, profile pages).
// ---------------------------------------------------------------------
app.use(express.static(DIST));
app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(DIST, 'index.html')));

// VULNERABLE (V7): verbose error handler leaks the stack trace, source file
// paths and runtime versions to the client (debug-style error output).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  res.status(500).json({
    error: err.message,
    stack: err.stack,
    node: process.version,
    platform: process.platform,
    cwd: process.cwd(),
  });
});

await connectDb();
await seedUsers(); // every start = fresh, known dataset (repeatable reset)
app.listen(PORT, HOST, () => {
  console.log(`\n  ACME Employee Portal [${BUILD} BUILD] -> http://${HOST}:${PORT}`);
  console.log('  Lab use only. Accounts: alice/alice123, bob/bob123, admin/admin123\n');
});
