# Build, Break & Secure — MERN Edition
**Visio Spark 2026 · Web Application Security Competition**

This submission contains three local web applications:

| App | Folder | URL | Purpose |
|---|---|---|---|
| Vulnerable portal | `vulnerable_app/` | http://127.0.0.1:5000 | ACME Employee Portal with five deliberate flaws (V1–V5) + two bonus (V6–V7) |
| Fixed portal | `fixed_app/` | http://127.0.0.1:5000 | The same portal with all five flaws remediated |
| Testing tool | `pentest_tool/` | http://127.0.0.1:5001 | Browser dashboard that runs real checks against the portal |

The two portals use the same port, so run them **one at a time**. The testing tool stays running on port 5001 the whole time.

> ⚠️ **Lab use only.** The vulnerable portal must never be exposed to a public or shared network. Every server binds to `127.0.0.1`. All accounts and data are fictional.

**Mode banner:** every page of each portal shows a build-driven banner so judges can tell the two apart at a glance — a red **VULNERABLE LAB MODE** banner in `vulnerable_app`, and a green **SECURE MODE** banner in `fixed_app`. The label comes from the running build (`/api/health`), not a client selection, so it can never mislabel the environment. The login page and the top-bar badge also show the build and URL.

---

## 1. Technology stack (MERN)

| Layer | Technology |
|---|---|
| **M**ongoDB | Real `mongod` provided by `mongodb-memory-server`. It is downloaded once and bound to 127.0.0.1. You don't need to install MongoDB. |
| **E**xpress | Portal APIs, sessions (`express-session`), the server-rendered search page, and the testing tool's API |
| **R**eact | Portal pages (login, dashboard, admin, profile) and the testing dashboard, built with Vite |
| **N**ode.js | Runtime (tested on Node 24). The tool uses Node's built-in `fetch`, and the fixed app uses built-in `crypto.scrypt`. |

**A note on the brief:** the official brief names Python/Flask/SQLite. Our team chose the MERN stack, and the organisers confirmed that this is allowed. Every route, vulnerability, test module, fix, and evidence field in the brief maps one-to-one onto this implementation. The only change is that **V1 is a NoSQL injection, not a SQL injection**. It is the same class of flaw for MongoDB: user input is combined into the database query without validation, so a login succeeds without a valid credential pair.

---

## 2. Project structure

```
Hackthon/
├── vulnerable_app/            Intentionally vulnerable portal (port 5000)
│   ├── server/index.js        Express app – flaws marked "VULNERABLE (Vn)"
│   ├── server/db.js           MongoDB connection (local mongod on 127.0.0.1:27027)
│   ├── server/seed.js         Seed / reset script (npm run seed)
│   ├── server/models/User.js  users(id, username, password, role, display_name, email)
│   └── client/                React UI (src/App.jsx) + portal.css
├── fixed_app/                 Remediated portal (port 5000) – fixes marked "FIX (Vn)"
│   └── server/passwords.js    scrypt password hashing + constant-time verify
├── pentest_tool/              Testing tool (port 5001)
│   ├── server/http.js         Scope-locked, bounded HTTP client
│   ├── server/tests.js        The seven test modules (V1–V5 + bonus V6–V7)
│   ├── server/report.js       JSON / CSV / printable HTML report
│   ├── server/index.js        Tool API + evidence export
│   └── client/                React dashboard
├── evidence/                  Before/after results, report, screenshots
├── install_all.bat  run_vulnerable.bat  run_fixed.bat  run_tool.bat  reset_database.bat
├── requirements.txt
└── README.md
```

---

## 3. Installation (one time)

Requires **Node.js 18+**. The first install downloads a MongoDB binary, so you need internet access once. After that everything works offline.

```bat
install_all.bat
```

This runs `npm install` and `npm run build` in all three apps. To do the same by hand:

```bat
cd vulnerable_app && npm install && npm run build
cd ..\fixed_app   && npm install && npm run build
cd ..\pentest_tool && npm install && npm run build
```

---

## 4. Running

| Step | Command | Result |
|---|---|---|
| 1 | `run_vulnerable.bat` (or `cd vulnerable_app && npm start`) | Vulnerable portal on :5000 |
| 2 | `run_tool.bat` (or `cd pentest_tool && npm start`) | Tool on :5001. Open http://127.0.0.1:5001 |
| 3 | Close the vulnerable portal window (Ctrl+C) | Frees port 5000 |
| 4 | `run_fixed.bat` (or `cd fixed_app && npm start`) | Fixed portal on :5000. Retest with the tool. |

The launch scripts check that Node.js is installed, that dependencies and the build exist, and that the port is free. They print a clear error instead of failing silently.

## 5. Database seed / reset

* **Every portal start resets the database** to the three seed accounts below, so each demo is repeatable.
* To reset a **running** portal without restarting it, run `reset_database.bat vulnerable` or `reset_database.bat fixed` (or `npm run seed` in the app folder).
* The vulnerable build stores passwords in **plaintext** on purpose. The fixed build stores **salted scrypt hashes** (`scrypt$<salt>$<hash>`).
* To use your own MongoDB instead, set `MONGO_URI` before starting.

## 6. Dummy accounts (competition-only)

| ID | Username | Password | Role | Display name | Email | Unique profile marker |
|---|---|---|---|---|---|---|
| 1 | `alice` | `alice123` | user | Alice Morgan | alice.morgan@corp.example | `PROFILE-MARKER-ALICE-1001` |
| 2 | `bob` | `bob123` | user | Bob Chen | bob.chen@corp.example | `PROFILE-MARKER-BOB-2002` |
| 3 | `admin` | `admin123` | admin | Dana Admin | dana.admin@corp.example | `PROFILE-MARKER-ADMIN-3003` |

Other markers: dashboard `LOGGED-IN-AS: <user>` and admin panel `ADMIN PANEL · ADMIN-ONLY-MARKER-7F3A`.

---

## 7. Routes

The pages are React screens served by Express. The data comes from `/api/*` endpoints on the same port.

| Brief route | Page | Backing API |
|---|---|---|
| `GET /` | Redirects to `/login` | – |
| `GET/POST /login` | Login form (Sign in tab) | `POST /api/login` |
| `GET/POST /quick-login` | Login form (Quick login tab) | `POST /api/quick-login` |
| `GET /dashboard` | Identity, role, `LOGGED-IN-AS` marker | `GET /api/me` |
| `GET /admin` | Admin panel with `ADMIN-ONLY-MARKER-7F3A` | `GET /api/admin` |
| `GET /profile/<id>` | Profile (name, email, marker) | `GET /api/profile/:id` |
| `GET /search?q=…` | **Server-rendered** HTML page that reflects `q` | – (Express renders the HTML) |
| `POST /logout` | Clears the session and redirects (303) to `/login` | also `POST /api/logout` |

`/search` is rendered by Express on purpose. The brief requires the value to be reflected *into the HTML response*, and a server-rendered page lets the testing tool inspect the real HTML it returns.

---

## 8. Vulnerabilities, test inputs and fixes

| ID | Where (vulnerable) | Test input (lab) | Root cause | Fix (fixed_app) |
|---|---|---|---|---|
| **V1** NoSQL injection | `POST /api/login` → `User.findOne({ username, password })` | `{"username":"admin","password":{"$ne":null}}` | Untyped request values go straight into the Mongo filter, so the `$ne` operator replaces the password check | Only string input is accepted. The lookup is `{username: {$eq: username}}`, Mongoose `sanitizeFilter` is on, and the password is checked against a salted **scrypt** hash with `timingSafeEqual`. |
| **V2** Auth bypass | `POST /api/quick-login` | `{"username":"bob"}` (password omitted) or a wrong password | The password comparison is computed but never enforced | Quick-login calls the **same `authenticate()`** routine as normal login |
| **V3** Privilege escalation | `GET /api/admin?role=admin` | Signed in as alice, then add `?role=admin` | `req.query.role` overrides the session role | The role is re-read from the **database record** of the session user. `?role` is ignored. The session stores only the user ID. |
| **V4** IDOR | `GET /api/profile/:id` | Signed in as alice (#1), then request `/profile/2` | No object-level ownership check | Access is allowed only to the **owner** or a **database-verified admin**. Anyone else gets 403. |
| **V5** Reflected XSS | `GET /search?q=` | Tool marker `<b id="v5-marker">V5-XSS-MARKER</b>`. Manual check: `<img src=x onerror="alert('V5 local XSS demo')">` | `q` is concatenated into the HTML without escaping | Every value in the page is **HTML-escaped**. A **CSP** header blocks inline script as defence in depth. |
| **V6** CSRF *(bonus)* | `POST /api/profile/update` (profile edit form) | Signed in as alice, a state-changing POST with **no CSRF token** | The update is trusted on the session cookie alone, with no anti-CSRF token | A **per-session synchronizer token** is required on every update; cookies use **SameSite=strict** |
| **V7** Verbose error / info disclosure *(bonus)* | `GET /api/report?rows=abc` | A malformed `rows` value | On error the server returns the **full stack trace**, source paths, Node version and cwd | Input is validated (generic **400**), `x-powered-by` is removed, and the error handler never sends a stack trace |

**V6 and V7 are the brief's optional extension (section 14): a CSRF check on a dummy profile-update form, and a verbose-error / information-disclosure check. They are bonus work and do not replace V1–V5.**

**Other hardening in fixed_app:**
* Random session secret (or `SESSION_SECRET`).
* The session ID is regenerated on login (session fixation).
* Cookies are `httpOnly` and `sameSite=strict`.
* `x-powered-by` is removed.
* Request bodies are size-limited and form bodies can't contain nested objects.
* "Debug off": the error handler returns generic messages and never sends a stack trace.

### Reproducing each finding manually (browser)

1. **V1:** Open DevTools → Console on http://127.0.0.1:5000/login and run:
   `fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:{$ne:null}})}).then(()=>location='/dashboard')`
   The dashboard shows `LOGGED-IN-AS: admin`. Watch the request and response in the **Network tab**.
2. **V2:** Open http://127.0.0.1:5000/quick-login, enter username `bob`, leave the password empty, and click **Quick login**. The dashboard shows Bob.
3. **V3:** Sign in as `alice`/`alice123`. `/admin` says **ACCESS DENIED**, but `/admin?role=admin` shows the **ADMIN PANEL** marker.
4. **V4:** While signed in as alice, open `/profile/2`. Bob's email and `PROFILE-MARKER-BOB-2002` are visible.
5. **V5:** Open `/search?q=<img src=x onerror="alert('V5 local XSS demo')">`. A local alert box appears. It's harmless: no cookies are read and no external calls are made.
6. **V6 (bonus):** Sign in as alice and open `/profile/1`. Use the **Edit your profile** form — it saves (the vulnerable update needs no CSRF token). To forge a request, open DevTools → Console and run `fetch('/api/profile/update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({display_name:'Alice Morgan'})}).then(r=>r.json()).then(console.log)` — it returns `ok:true` with **no token**.
7. **V7 (bonus):** Open `http://127.0.0.1:5000/api/report?rows=abc`. The response is a **full stack trace** with source file paths, the Node version and the working directory.

On the **fixed** build the same checks give: 401, 401, 403, 403, payload shown as text, the forged update returns **403 "CSRF token missing or invalid"**, and `/api/report?rows=abc` returns a generic **400** with no stack trace.

---

## 9. Testing tool (http://127.0.0.1:5001)

* **Fixed target:** `http://127.0.0.1:5000` is a constant. There is no URL input. An allow-list of portal routes is enforced, redirects are never followed (`redirect: 'manual'`), and it never acts as a proxy.
* **Bounded:** 4-second timeout, a request budget for each session, and one test at a time. A full Run All sends about 30 requests.
* **Separate sessions:** each step uses its own cookie jar.
* **Per-test inputs:** dummy credentials, test value, role, profile ID, or a harmless marker. Each card has a **Run Vn test** button, and there is also a **Run all tests** button.
* **Phase selector:** *Before fix* or *After fix*. The tool also reads `/api/health` to **detect** which build is actually running, and warns when the phase and the build don't match.
* **Classification:**
  * `VULNERABLE` requires positive evidence: a dashboard identity, the admin marker, another user's marker, or raw reflected markup.
  * `NOT VULNERABLE` requires explicit denial or escaping.
  * Anything else is `INCONCLUSIVE`, and a timeout or connection failure is `ERROR`.
  * HTTP 200 alone is never treated as a finding.
* **Legit-use (regression) check** in every module:
  * V1: valid login works.
  * V2: quick-login with the correct password works.
  * V3: the genuine admin reaches the panel.
  * V4: the user can read their own profile.
  * V5: a normal search works.
* **Evidence for each test:**
  * test ID, route, method, time, account, input (passwords masked)
  * expected secure behaviour, observed result, status, evidence snippet
  * step log, regression result, remediation, errors
* **Export:** **JSON**, **CSV**, a **printable HTML report** with a before/after comparison, and **Save to evidence/**, which writes `evidence/report.{json,csv,html}` plus `evidence/before/` and `evidence/after/`.

## 10. Retesting workflow

1. Start the vulnerable portal and the tool. Select **Before fix** and click **Run all tests**. Expect 7 × VULNERABLE (V1–V5 mandatory + V6–V7 bonus).
2. Confirm each finding manually in the browser (section 8). Take screenshots into `evidence/before/`.
3. Stop the vulnerable portal and start `run_fixed.bat`. Select **After fix** and click **Run all tests**. Expect 7 × NOT VULNERABLE with every legit-use check passing.
4. Take screenshots into `evidence/after/`, then click **Save to evidence/** and open **Printable report**.

Results from our run are in `evidence/` (see `evidence/evidence_summary.md`).

## 11. Known limitations

* **The MongoDB data is temporary.** The database lives in a temp directory and is re-seeded on every start, which is intentional for repeatable demos. Set `MONGO_URI` for a persistent server.
* **The first start downloads MongoDB (~100 MB).** After that the cached binary works offline.
* **V5 doesn't prove script execution.** The tool checks reflection and escaping in the HTML. Execution must be confirmed manually in the browser, as the brief requires.
* **Some markers are rejected.** The tool's V5 marker filter turns away markers that mention cookies, URLs, fetch, or navigation, so only harmless markup is allowed.
* **Sessions use the default in-memory store** of express-session. That's fine for this lab but not for production.
* **The fixed portal is not production-secure.** It fixes the seven tested flaws, but it still has no rate limiting, account lockout, HTTPS, or audit logging.
* **Stack:** the brief names Flask/SQLite. This project uses MERN with the organisers' approval (see section 1).

## 12. Security scope

All testing targets only our own portal on 127.0.0.1:5000, with synthetic accounts. There are no external targets, no credential harvesting, no destructive tests, and no high-volume traffic. The XSS demonstrations use a harmless local `alert` or markup marker only. Evidence never includes real passwords or session cookies.
