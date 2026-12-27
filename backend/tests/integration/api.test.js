import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { createApp } from '../../src/app.js';
import { connectDB, disconnectDB } from '../../src/config/db.js';
import { chatRateLimiter } from '../../src/middleware/rateLimit.js';
import { initSocketServer } from '../../src/services/socketService.js';
import { ensureDefaultUsers, ensureDemoMatch } from '../../src/utils/seed.js';

describe('Krikbuzz Live API & Socket.IO integration tests', () => {
  let server;
  let baseUrl;
  let app;
  let adminToken;
  let fanToken;
  let fan2Token;

  before(async () => {
    process.env.AI_PROVIDER = 'none';
    await connectDB({ forceInMemory: true });
    await ensureDemoMatch('demo');
    await ensureDefaultUsers();
    chatRateLimiter.reset();

    app = createApp();
    server = http.createServer(app);
    initSocketServer(server);

    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  it('GET /api/health returns healthy status and DB connected', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database.ready, true);
  });

  it('auth signup/login works and prevents fan self-escalation to admin', async () => {
    // Attempt privilege escalation via signup payload
    const fanRes = await request(app).post('/api/auth/signup').send({
      name: 'Fan One',
      email: 'fan1@test.com',
      password: 'Password123!',
      role: 'admin',
    });
    assert.equal(fanRes.status, 201);
    assert.equal(fanRes.body.user.role, 'fan');
    fanToken = fanRes.body.token;

    const fan2Res = await request(app).post('/api/auth/signup').send({
      name: 'Fan Two',
      email: 'fan2@test.com',
      password: 'Password123!',
    });
    assert.equal(fan2Res.status, 201);
    fan2Token = fan2Res.body.token;

    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@krikbuzz.live',
      password: process.env.ADMIN_PASSWORD || 'Admin@12345',
    });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.user.role, 'admin');
    adminToken = adminRes.body.token;
  });

  it('GET /api/matches lists demo match', async () => {
    const res = await request(app).get('/api/matches');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.matches));
    assert.ok(res.body.matches.some((m) => m.matchId === 'demo'));
  });

  it('POST /api/matches/demo/simulate enforces admin authorization', async () => {
    const unauth = await request(app).post('/api/matches/demo/simulate').send({});
    assert.equal(unauth.status, 401);

    const forbidden = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({});
    assert.equal(forbidden.status, 403);
  });

  it('enforces predictions: one per over, lock on over start, 10/3/0 scoring, leaderboard', async () => {
    // Fan 1 predicts Over 1 bucket '6-10'
    const p1 = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ over: 1, bucket: '6-10' });
    assert.equal(p1.status, 201);

    // Duplicate prediction rejected
    const dup = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ over: 1, bucket: '11+' });
    assert.equal(dup.status, 409);

    // Fan 2 predicts Over 1 bucket '0-5' (adjacent if actual is 6-10)
    const p2 = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ over: 1, bucket: '0-5' });
    assert.equal(p2.status, 201);

    // Bowl first legal ball (4 runs) — starts Over 1 and locks predictions
    const b1 = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ runs: 4 });
    assert.equal(b1.status, 201);
    assert.equal(b1.body.ball.seq, 1);
    assert.equal(b1.body.match.overs, '0.1');

    // Late prediction for Over 1 must be locked (409)
    const lateUser = await request(app).post('/api/auth/signup').send({
      name: 'Late Fan',
      email: 'late@test.com',
      password: 'Password123!',
    });
    const latePred = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${lateUser.body.token}`)
      .send({ over: 1, bucket: '6-10' });
    assert.equal(latePred.status, 409);
    assert.equal(latePred.body.locked, true);

    // Bowl a wide (illegal ball — legalBalls stays 1, runs increases by 1 -> total 5)
    const wide = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ extraType: 'wide', runs: 1 });
    assert.equal(wide.status, 201);
    assert.equal(wide.body.ball.seq, 2);
    assert.equal(wide.body.ball.legalBall, false);
    assert.equal(wide.body.match.overs, '0.1');
    assert.equal(wide.body.match.runs, 5);

    // Remaining 5 legal balls totaling 3 runs (1+1+1+0+0 -> over total 8 -> bucket '6-10')
    for (const runs of [1, 1, 1, 0, 0]) {
      const step = await request(app)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ runs });
      assert.equal(step.status, 201);
    }

    // Verify 6 legal balls = 1.0 over, total runs = 8, seq = 7
    const ballsRes = await request(app).get('/api/matches/demo/balls?since=0');
    assert.equal(ballsRes.status, 200);
    assert.equal(ballsRes.body.count, 7);
    assert.equal(ballsRes.body.latestSeq, 7);
    const seqs = ballsRes.body.balls.map((b) => b.seq);
    assert.deepEqual(seqs, [1, 2, 3, 4, 5, 6, 7]);

    // Check leaderboard: Fan 1 exact (10 pts), Fan 2 adjacent (3 pts)
    const lbRes = await request(app).get('/api/matches/demo/leaderboard');
    assert.equal(lbRes.status, 200);
    assert.equal(lbRes.body.leaderboard.length, 2);
    assert.equal(lbRes.body.leaderboard[0].name, 'Fan One');
    assert.equal(lbRes.body.leaderboard[0].totalPoints, 10);
    assert.equal(lbRes.body.leaderboard[1].name, 'Fan Two');
    assert.equal(lbRes.body.leaderboard[1].totalPoints, 3);
  });

  it('GET /api/matches/demo/balls?since=3 replays strictly ordered missed balls', async () => {
    const res = await request(app).get('/api/matches/demo/balls?since=3');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.balls.map((b) => b.seq),
      [4, 5, 6, 7]
    );
  });

  it('Socket.IO /ws replays missed balls via ?matchId=demo&since=4 without duplicates', async () => {
    const socket = ioClient(baseUrl, {
      path: '/ws',
      query: { matchId: 'demo', since: '4' },
      transports: ['websocket'],
    });

    const replay = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Replay timeout')), 4000);
      socket.on('replay', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    assert.equal(replay.matchId, 'demo');
    assert.equal(replay.since, 4);
    assert.deepEqual(
      replay.balls.map((b) => b.seq),
      [5, 6, 7]
    );

    socket.disconnect();
  });

  it('fan chat blocks abuse with HTTP 422 and enforces 5 msgs / 10s rate limit', async () => {
    // Abusive message -> HTTP 422
    const blocked = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'shut up you stupid fucking idiot' });
    assert.equal(blocked.status, 422);
    assert.equal(blocked.body.flagged, true);

    // 5 clean messages allowed (note: blocked message hit limiter; reset to test exact 5/10s quota cleanly)
    chatRateLimiter.reset();
    for (let i = 1; i <= 5; i++) {
      const ok = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `Great shot #${i}!` });
      assert.equal(ok.status, 201);
    }

    // 6th message within 10s -> HTTP 429
    const rateLimited = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Message six!' });
    assert.equal(rateLimited.status, 429);

    // Persisted chat messages exclude the abusive message
    const list = await request(app).get('/api/matches/demo/chat');
    assert.equal(list.status, 200);
    assert.equal(list.body.count, 5);
  });

  it('POST /api/matches/demo/ask answers strictly from stored DB stats', async () => {
    const res = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current score?' });
    assert.equal(res.status, 200);
    assert.equal(res.body.grounded, true);
    assert.match(res.body.answer, /8\/0/);
    assert.match(res.body.answer, /1\.0/);
    assert.equal(res.body.statsSnapshot.score, '8/0');
    assert.equal(res.body.statsSnapshot.overs, '1.0');
  });
});
