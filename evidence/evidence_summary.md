# Evidence summary — V1 to V5 (before and after fix)

All results below were produced by the testing tool (`pentest_tool`) from live HTTP responses of the local portal at `http://127.0.0.1:5000` on 2026-11-28. The full machine-readable records are in `report.json` / `report.csv`, and the formatted version is in `report.html`. Phase-specific copies are in `before/` and `after/`. Passwords are masked and no session cookies are recorded.

| ID | Before fix (vulnerable build) | After fix (fixed build) | Legit-use check after fix |
|---|---|---|---|
| V1 | VULNERABLE · `V1-20261128062644` | NOT VULNERABLE · `V1-20261128062810` | PASS: alice / valid password signs in |
| V2 | VULNERABLE · `V2-20261128062644` | NOT VULNERABLE · `V2-20261128062810` | PASS: quick-login with the correct password works |
| V3 | VULNERABLE · `V3-20261128062644` | NOT VULNERABLE · `V3-20261128062810` | PASS: the genuine admin opens the admin panel |
| V4 | VULNERABLE · `V4-20261128062644` | NOT VULNERABLE · `V4-20261128062811` | PASS: alice reads her own profile #1 |
| V5 | VULNERABLE · `V5-20261128062644` | NOT VULNERABLE · `V5-20261128062811` | PASS: a normal search for "Alice" works |
| V6 *(bonus)* | VULNERABLE | NOT VULNERABLE | PASS: the token-bearing profile form still saves |
| V7 *(bonus)* | VULNERABLE | NOT VULNERABLE | PASS: a valid `/api/report?rows=3` returns count 3 |

*(The exact test IDs for the latest run are in `report.json`; V6/V7 are the brief's optional extension.)*

---

## V1 — NoSQL injection · `POST /api/login` (page `/login`) · account `admin`
- **Input:** `username=admin`, `password={"$ne": null}`. The baseline used a wrong password.
- **Expected (secure):** the injected input is rejected with 401 and no session is created.
- **Before:** the baseline wrong password got 401. The injected input created a session, and `GET /api/me` returned
  `{"logged_in":true,"marker":"LOGGED-IN-AS","user":{"id":3,"username":"admin","role":"admin",...}}`.
- **Root cause:** `User.findOne({ username, password })` with untyped request body values (`vulnerable_app/server/index.js`, `/api/login`).
- **Remediation:** `authenticate()` in `fixed_app/server/index.js` accepts only string input, looks the user up with `{username: {$eq}}`, enables Mongoose `sanitizeFilter`, and verifies a salted scrypt hash (`fixed_app/server/passwords.js`).
- **After:** `POST /api/login` → `HTTP 401 {"error":"Invalid username or password"}`, and the dashboard returns 401.

## V2 — Authentication bypass · `POST /api/quick-login` · account `bob`
- **Input:** `username=bob`, password **omitted**. A second run used the wrong password `wrongpass`.
- **Expected (secure):** no session is granted.
- **Before:** a fresh session was granted, and `/api/me` returned `{"username":"bob","role":"user",...}`.
- **Root cause:** the password comparison is computed but never enforced.
- **Remediation:** quick-login now calls the same `authenticate()` routine as normal login.
- **After:** `HTTP 401` for both the omitted and the wrong password, and no session is created.

## V3 — Privilege escalation · `GET /api/admin?role=admin` (page `/admin`) · account `alice`
- **Input:** a normal login as alice (role `user`), then `?role=admin`.
- **Expected (secure):** 403 with or without `?role`.
- **Before:** the baseline `/api/admin` got `HTTP 403`. `/api/admin?role=admin` returned `HTTP 200 {"marker":"ADMIN-ONLY-MARKER-7F3A","panel":"ADMIN PANEL",...}`.
- **Root cause:** `const role = req.query.role || req.session.user.role`.
- **Remediation:** the role is re-read from the database record of the session user, and client-supplied role values are ignored.
- **After:** `HTTP 403` both times. The genuine admin still gets the panel.

## V4 — IDOR · `GET /api/profile/2` (page `/profile/2`) · account `alice` (#1)
- **Input:** signed in as alice, then request profile ID 2 (bob).
- **Expected (secure):** 403 for another user's profile, while the user's own profile still works.
- **Before:** `HTTP 200 {"profile":{"id":2,"username":"bob",...,"marker":"PROFILE-MARKER-BOB-2002"}}`.
- **Root cause:** the profile is loaded by ID with no ownership check.
- **Remediation:** access is allowed only to the owner or a database-verified admin.
- **After:** `HTTP 403 {"error":"Access denied: you can only view your own profile"}`. The user's own profile returns 200, and the admin can view profile #2.

## V5 — Reflected XSS · `GET /search?q=` · no account needed
- **Input (tool):** `<b id="v5-marker">V5-XSS-MARKER</b>`. **Manual check:** `<img src=x onerror="alert('V5 local XSS demo')">`.
- **Expected (secure):** the marker is HTML-escaped and shown as text.
- **Before:** the response contained `Results for: <b><b id="v5-marker">V5-XSS-MARKER</b></b>`, unescaped. The screenshot `before/V5_vulnerable_search_raw_markup.png` shows the browser rendering it as bold markup.
- **Root cause:** `q` is concatenated into the HTML template string.
- **Remediation:** `escapeHtml()` is applied to every value in the page, and a CSP header is added.
- **After:** `Results for: <b>&lt;b id=&quot;v5-marker&quot;&gt;V5-XSS-MARKER&lt;/b&gt;</b>`. The screenshot `after/V5_fixed_search_escaped.png` shows it as literal text.
- **Note:** the tool proves reflection and escaping. Script execution is confirmed **manually** in the browser using the harmless alert payload above.

## V6 — CSRF (bonus) · `POST /api/profile/update` · account `alice`
- **Input:** signed in as alice, a profile-update POST with **no CSRF token**.
- **Expected (secure):** a request without a valid token is rejected (403); the real form still works.
- **Before:** `HTTP 200 {"ok":true,"csrf_protected":false,...}` — the update was accepted with no token.
- **Root cause:** state-changing POST trusted on the session cookie alone, no anti-CSRF token.
- **Remediation:** per-session synchronizer token required on every update; SameSite=strict cookies.
- **After:** `HTTP 403 {"error":"CSRF token missing or invalid"}`; the token-bearing form still saves (regression PASS). Screenshot: `*/V6_profile_update_form_*.png`.

## V7 — Verbose error / information disclosure (bonus) · `GET /api/report?rows=abc`
- **Input:** a malformed `rows` value (`abc`).
- **Expected (secure):** generic error, no stack trace or internals.
- **Before:** `HTTP 500` with the full stack trace, source file paths, `node v24.17.0`, platform and cwd. Screenshot: `before/V7_report_error_vulnerable.png`.
- **Root cause:** a verbose error handler returns `err.stack` and runtime details; `x-powered-by` left on.
- **Remediation:** input validation (generic 400), `x-powered-by` removed, error handler never sends a stack trace.
- **After:** `HTTP 400 {"error":"Parameter \"rows\" must be a whole number between 0 and 1000"}`. Screenshot: `after/V7_report_error_fixed.png`.

---

## Error-handling evidence
With the portal stopped, running V1 gave `ERROR: Target unreachable (ECONNREFUSED)`. It was not counted as a finding.

## Screenshots
| File | Shows |
|---|---|
| `tool_dashboard.png` | Testing dashboard with the before-fix results and the before/after comparison |
| `report_page.png` | The printable HTML report |
| `before/portal_vulnerable_login.png` | Login page of the vulnerable build |
| `before/V5_vulnerable_search_raw_markup.png` | Marker rendered as markup |
| `after/portal_fixed_login.png` | Login page of the fixed build |
| `after/V5_fixed_search_escaped.png` | Marker shown as escaped text |

### Browser confirmation (real Edge browser, logged-in sessions)
Each screenshot below exists in `before/` with the suffix `_vulnerable` and in `after/` with the suffix `_fixed`.

| Screenshot | Vulnerable build | Fixed build |
|---|---|---|
| `legit_login_alice_dashboard` | Valid login works | Valid login still works |
| `V1_dashboard_after_injection` | Dashboard shows `LOGGED-IN-AS: admin` | Stays on `/login` (HTTP 401) |
| `V2_quick_login_no_password` | Bob's dashboard, no password entered | "Invalid username or password" |
| `V3_admin_baseline_alice` | ACCESS DENIED | ACCESS DENIED |
| `V3_admin_role_param_alice` | ADMIN PANEL marker, effective role admin | ACCESS DENIED |
| `V4_own_profile_alice` | Own profile #1 | Own profile #1 still works |
| `V4_profile2_as_alice` | Bob's email and `PROFILE-MARKER-BOB-2002` | "Access denied: you can only view your own profile" |
| `V5_alert_payload_page` | Payload rendered as an image element | Payload shown as text |

* **V5 script execution:** the browser recorded `alert("V5 local XSS demo") fired` on the vulnerable build and `no dialog fired` on the fixed build. See `browser_check_log_*.txt`. A native alert box can't appear in a screenshot, so the log records it.
* **V1 request/response:** captured from the browser in `V1_network_capture_*.txt`.

**Optional, during the live demo:** open DevTools (F12) → **Network** tab and show the V1 login request yourselves. The brief asks for at least one case to be inspected this way by the team.
