# 🚀 START HERE — Simple Guide (Visio Spark 2026)

Ye guide bilkul aasaan steps mein batati hai ke kya karna hai.
Project folder: `OneDrive\Desktop\Hackthon`

---

## 📦 Project mein kya hai (3 cheezein)

| # | Folder | Kya hai | Port |
|---|---|---|---|
| 1 | `vulnerable_app/` | Kamzor portal (5 + 2 bonus vulnerabilities) | 5000 |
| 2 | `fixed_app/` | Theek kiya hua portal (sab fixed) | 5000 |
| 3 | `pentest_tool/` | Testing tool (Web Security Lab) | 5001 |

**Zaroori baat:** `vulnerable_app` aur `fixed_app` **dono ek hi port 5000** par chalte hain —
ek waqt mein **sirf ek**. Testing tool hamesha 5001 par.

---

## ✅ EK BAAR KA SETUP (agar pehle se nahi hua)

1. File explorer mein `Hackthon` folder kholein.
2. `install_all.bat` par **double-click** karein.
3. Ruk kar poora hone dein (pehli baar MongoDB download hota hai — internet chahiye).
4. "installed and built" likha aaye to setup ho gaya.

---

## ▶️ ROZ CHALANE KA TAREEQA

### Step 1 — Testing tool chalayein (hamesha chalta rahega)
- `run_tool.bat` par double-click → tool 5001 par chal gaya.
- Browser mein kholein: **http://127.0.0.1:5001**

### Step 2 — Vulnerable portal chalayein
- `run_vulnerable.bat` par double-click → portal 5000 par (🔴 laal badge).
- Browser mein kholein: **http://127.0.0.1:5000**
- Login: **alice / alice123** (ya bob/bob123, admin/admin123)

---

## 🧪 TEST KAISE KAREIN (2 part)

> **Golden rule:** Tool ka phase (Before/After) aur chal raha portal — dono match hone chahiye.
> Tool upar-right mein batata hai: "Detected: VULNERABLE build" ya "FIXED build".

### PART 1 — BEFORE FIX (vulnerable test)
1. `run_vulnerable.bat` chal raha ho (🔴 laal).
2. Tool (5001) mein upar **"Before fix (vulnerable app)"** par click.
3. **"▶ Run all tests"** dabayein.
4. ✅ Natija: saari **7 cards LAAL — VULNERABLE**.

### PART 2 — AFTER FIX (fixed test)
1. Vulnerable portal window **band karein** (us window mein Ctrl+C ya cross).
2. `run_fixed.bat` par double-click → ab 5000 par FIXED app (🟢 hara).
3. Tool mein upar right "Detected: **FIXED build**" (hara) ho jaye — refresh (Ctrl+Shift+R) kar lein.
4. Tool mein **"After fix (fixed app)"** par click.
5. **"▶ Run all tests"** dabayein.
6. ✅ Natija: saari **7 cards GREEN — NOT VULNERABLE**.

### Report save karein
- Tool mein **"Save to evidence/"** dabayein → report files ban jayengi (`evidence/` folder).
- **"Printable report"** se PDF jaisa report bhi dekh/print kar sakte hain.

---

## ⚠️ AGAR PEELA WARNING AAYE

> "Phase is After fix but the target reports the VULNERABLE build…"

Matlab: aap ne galat phase chuna. Theek karein:
- Vulnerable chal raha hai → **"Before fix"** chunein.
- Fixed test karna hai → pehle `run_fixed.bat` chalayein, phir **"After fix"**.
- Galat results hatane ke liye **"Clear Before fix"** / **"Clear After fix"** dabayein.

---

## 🖥️ BROWSER SE KHUD DEKHNA (manual proof)

Pehle **alice / alice123** se login karein, phir address bar mein:

| V | Address | Vulnerable (🔴) | Fixed (🟢) |
|---|---|---|---|
| V3 | `127.0.0.1:5000/admin?role=admin` | Admin Panel khulta hai | ACCESS DENIED |
| V4 | `127.0.0.1:5000/profile/2` | Bob ka profile dikhta hai | Access denied |
| V5 | `127.0.0.1:5000/search?q=<img src=x onerror="alert('hi')">` | alert box aata hai | text dikhta hai |
| V7 | `127.0.0.1:5000/api/report?rows=abc` | stack trace leak | generic 400 |

V2 (Quick login): Logout → **Quick login** tab → `bob` + password **khali** → Vulnerable par login ho jata hai, Fixed par block.

V1 (Injection): login page par F12 → Console → paste:
```
fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:{$ne:null}})}).then(()=>location='/dashboard')
```
Vulnerable par admin ban jata hai, Fixed par fail.

---

## 🎤 JUDGE KO 2-MINUTE DEMO

1. Vulnerable portal dikhayein → alice se login → upar 🔴 **VULNERABLE LAB MODE** banner.
2. Tool → "Before fix" → "Run all tests" → **7 laal**.
3. 1-2 kamzori browser mein dikhayein (V3 `?role=admin`, V5 alert).
4. Vulnerable band → `run_fixed.bat` → 🟢 **SECURE MODE** banner.
5. Tool → "After fix" → "Run all tests" → **7 green**.
6. Wahi browser test fixed par → sab block.
7. "Save to evidence/" + "Printable report" dikhayein.

Poori speech `DEMO_SCRIPT.md` file mein hai.

---

## ❓ QUICK FIXES

- **Badge/mode galat dikh raha?** → Ctrl+Shift+R (hard refresh).
- **"Port 5000 already in use"?** → pehle wali portal window band karein.
- **Tool "Target unreachable"?** → portal (5000) chalu nahi; `run_vulnerable.bat` ya `run_fixed.bat` chalayein.
- **Database reset karna?** → portal chalu rakhte hue `reset_database.bat` chalayein.

---

## 📤 SUBMISSION

- Final file: **`2_WebSecurity.zip`** (team ID 2).
- Ismein sab shamil hai: teeno apps, evidence, README, scripts.
- Submit karne se pehle: README.md aur DEMO_SCRIPT.md ek baar parh lein.

**Yaad rakhein:** Mode "app" se decide hota hai (`run_vulnerable` vs `run_fixed`),
login tab (Sign in / Quick login) se **nahi**. Dono tab usi app ke hisaab se vulnerable ya fixed hote hain.
