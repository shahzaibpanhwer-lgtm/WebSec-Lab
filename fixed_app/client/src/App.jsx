import React, { useEffect, useState } from 'react';

// Tiny fetch helper: always sends the session cookie, never throws on HTTP errors.
async function api(path, options = {}) {
  try {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON body */ }
    return { status: res.status, ok: res.ok, data };
  } catch (err) {
    return { status: 0, ok: false, data: { error: 'Portal server unreachable' } };
  }
}

const go = (url) => { window.location.href = url; };
const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';

// Inline SVG icons (no external dependencies).
const ICONS = {
  logo: 'M4 7l8-4 8 4v10l-8 4-8-4V7z M12 3v18 M4 7l8 4 8-4',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8z M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14z M20 20l-3.5-3.5',
  shield: 'M12 3l7 3v5c0 4.4-3 8.5-7 10-4-1.5-7-5.6-7-10V6l7-3z',
  mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
  id: 'M4 5h16v14H4z M9 10a2 2 0 100-4 2 2 0 000 4z M6 16c0-1.7 1.3-3 3-3s3 1.3 3 3 M14 9h4 M14 13h4',
  logout: 'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h9',
  warn: 'M12 3.5l9 16.5H3z M12 10v5 M12 17.5v.5',
};
function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name].split(' M').map((d, i) => <path key={i} d={i ? `M${d}` : d} />)}
    </svg>
  );
}

function Avatar({ name, role, size = 52 }) {
  return (
    <span className={`avatar ${role === 'admin' ? 'admin' : ''}`} style={{ width: size, height: size, fontSize: size / 2.4 }}>
      {initials(name)}
    </span>
  );
}

function useBuild() {
  const [build, setBuild] = useState('');
  useEffect(() => { api('/api/health').then((r) => setBuild(r.data.build || '')); }, []);
  return build;
}

function TopBar({ active, user }) {
  const build = useBuild();
  const links = [
    ['dashboard', '/dashboard', 'Dashboard'],
    ['profile', `/profile/${user?.id}`, 'My profile'],
    ['search', '/search', 'Search'],
    ['admin', '/admin', 'Admin'],
  ];
  return (
    <header className="topbar">
      <a className="brand" href="/dashboard"><span className="brand-mark"><Icon name="logo" size={20} /></span>ACME <span className="brand-sub">Employee Portal</span></a>
      {user && (
        <nav>
          {links.map(([key, href, label]) => (
            <a key={key} href={href} className={active === key ? 'active' : ''}>{label}</a>
          ))}
        </nav>
      )}
      {user && (
        <form className="topbar-search" method="get" action="/search">
          <Icon name="search" size={16} />
          <input name="q" placeholder="Search the employee directory…" aria-label="Search directory" />
        </form>
      )}
      <div className="topbar-right">
        {build && <span className={`build-badge ${build === 'FIXED' ? 'fixed' : 'vuln'}`}>{build} BUILD</span>}
        {user && (
          <>
            <span className="topbar-user"><Avatar name={user.display_name} role={user.role} size={32} /><b>{user.display_name}</b></span>
            {/* Brief route: POST /logout clears the session and returns to /login. */}
            <form method="post" action="/logout" className="logout-form">
              <button className="btn ghost"><Icon name="logout" size={16} /> Log out</button>
            </form>
          </>
        )}
      </div>
    </header>
  );
}

// Prominent, build-driven mode banner shown on every authenticated page.
// The label reflects the ACTUAL running build (from /api/health), not a
// client selection, so it can never mislabel the environment.
function ModeBanner() {
  const build = useBuild();
  if (!build) return null;
  const vuln = build !== 'FIXED';
  return (
    <div className={`mode-banner ${vuln ? 'vuln' : 'fixed'}`} role="status">
      <Icon name={vuln ? 'warn' : 'shield'} size={18} />
      <b>{vuln ? 'VULNERABLE LAB MODE' : 'SECURE MODE'}</b>
      <span>{vuln
        ? '— Intentionally vulnerable testing environment · synthetic data only'
        : '— Vulnerabilities fixed · security controls enabled'}</span>
    </div>
  );
}

// Loads the signed-in identity; redirects to /login when there is none.
function useMe() {
  const [me, setMe] = useState(null);
  useEffect(() => {
    api('/api/me').then((r) => {
      if (r.status === 401) go('/login');
      else setMe(r.data.user || null);
    });
  }, []);
  return me;
}

function LoginPage({ quick }) {
  const build = useBuild();
  const [mode, setMode] = useState(quick ? 'quick' : 'normal');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setMsg(null); setBusy(true);
    const url = mode === 'quick' ? '/api/quick-login' : '/api/login';
    const r = await api(url, { method: 'POST', body: JSON.stringify({ username, password }) });
    if (r.ok) go('/dashboard');
    else { setMsg(r.data.error || `Login failed (HTTP ${r.status})`); setBusy(false); }
  }

  return (
    <div className="login-wrap">
      <div className="login-shell">
        <aside className="login-aside">
          <div className="login-logo"><Icon name="logo" size={30} /></div>
          <h2>ACME Employee Portal</h2>
          <p>Secure access to your employee dashboard, directory and administration tools.</p>
          <ul>
            <li><Icon name="user" size={16} /> Personal dashboard &amp; profile</li>
            <li><Icon name="search" size={16} /> Company directory search</li>
            <li><Icon name="shield" size={16} /> Role-based administration</li>
          </ul>
          <span className="login-note">Competition lab environment · synthetic data only</span>
        </aside>
        <div className="login-card">
          {build && (
            <div className={`login-build ${build === 'FIXED' ? 'fixed' : 'vuln'}`}>
              {build} BUILD · {window.location.host}
            </div>
          )}
          <div className="login-head">
            <h1>{mode === 'quick' ? 'Quick login' : 'Welcome back'}</h1>
            <p className="muted small">
              {mode === 'quick'
                ? 'Kiosk terminal access (route /quick-login).'
                : 'Sign in to your account (route /login).'}
            </p>
          </div>
          <div className="tabs">
            <button type="button" className={mode === 'normal' ? 'tab active' : 'tab'}
              onClick={() => { setMode('normal'); setMsg(null); window.history.replaceState(null, '', '/login'); }}>
              Sign in
            </button>
            <button type="button" className={mode === 'quick' ? 'tab active' : 'tab'}
              onClick={() => { setMode('quick'); setMsg(null); window.history.replaceState(null, '', '/quick-login'); }}>
              Quick login
            </button>
          </div>
          <form onSubmit={submit}>
            <label>Username
              <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username"
                placeholder="e.g. alice" required />
            </label>
            <label>Password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password" placeholder="••••••••" required={mode === 'normal'} />
            </label>
            {msg && <div className="alert error">{msg}</div>}
            <button className="btn full" disabled={busy}>{busy ? 'Signing in…' : (mode === 'quick' ? 'Quick login' : 'Sign in')}</button>
          </form>
          <p className="muted small center login-accounts">Lab accounts: alice · bob · admin</p>
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const me = useMe();
  if (!me) return <Loading />;
  const tiles = [
    ['user', `/profile/${me.id}`, 'My profile', 'View your employee record'],
    ['search', '/search', 'Directory search', 'Find colleagues by name'],
    ['shield', '/admin', 'Admin panel', 'Administrators only'],
  ];
  return (
    <>
      <TopBar active="dashboard" user={me} />
      <ModeBanner />
      <main className="container">
        <section className="card hero">
          <Avatar name={me.display_name} role={me.role} size={64} />
          <div className="hero-body">
            <div className="logged-in-marker">LOGGED-IN-AS: {me.username}</div>
            <h1>Welcome, {me.display_name}</h1>
            <p className="muted">You are signed in as <b>{me.username}</b> with the <span className={`role ${me.role}`}>{me.role}</span> role.</p>
          </div>
        </section>
        <section className="card">
          <h2 className="card-title">Account details</h2>
          <table className="kv">
            <tbody>
              <tr><th>Display name</th><td>{me.display_name}</td></tr>
              <tr><th>Username</th><td>{me.username}</td></tr>
              <tr><th>Role</th><td><span className={`role ${me.role}`}>{me.role}</span></td></tr>
              <tr><th>Profile ID</th><td>{me.id}</td></tr>
            </tbody>
          </table>
        </section>
        <section className="grid3">
          {tiles.map(([icon, href, title, sub]) => (
            <a key={href} className="tile" href={href}>
              <span className="tile-icon"><Icon name={icon} size={20} /></span>
              <b>{title}</b><span>{sub}</span>
            </a>
          ))}
        </section>
      </main>
    </>
  );
}

function AdminPage() {
  const me = useMe();
  const [res, setRes] = useState(null);
  useEffect(() => {
    if (!me) return;
    // Any ?query on the page URL is forwarded to the API.
    api(`/api/admin${window.location.search}`).then(setRes);
  }, [me]);
  if (!me || !res) return <Loading />;
  return (
    <>
      <TopBar active="admin" user={me} />
      <ModeBanner />
      <main className="container">
        {res.ok ? (
          <section className="card admin">
            <div className="admin-marker"><Icon name="shield" size={14} /> {res.data.panel} · {res.data.marker}</div>
            <h1>Administration</h1>
            <p className="muted">
              Viewer: <b>{res.data.viewer.display_name}</b> ({res.data.viewer.username}) ·
              stored role <b>{res.data.viewer.role}</b> · effective role <b>{res.data.effective_role}</b>
            </p>
            <div className="stats">
              <div><span className="stat-ic"><Icon name="user" size={18} /></span><b>{res.data.stats.total_users}</b><span>Users</span></div>
              <div><span className="stat-ic"><Icon name="shield" size={18} /></span><b>{res.data.stats.admins}</b><span>Admins</span></div>
            </div>
            <h2 className="card-title">All employees</h2>
            <table className="list">
              <thead><tr><th>ID</th><th>Employee</th><th>Username</th><th>Role</th></tr></thead>
              <tbody>
                {res.data.users.map((u) => (
                  <tr key={u.uid}>
                    <td>{u.uid}</td>
                    <td><span className="cell-user"><Avatar name={u.display_name} role={u.role} size={30} />{u.display_name}</span></td>
                    <td>{u.username}</td>
                    <td><span className={`role ${u.role}`}>{u.role}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <section className="card denied-card">
            <div className="alert denied">ACCESS DENIED: {res.data.error || `HTTP ${res.status}`}</div>
            <p className="muted small">This area is restricted to administrators. Return to your <a href="/dashboard">dashboard</a>.</p>
          </section>
        )}
      </main>
    </>
  );
}

// Edit form for the signed-in user's own profile (exercises V6 CSRF flow).
function EditProfile({ profile }) {
  const [name, setName] = useState(profile.display_name);
  const [email, setEmail] = useState(profile.email);
  const [token, setToken] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/api/csrf').then((r) => setToken(r.data.token || '')); }, []);

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const r = await api('/api/profile/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'x-csrf-token': token } : {}) },
      body: JSON.stringify({ display_name: name, email, csrf_token: token }),
    });
    setBusy(false);
    if (r.ok) { setMsg({ ok: true, text: 'Profile saved.' }); setTimeout(() => go(`/profile/${profile.id}`), 600); }
    else setMsg({ ok: false, text: r.data.error || `Update failed (HTTP ${r.status})` });
  }
  return (
    <section className="card">
      <h2 className="card-title">Edit your profile</h2>
      <form onSubmit={save} className="edit-form">
        <label>Display name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
        </label>
        <label>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} required />
        </label>
        {msg && <div className={`alert ${msg.ok ? 'ok' : 'error'}`}>{msg.text}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </section>
  );
}

function ProfilePage({ id }) {
  const me = useMe();
  const [res, setRes] = useState(null);
  useEffect(() => { if (me) api(`/api/profile/${encodeURIComponent(id)}`).then(setRes); }, [me, id]);
  if (!me || !res) return <Loading />;
  const p = res.data.profile;
  const isOwn = res.ok && p.id === me.id;
  return (
    <>
      <TopBar active="profile" user={me} />
      <ModeBanner />
      <main className="container">
        {res.ok ? (
          <section className="card">
            <div className="profile-head">
              <Avatar name={p.display_name} role={p.role} size={64} />
              <div>
                <h1>{p.display_name}</h1>
                <p className="muted">{p.email}</p>
                {p.id !== me.id && <span className="viewing-tag">Viewing another employee's record</span>}
              </div>
            </div>
            <table className="kv">
              <tbody>
                <tr><th>Profile ID</th><td>{p.id}</td></tr>
                <tr><th>Username</th><td>{p.username}</td></tr>
                <tr><th>Email</th><td>{p.email}</td></tr>
                <tr><th>Role</th><td><span className={`role ${p.role}`}>{p.role}</span></td></tr>
                <tr><th>Record marker</th><td><code>{p.marker}</code></td></tr>
              </tbody>
            </table>
          </section>
        ) : (
          <section className="card denied-card">
            <div className="alert denied">{res.data.error || `HTTP ${res.status}`}</div>
            <p className="muted small">Return to your <a href="/dashboard">dashboard</a>.</p>
          </section>
        )}
        {isOwn && <EditProfile profile={p} />}
      </main>
    </>
  );
}

function Loading() {
  return <div className="loading"><span className="spinner" /> Loading…</div>;
}

export default function App() {
  const path = window.location.pathname;
  if (path === '/' ) { go('/login'); return <Loading />; }
  if (path === '/login') return <LoginPage />;
  if (path === '/quick-login') return <LoginPage quick />;
  if (path === '/dashboard') return <Dashboard />;
  if (path === '/admin') return <AdminPage />;
  const m = path.match(/^\/profile\/([^/]+)$/);
  if (m) return <ProfilePage id={decodeURIComponent(m[1])} />;
  return (
    <main className="container">
      <section className="card"><h1>Page not found</h1><a href="/dashboard">Back to dashboard</a></section>
    </main>
  );
}
