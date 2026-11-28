# Live demo script (2–3 minutes) + explanations

## Before judges arrive
1. `run_vulnerable.bat` and `run_tool.bat` are running. Open http://127.0.0.1:5001 and http://127.0.0.1:5000.
2. In the tool, select **Before fix**.

## Script
**(0:00) Intro.**
"We built an ACME employee portal on the MERN stack: MongoDB, Express, React and Node. There are three apps. The intentionally vulnerable portal on port 5000, a fixed portal, and our testing tool on port 5001. The tool can only target 127.0.0.1:5000."

**(0:15) Legitimate use.**
Log in as `alice` / `alice123`. Point out the dashboard with the `LOGGED-IN-AS` marker and the role. Show that `/admin` says **ACCESS DENIED**. Log out, then try a wrong password: it fails.

**(0:40) Tool, before fix.**
Click **Run all tests**. All five turn red (VULNERABLE). Point at the evidence for each:
- V1: the dashboard identity is `admin`, reached with `{"$ne": null}`.
- V2: Bob got a session without a password.
- V3: the admin marker appeared after adding `?role=admin`.
- V4: Alice saw Bob's `PROFILE-MARKER-BOB-2002`.
- V5: the marker was reflected raw.

Then say: "HTTP 200 alone is never a finding. We verify identity, markers and escaping."

**(1:10) Manual confirmation.**
Click **open manual browser check** on V5. The alert box appears. Show `/admin?role=admin` as alice. Open DevTools → Network and show the V1 request and response.

**(1:30) Fixes.**
Stop the vulnerable portal and run `run_fixed.bat`. The tool's banner now detects the **FIXED** build. Select **After fix** and click **Run all tests**. All five turn green (NOT VULNERABLE), and every legit-use check says PASS. Show the before/after comparison table.

**(2:10) Evidence.**
Click **Printable report**, then **Export CSV/JSON**, then **Save to evidence/**.
"Passing these five tests doesn't make the app production-secure. CSRF protection, rate limiting and HTTPS would be next."

---

## One-paragraph explanations (any team member can give these)

**V1 NoSQL injection.**
*What:* the login query was built from raw request values.
*Why:* if `password` is the object `{"$ne": null}` instead of a string, MongoDB reads it as "password is not null", which matches the admin.
*Demo:* the tool logs in with that input and confirms through `/api/me` that we are admin.
*Fix:* reject anything that isn't a string, look the user up only by `{$eq: username}`, turn on `sanitizeFilter`, and compare a salted scrypt hash in constant time.
*Verified:* 401, no session, and valid login still works.

**V2 Authentication bypass.**
*What:* quick-login checked that the user exists but ignored the result of the password check.
*Fix:* it now calls the same `authenticate()` function as normal login.
*Verified:* a missing or wrong password gets 401, and the correct password still works.

**V3 Privilege escalation.**
*What:* the admin check trusted `?role=` from the URL.
*Fix:* the role comes from the database record of the signed-in user. The session stores only the user ID, so the client can't influence the role.
*Verified:* alice gets 403 with or without `?role`, and the real admin still gets the panel.

**V4 IDOR.**
*What:* `/profile/:id` returned any profile to any signed-in user.
*Fix:* allow access only if `session uid === id` or the user is a database-verified admin.
*Verified:* alice gets 403 on profile #2 but can still read #1, and the admin can read everything.

**V5 Reflected XSS.**
*What:* the search term was pasted into the HTML response without escaping, so the browser runs `<img onerror>`.
*Fix:* HTML-escape every value written into the page, plus a CSP header that blocks inline script.
*Verified:* the marker is shown as `&lt;b&gt;` text and the manual alert no longer fires.

**V6 CSRF (bonus).**
*What:* the profile-update POST was trusted on the session cookie alone, with no anti-CSRF token, so a forged cross-site request could change a user's data.
*Fix:* a per-session synchronizer token is required on every update, and cookies are SameSite=strict.
*Verified:* a tokenless update returns 403, while the real form (which carries the token) still saves.

**V7 Verbose error / information disclosure (bonus).**
*What:* a malformed request returned a full stack trace with source file paths, the Node version and the working directory.
*Fix:* validate input and return a generic 400, remove the x-powered-by header, and never send stack traces.
*Verified:* `/api/report?rows=abc` returns a generic 400 with no internals.

> V6 and V7 are the brief's optional extension (section 14) — bonus work that makes our submission stand out, without replacing V1–V5.
