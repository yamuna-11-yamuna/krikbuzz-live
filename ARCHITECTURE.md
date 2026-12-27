# Krikbuzz Live — Architecture & Walkthrough Guide

This document explains how Krikbuzz Live is structured so every design decision is easy to trace and present.

## System Overview

```mermaid
flowchart LR
  Client["React + Vite Client<br/>(Vercel)"]
  API["Express REST API<br/>(Render)"]
  WS["Socket.IO Server<br/>Path: /ws"]
  Sim["Match Simulator<br/>(3s Loop + Mutex)"]
  AI["AI Service<br/>(Gemini / Groq / Fallback)"]
  DB[("MongoDB Atlas<br/>(Mongoose)")]

  Client -->|Axios + JWT| API
  Client <-->|WebSocket ?matchId=demo&since=seq| WS
  API --> DB
  API --> AI
  API -->|Manual Admin Trigger| Sim
  Sim --> DB
  Sim --> WS
  Sim -.->|Async Commentary| AI
  AI -.->|Update + Emit| WS
```

## Core Data Models & Indexes

1. **`User`** (`backend/src/models/User.js`)
   - Fields: `name`, `email` (unique), `passwordHash` (`select: false`), `role` (`fan` | `admin`).
2. **`Match`** (`backend/src/models/Match.js`)
   - Fields: `matchId` (`demo`, unique), `edition`, `inningsNumber`, `currentSeq` (monotonic across match lifetime), `runs`, `wickets`, `legalBalls`, `extras`, `fours`, `sixes`, `startedOver`, `completedOver`, `runRate`, `requiredRunRate`, `batters[]`, `bowlers[]`, `fallOfWickets[]`, `simulatorPaused`.
3. **`Ball`** (`backend/src/models/Ball.js`)
   - Compound unique index: `{ matchId: 1, seq: 1 }` — guarantees strictly ordered, duplicate-free deliveries.
   - Compound query index: `{ matchId: 1, edition: 1, inningsNumber: 1, over: 1 }` — fast over run totals for scoring predictions.
4. **`Prediction`** (`backend/src/models/Prediction.js`)
   - Compound unique index: `{ matchId: 1, edition: 1, inningsNumber: 1, over: 1, userId: 1 }` — enforces one prediction per fan per over at the database level.
   - Fields: `bucket` (`0-5`, `6-10`, `11+`), `locked`, `scored`, `actualRuns`, `actualBucket`, `pointsAwarded`, `resultType`.
5. **`ChatMessage`** (`backend/src/models/ChatMessage.js`)
   - Index: `{ matchId: 1, createdAt: -1 }` for fast reverse-chronological history loads.

## Ordering & Replay Guarantee

Why clients never miss or duplicate a delivery:
1. **Per-match async mutex (`withMatchLock` in `simulator.js`):** Even if the 3-second timer and an admin manual trigger fire at the same millisecond, deliveries are serialized strictly one at a time.
2. **Monotonic `seq`:** `currentSeq` increments `1, 2, 3, ...` continuously (even across innings/match edition resets).
3. **Database-first emit:** A ball is saved to MongoDB *before* `io.to(room).emit('ball', dto)` is called.
4. **Reconnect replay (`/ws?matchId=demo&since=<seq>`):** On connection or reconnect, the server fetches all balls where `seq > since` sorted ascending, emits `replay` and individual `ball` events. The frontend `useMatchSocket` hook merges by `seq` into a `Map`, guaranteeing strict order and zero duplicates.

## Prediction Lifecycle & Scoring

- Before the first ball of Over `k` is bowled (`k > match.startedOver`), fans can submit one prediction (`0-5`, `6-10`, `11+`).
- On the first ball of Over `k`:
  - `match.startedOver` advances to `k`.
  - Existing predictions for Over `k` are flagged `locked: true`.
  - Any subsequent submission for `over <= startedOver` returns HTTP `409 Conflict`.
- On the 6th legal ball of Over `k` (`legalBalls % 6 === 0`):
  - Server sums `totalRuns` (bat runs + extras) for every ball in Over `k`.
  - Buckets are indexed `['0-5', '6-10', '11+']`:
    - `distance === 0` → **10 pts** (`exact`)
    - `distance === 1` → **3 pts** (`adjacent`)
    - `distance === 2` → **0 pts** (`miss`)
  - MongoDB aggregation recomputes the leaderboard and broadcasts `leaderboard:update`.

## Moderation, Rate Limiting & AI Grounding

- **Rate Limiter (`rateLimit.js`):** Per-user sliding window allows at most **5 messages per 10 seconds**. Excess requests return HTTP `429` with `Retry-After`.
- **Chat Moderation (`aiService.js`):** Runs *before* persisting. Local regex rules catch explicit profanity, slurs, phishing, and spam immediately; when Gemini or Groq keys are configured, an LLM check runs for nuanced toxicity. Rejected messages return **HTTP `422`** and are never stored in the public chat feed.
- **Async Ball Commentary:** Each delivery immediately saves/emits deterministic fallback commentary so real-time latency stays sub-10ms. Then `generateCommentaryAsync()` calls Gemini/Groq in the background (`setImmediate`), updates MongoDB, and emits `ball:commentary`.
- **Ask the Match:** Builds a strict `MATCH_FACTS` snapshot directly from MongoDB (`Match` + recent `Ball` records + last completed over). Both the AI system prompt and the deterministic fallback Q&A engine answer exclusively from `MATCH_FACTS`, preventing hallucinated stats.
