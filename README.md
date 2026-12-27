# Krikbuzz Live

Real-time, AI-powered cricket scoreboard, over prediction game, moderated fan chat, and grounded match assistant built for the **India AI Open Round 2 Full Stack Developer Challenge**.

## Tech Stack

- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS, React Router, Axios, Socket.IO Client, Lucide React
- **Backend:** Node.js, Express.js, Mongoose, MongoDB Atlas, Socket.IO (`/ws`), JWT, bcryptjs
- **AI Layer:** Gemini API or Groq API with automatic deterministic, DB-grounded fallback when no API key is configured
- **Deployment:** Vercel (frontend), Render (backend), MongoDB Atlas (persistent storage)

## Features Implemented

1. **Authentication & RBAC:** Signup/login with bcrypt-hashed passwords and JWT tokens. Roles are `fan` and `admin` enforced server-side. Self-signup cannot escalate to `admin` without a server-configured `ADMIN_SIGNUP_CODE`.
2. **Live Cricket Scoreboard:** Tracks runs, wickets, overs, legal balls (wides/no-balls do not increment legal ball count), run rate, required run rate, boundaries (4s/6s), extras breakdown, active batters, bowlers, fall of wickets, and persistent ball history.
3. **Continuous Cricket Simulator:** Automatically bowls a delivery every **3 seconds** for match ID `demo`, persisting each ball with strictly increasing `seq` numbers. Admin controls support step, pause, resume, reset edition, and deterministic delivery overrides.
4. **Real-Time Socket.IO (`/ws`):** Broadcasts every delivery in order, accepts `?matchId=demo&since=<seq>`, and replays missed deliveries on reconnect without duplicates or gaps.
5. **Over Predictions & Leaderboard:** Buckets `0-5`, `6-10`, `11+`. One prediction per fan per over (enforced by a compound unique MongoDB index). Predictions lock immediately when the over begins. Scoring awards **10 points** (exact), **3 points** (adjacent), **0 points** (miss).
6. **Moderated Fan Chat:** Real-time Socket.IO chat with sliding-window rate limiting (**5 messages / 10 seconds per user**, returning HTTP `429`), AI + local abusive/spam moderation (**HTTP `422`** for blocked messages), and persistent message storage.
7. **AI Commentary & Ask the Match:** Asynchronously enriches every delivery with AI commentary without blocking live delivery broadcast. **Ask the Match** grounds every answer strictly in stored MongoDB match stats (zero hallucinations) with a complete deterministic fallback when API keys are omitted.

## Project Structure

```text
D:\krikbuzz-live\
├── backend/
│   ├── src/
│   │   ├── config/          # env.js, db.js
│   │   ├── models/          # User, Match, Ball, Prediction, ChatMessage
│   │   ├── middleware/      # auth.js, rateLimit.js, errorHandler.js
│   │   ├── services/        # cricketEngine, simulator, aiService, socketService
│   │   ├── controllers/     # health, auth, match, prediction, chat, ai
│   │   ├── routes/          # healthRoutes, authRoutes, matchRoutes
│   │   ├── utils/           # validators.js, seed.js
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # HTTP + Socket.IO + auto-simulator bootstrap
│   ├── tests/
│   │   ├── unit/            # cricketEngine, rateLimit, aiService
│   │   └── integration/     # Full API + Socket.IO /ws replay suite
│   ├── render.yaml
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios client + WS URL helper
│   │   ├── context/         # AuthContext
│   │   ├── hooks/           # useMatchSocket (/ws + replay + dedupe)
│   │   ├── components/      # Navbar, ScoreboardHeader, BallFeed, PredictionPanel,
│   │   │                    # LeaderboardPanel, FanChatPanel, AskMatchPanel, AdminControls
│   │   ├── pages/           # AuthPage, LiveMatchPage, AdminPage
│   │   ├── utils/           # formatters.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json
│   └── package.json
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── package.json
└── README.md
```

## API Contract

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server, DB, simulator & AI health status |
| `GET` | `/api/matches` | Public | List matches (ensures `demo` exists) |
| `GET` | `/api/matches/:id` | Public | Full match summary snapshot |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Ordered ball history strictly after `seq` |
| `POST` | `/api/auth/signup` | Public | Register fan account (returns JWT) |
| `POST` | `/api/auth/login` | Public | Login fan or admin (returns JWT) |
| `GET` | `/api/auth/me` | JWT | Verify current user session |
| `GET` | `/api/matches/:id/predictions` | JWT | Current user's predictions |
| `POST` | `/api/matches/:id/predictions` | JWT | Submit over prediction (`0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/:id/leaderboard` | Public | Aggregated prediction leaderboard |
| `GET` | `/api/matches/:id/chat` | Public | Fetch persisted fan chat history |
| `POST` | `/api/matches/:id/chat` | JWT | Send moderated message (`422` abusive, `429` >5/10s) |
| `POST` | `/api/matches/:id/ask` | Public | Ask the Match (DB-grounded AI Q&A) |
| `POST` | `/api/matches/:id/simulate` | Admin JWT | Step / override / pause / resume / reset simulator |

### Socket.IO Real-Time Protocol

- **Path:** `/ws`
- **Query Params:** `?matchId=demo&since=<lastSeq>`
- **Server Events:**
  - `sync` — initial match summary & `latestSeq`
  - `replay` — ordered array of missed deliveries (`seq > since`)
  - `ball` — individual delivery event (live or replayed)
  - `ball:commentary` — asynchronous AI commentary update for a delivered ball
  - `match:update` — refreshed scoreboard snapshot
  - `over:locked` — fired when an over begins and predictions lock
  - `prediction:scored` / `leaderboard:update` — fired when an over finishes and scores calculate
  - `chat:message` — moderated fan chat message
- **Client Events:**
  - `sync:request` — `{ matchId, since }` to manually pull missed deliveries

## Default Seeded Admin Account

When `SEED_DEFAULT_USERS=true` (enabled by default in `.env.example`):
- **Email:** `admin@krikbuzz.live`
- **Password:** `Admin@12345` *(override via `ADMIN_PASSWORD` in production!)*

## Local Setup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Configure environment variables:**
   - Copy `.env.example` to `backend/.env` and fill in `MONGODB_URI` (MongoDB Atlas) and `JWT_SECRET`.
   - Optionally add `GEMINI_API_KEY` or `GROQ_API_KEY` (works cleanly without keys via fallback).
   - For quick local testing without MongoDB Atlas, set `USE_IN_MEMORY_DB=true` in `backend/.env`.
3. **Run backend and frontend (two terminals):**
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
   - Backend: `http://localhost:5000`
   - Frontend: `http://localhost:5173`

## Running Tests

```bash
npm test
```

Runs:
- Unit tests (`cricketEngine`, `rateLimit`, `aiService`)
- Integration tests (Express API + real Mongoose/in-memory MongoDB + Socket.IO `/ws` replay + moderation `422` + rate limit `429` + prediction locking & scoring)

## Deployment Instructions

### 1. MongoDB Atlas
1. Create a free M0 cluster on MongoDB Atlas.
2. Create a database user and whitelist network access (`0.0.0.0/0` for Render dynamic IPs or Render's egress IPs).
3. Copy the connection string into `MONGODB_URI`.

### 2. Backend on Render
1. Push this repo to GitHub.
2. Create a new **Web Service** on Render pointing to the repo with Root Directory `backend` (or deploy using [render.yaml](file:///D:/krikbuzz-live/backend/render.yaml)).
3. Build command: `npm install`
4. Start command: `npm start`
5. Health check path: `/api/health`
6. Set required env vars: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (your Vercel URL), `ADMIN_PASSWORD`, and optional `GEMINI_API_KEY` / `GROQ_API_KEY`.

### 3. Frontend on Vercel
1. Import the repo into Vercel and set **Root Directory** to `frontend`.
2. Framework preset: **Vite** (`npm run build`, output `dist`).
3. Set env vars:
   - `VITE_API_URL=https://<your-render-backend>.onrender.com`
   - `VITE_WS_URL=https://<your-render-backend>.onrender.com`
4. [vercel.json](file:///D:/krikbuzz-live/frontend/vercel.json) handles SPA client-side routing rewrites automatically.
