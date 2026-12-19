# Legend Turf Tournament — Live CricScore App

Full-stack **real-time cricket scoring platform** for turf & local tournaments with:
- **Team-wise Registration** (team colors, captain, contact, bulk squad player import, roles & jersey numbers)
- **Match Creation & Scheduling** (custom overs 1–50, custom players per side 2–11 for turf cricket, toss & openers)
- **Instant Live Scoreboard & Ball-by-Ball Updates** via Socket.IO WebSockets to ALL connected viewers simultaneously
- **Full Match Scorecard** (1st & 2nd innings, batting card, extras breakdown, fall of wickets, bowling card, over-by-over ball bubbles, live commentary feed)
- **Pro Ball-by-Ball Scorer Keypad** (0/1/2/3/4/6, Wide, No-Ball, Bye, Leg-Bye, Wicket with dismissal types & fielder, automatic strike rotation, over completion alerts, Swap Strike, **Undo Last Ball**, End Innings)
- **Every Player Record (Team-wise & Tournament-wide)** (Matches, Runs, Balls, HS, Avg, SR, 4s, 6s, 30s/50s, Overs, Wickets, Econ, Best Bowling, Catches, Run Outs, MoM Awards, MVP Points)
- **Points Table & Standings** with automatic Net Run Rate (NRR)
- **Man of the Match** (auto-suggested from impact formula + manual override)
- **Android APK Ready** via Capacitor 7 + GitHub Actions cloud APK builder!

## Project Structure
```
e:\cricscore
├── backend/                  # Node.js + Express + Socket.IO + built-in SQLite (node:sqlite)
│   └── src/
│       ├── db.js             # Persistent SQLite schema
│       ├── engine.js         # Scorecards, NRR, player career stats, leaderboards, MoM
│       ├── seed.js           # Rich sample tournament data (auto-seeds on empty DB)
│       └── server.js         # REST API + Socket.IO real-time broadcaster + SPA host
├── app/                      # React 19 + Vite + Tailwind v4 + Capacitor 7 Android
│   ├── public/logo.jpg       # Legend Turf Tournament branding
│   ├── resources/            # Source icon & splash for Android APK generation
│   ├── capacitor.config.json # Android APK configuration
│   └── src/                  # Mobile-first dark gold UI
├── .github/workflows/
│   └── build-apk.yml         # Zero-setup cloud Android APK builder
├── render.yaml               # One-click backend + web deploy config
└── RELEASE_APK_GUIDE.md      # Complete APK build, signing & release guide
```

## Quick Start (Local)
Requirements: **Node.js >= 22.5** (built-in `node:sqlite` supported; tested on Node 24).

```powershell
# 1. Install dependencies
npm --prefix backend install
npm --prefix app install

# 2. Start Backend (Terminal 1) — runs on http://localhost:4000
npm --prefix backend start

# 3. Start Frontend Dev Server (Terminal 2) — runs on http://localhost:5173
npm --prefix app run dev
```

Or build once and serve everything from the backend on `http://localhost:4000`:
```powershell
npm --prefix app run build
npm --prefix backend start
```

### Default Scorer PIN
- Default PIN: **`1234`** (change anytime via `SCORER_PIN` in `backend/.env`).
- Spectators can watch live scores, scorecards, team rosters, and all player records **without** a PIN.

## Build & Release Android APK
See **[RELEASE_APK_GUIDE.md](./RELEASE_APK_GUIDE.md)** for full instructions covering:
- Hosting the backend on Render (free tier) or local turf Wi-Fi
- One-click GitHub Actions APK build (no Android Studio required)
- Generating a signed keystore & building a release `.apk` / Play Store `.aab`
