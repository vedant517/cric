import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server } from 'socket.io';
import { connectDb, collections, cleanDoc, getActiveDbInfo } from './db.js';
import {
  getFullMatch,
  getAllMatchesSummary,
  computeTournamentAnalytics,
  generateCommentary,
  getPlayersMap,
  evaluateMatchProgression,
  finalizeMatchWithAutoMom,
  buildBallLabel,
} from './engine.js';
import { seedSampleDataIfEmpty } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const SCORER_PIN = String(process.env.SCORER_PIN || '1234');
const TOKEN_SECRET =
  process.env.TOKEN_SECRET ||
  crypto.createHash('sha256').update(`legend-turf-secret:${SCORER_PIN}`).digest('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const SEED_SAMPLE = String(process.env.SEED_SAMPLE_DATA ?? 'true').toLowerCase() !== 'false';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const uid = () => crypto.randomUUID();

// In-memory brute-force protection for PIN login
const loginAttempts = new Map(); // ip -> { count, resetAt }
const MAX_LOGIN_ATTEMPTS = 6;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const revokedTokens = new Set();

function issueToken() {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || revokedTokens.has(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(`${expStr}.${nonce}`).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractBearerToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

function safePinEqual(inputPin) {
  const a = Buffer.from(String(inputPin ?? ''));
  const b = Buffer.from(SCORER_PIN);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isScorerRequest(req) {
  const token = extractBearerToken(req);
  if (token && verifyToken(token)) return true;
  const pin = req.headers['x-scorer-pin'];
  if (pin && safePinEqual(pin)) return true;
  return false;
}

function sanitizeTeamForViewer(team) {
  if (!team) return null;
  const { contact, ...safe } = team;
  return safe;
}

function sanitizeMatchForViewer(match) {
  if (!match) return null;
  return {
    ...match,
    team_a: sanitizeTeamForViewer(match.team_a),
    team_b: sanitizeTeamForViewer(match.team_b),
    toss_winner: sanitizeTeamForViewer(match.toss_winner),
    winner_team: sanitizeTeamForViewer(match.winner_team),
    innings: (match.innings || []).map((inn) => ({
      ...inn,
      batting_team: sanitizeTeamForViewer(inn.batting_team),
      bowling_team: sanitizeTeamForViewer(inn.bowling_team),
    })),
  };
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const app = express();
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(
  cors({
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

let connectedViewers = 0;
io.on('connection', (socket) => {
  connectedViewers += 1;
  io.emit('viewers:count', connectedViewers);

  socket.on('match:join', (matchId) => {
    if (matchId) socket.join(`match:${matchId}`);
  });
  socket.on('match:leave', (matchId) => {
    if (matchId) socket.leave(`match:${matchId}`);
  });
  socket.on('disconnect', () => {
    connectedViewers = Math.max(0, connectedViewers - 1);
    io.emit('viewers:count', connectedViewers);
  });
});

async function broadcastMatchUpdate(matchId, eventPayload = null) {
  const [match, list, analytics] = await Promise.all([
    getFullMatch(matchId),
    getAllMatchesSummary(),
    computeTournamentAnalytics(),
  ]);
  if (match) {
    const safeMatch = sanitizeMatchForViewer(match);
    io.emit('match:update', safeMatch);
    io.to(`match:${matchId}`).emit('match:detail', safeMatch);
  }
  if (eventPayload) {
    io.emit('ball:new', eventPayload);
  }
  io.emit('matches:list', list.map(sanitizeMatchForViewer));
  io.emit('analytics:update', analytics);
}

async function broadcastAll() {
  const [list, analytics, teams] = await Promise.all([
    getAllMatchesSummary(),
    computeTournamentAnalytics(),
    getTeamsWithPlayers(),
  ]);
  io.emit('matches:list', list.map(sanitizeMatchForViewer));
  io.emit('analytics:update', analytics);
  io.emit('teams:update', teams.map(sanitizeTeamForViewer));
}

async function getTeamsWithPlayers() {
  const col = collections();
  const [teamRows, playerRows] = await Promise.all([
    col.teams.find({}).sort({ name: 1 }).toArray(),
    col.players.find({}).toArray(),
  ]);
  const allPlayers = playerRows.map(cleanDoc).sort((a, b) => {
    const aj = a.jersey_no ?? 9999;
    const bj = b.jersey_no ?? 9999;
    if (aj !== bj) return aj - bj;
    return (a.name || '').localeCompare(b.name || '');
  });
  return teamRows.map(cleanDoc).map((t) => ({
    ...t,
    players: allPlayers.filter((p) => p.team_id === t.id),
  }));
}

function requireScorer(req, res, next) {
  if (isScorerRequest(req)) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized. Scorer/Admin login is required for this action.' });
}

// --- HEALTH & AUTH ---
app.get('/api/health', (req, res) => {
  const info = getActiveDbInfo();
  res.json({
    ok: true,
    app: 'Legend Turf Tournament API',
    time: new Date().toISOString(),
    viewers: connectedViewers,
    dbType: info.type,
    db: info.dbName,
  });
});

function handlePinAuth(req, res) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (entry && now < entry.resetAt && entry.count >= MAX_LOGIN_ATTEMPTS) {
    const waitSec = Math.ceil((entry.resetAt - now) / 1000);
    return res.status(429).json({
      ok: false,
      error: `Too many wrong PIN attempts. Try again in ${waitSec}s.`,
    });
  }

  const pin = String(req.body?.pin ?? '');
  if (safePinEqual(pin)) {
    loginAttempts.delete(ip);
    const token = issueToken();
    return res.json({ ok: true, role: 'scorer', token });
  }

  const nextCount = entry && now < entry.resetAt ? entry.count + 1 : 1;
  loginAttempts.set(ip, {
    count: nextCount,
    resetAt: entry && now < entry.resetAt ? entry.resetAt : now + LOGIN_WINDOW_MS,
  });
  return res.status(401).json({ ok: false, error: 'Incorrect Scorer PIN' });
}

app.post('/api/auth/verify-pin', handlePinAuth);
app.post('/api/auth/login', handlePinAuth);

app.get('/api/auth/session', (req, res) => {
  if (isScorerRequest(req)) {
    return res.json({ ok: true, role: 'scorer' });
  }
  return res.status(401).json({ ok: false, role: 'viewer' });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) revokedTokens.add(token);
  res.json({ ok: true });
});

// --- PUBLIC READ-ONLY VIEWER API (Strips captain contact info) ---
app.get('/api/viewer/matches', asyncHandler(async (req, res) => {
  const list = await getAllMatchesSummary();
  res.json(list.map(sanitizeMatchForViewer));
}));

app.get('/api/viewer/matches/:id', asyncHandler(async (req, res) => {
  const match = await getFullMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  res.json(sanitizeMatchForViewer(match));
}));

// --- TEAMS ---
app.get('/api/teams', asyncHandler(async (req, res) => {
  const list = await getTeamsWithPlayers();
  if (isScorerRequest(req)) return res.json(list);
  res.json(list.map(sanitizeTeamForViewer));
}));

app.post('/api/teams', requireScorer, asyncHandler(async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Team name is required' });

    const shortRaw = String(req.body?.short_name || '').trim().toUpperCase();
    const shortName =
      shortRaw.slice(0, 4) ||
      name
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 3) ||
      name.slice(0, 3).toUpperCase();

    const captainName = String(req.body?.captain_name || '').trim();
    const contact = String(req.body?.contact || '').trim();
    const color = String(req.body?.color || '#F5B82E').trim();
    const now = new Date().toISOString();
    const id = uid();
    const col = collections();

    await col.teams.insertOne({
      _id: id,
      id,
      name,
      short_name: shortName,
      captain_name: captainName,
      contact,
      color,
      created_at: now,
    });

    const playersInput = Array.isArray(req.body?.players) ? req.body.players : [];
    const playerDocs = [];
    for (const p of playersInput) {
      const pName = typeof p === 'string' ? p.trim() : String(p?.name || '').trim();
      if (!pName) continue;
      const pid = uid();
      playerDocs.push({
        _id: pid,
        id: pid,
        team_id: id,
        name: pName,
        role: p?.role || 'All-Rounder',
        jersey_no: p?.jersey_no !== undefined && p?.jersey_no !== '' ? Number(p.jersey_no) : null,
        batting_style: p?.batting_style || 'RHB',
        bowling_style: p?.bowling_style || 'RM',
        created_at: now,
      });
    }
    if (playerDocs.length > 0) {
      await col.players.insertMany(playerDocs);
    }

    const teams = await getTeamsWithPlayers();
    const created = teams.find((t) => t.id === id);
    await broadcastAll();
    res.status(201).json(created);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'A team with that name already exists.' });
    }
    throw err;
  }
}));

app.put('/api/teams/:id', requireScorer, asyncHandler(async (req, res) => {
  const { teams } = collections();
  const existing = await teams.findOne({ _id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Team not found' });

  await teams.updateOne(
    { _id: req.params.id },
    {
      $set: {
        name: String(req.body?.name ?? existing.name).trim(),
        short_name: String(req.body?.short_name ?? existing.short_name).trim().toUpperCase().slice(0, 4),
        captain_name: String(req.body?.captain_name ?? existing.captain_name).trim(),
        contact: String(req.body?.contact ?? existing.contact).trim(),
        color: String(req.body?.color ?? existing.color).trim(),
      },
    }
  );
  await broadcastAll();
  const list = await getTeamsWithPlayers();
  res.json(list.find((t) => t.id === req.params.id));
}));

app.delete('/api/teams/:id', requireScorer, asyncHandler(async (req, res) => {
  const teamId = req.params.id;
  const col = collections();
  const relatedMatches = await col.matches
    .find({ $or: [{ team_a_id: teamId }, { team_b_id: teamId }] })
    .project({ _id: 1 })
    .toArray();
  const matchIds = relatedMatches.map((m) => m._id);

  if (matchIds.length > 0) {
    await col.balls.deleteMany({ match_id: { $in: matchIds } });
    await col.innings.deleteMany({ match_id: { $in: matchIds } });
    await col.matches.deleteMany({ _id: { $in: matchIds } });
  }
  await col.players.deleteMany({ team_id: teamId });
  await col.teams.deleteOne({ _id: teamId });

  await broadcastAll();
  res.json({ ok: true });
}));

// --- PLAYERS ---
app.post('/api/teams/:id/players', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const team = await col.teams.findOne({ _id: req.params.id });
  if (!team) return res.status(404).json({ error: 'Team not found' });

  const now = new Date().toISOString();
  const list = Array.isArray(req.body?.players) ? req.body.players : [req.body];
  const created = [];

  for (const item of list) {
    const name = typeof item === 'string' ? item.trim() : String(item?.name || '').trim();
    if (!name) continue;
    const pid = uid();
    const jersey =
      item?.jersey_no !== undefined && item?.jersey_no !== '' && item?.jersey_no !== null
        ? Number(item.jersey_no)
        : null;
    const doc = {
      _id: pid,
      id: pid,
      team_id: team.id,
      name,
      role: item?.role || 'All-Rounder',
      jersey_no: Number.isFinite(jersey) ? jersey : null,
      batting_style: item?.batting_style || 'RHB',
      bowling_style: item?.bowling_style || 'RM',
      created_at: now,
    };
    created.push(doc);
  }

  if (created.length === 0) {
    return res.status(400).json({ error: 'Player name is required' });
  }
  await col.players.insertMany(created);
  await broadcastAll();
  const cleanCreated = created.map(cleanDoc);
  res.status(201).json(Array.isArray(req.body?.players) ? cleanCreated : cleanCreated[0]);
}));

app.put('/api/players/:id', requireScorer, asyncHandler(async (req, res) => {
  const { players } = collections();
  const existing = await players.findOne({ _id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Player not found' });

  const jersey =
    req.body?.jersey_no !== undefined && req.body?.jersey_no !== '' && req.body?.jersey_no !== null
      ? Number(req.body.jersey_no)
      : existing.jersey_no;

  await players.updateOne(
    { _id: req.params.id },
    {
      $set: {
        name: String(req.body?.name ?? existing.name).trim(),
        role: String(req.body?.role ?? existing.role),
        jersey_no: Number.isFinite(jersey) ? jersey : null,
        batting_style: String(req.body?.batting_style ?? existing.batting_style),
        bowling_style: String(req.body?.bowling_style ?? existing.bowling_style),
      },
    }
  );
  await broadcastAll();
  res.json(cleanDoc(await players.findOne({ _id: req.params.id })));
}));

app.delete('/api/players/:id', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const pid = req.params.id;
  const usedInBall = await col.balls.findOne({
    $or: [{ striker_id: pid }, { non_striker_id: pid }, { bowler_id: pid }, { out_player_id: pid }],
  });
  if (usedInBall) {
    return res.status(400).json({ error: 'Cannot delete player who has already appeared in recorded balls.' });
  }
  await col.players.deleteOne({ _id: pid });
  await broadcastAll();
  res.json({ ok: true });
}));

app.get('/api/players/:id/stats', asyncHandler(async (req, res) => {
  const [analytics, allMatches] = await Promise.all([
    computeTournamentAnalytics(),
    getAllMatchesSummary(),
  ]);
  const profile = analytics.all_players.find((p) => p.player_id === req.params.id);
  if (!profile) return res.status(404).json({ error: 'Player not found' });

  const history = [];
  for (const m of allMatches) {
    const batRows = m.innings.flatMap((i) =>
      i.batting_card.filter((b) => b.player_id === profile.player_id && (b.balls > 0 || b.is_out))
    );
    const bowlRows = m.innings.flatMap((i) =>
      i.bowling_card.filter((b) => b.player_id === profile.player_id && (b.legal_balls > 0 || b.wides > 0 || b.no_balls > 0))
    );
    if (batRows.length > 0 || bowlRows.length > 0 || m.man_of_match_id === profile.player_id) {
      history.push({
        match_id: m.id,
        title: m.title || `${m.team_a?.short_name} vs ${m.team_b?.short_name}`,
        matchup: `${m.team_a?.short_name} vs ${m.team_b?.short_name}`,
        status: m.status,
        result_text: m.result_text,
        is_mom: m.man_of_match_id === profile.player_id,
        batting: batRows[0] || null,
        bowling: bowlRows[0] || null,
      });
    }
  }
  res.json({ profile, history });
}));

// --- MATCHES ---
app.get('/api/matches', asyncHandler(async (req, res) => {
  const list = await getAllMatchesSummary();
  if (isScorerRequest(req)) return res.json(list);
  res.json(list.map(sanitizeMatchForViewer));
}));

app.get('/api/matches/:id', asyncHandler(async (req, res) => {
  const match = await getFullMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  if (isScorerRequest(req)) return res.json(match);
  res.json(sanitizeMatchForViewer(match));
}));

app.post('/api/matches', requireScorer, asyncHandler(async (req, res) => {
  const {
    team_a_id,
    team_b_id,
    overs_limit = 6,
    players_per_side = 8,
    title = '',
    venue = 'Legend Turf Ground',
    scheduled_at = null,
  } = req.body || {};
  if (!team_a_id || !team_b_id || team_a_id === team_b_id) {
    return res.status(400).json({ error: 'Please select two different teams.' });
  }
  const overs = Math.max(1, Math.min(50, Number(overs_limit) || 6));
  const sideSize = Math.max(2, Math.min(11, Number(players_per_side) || 8));
  const now = new Date().toISOString();
  const id = uid();

  await collections().matches.insertOne({
    _id: id,
    id,
    title: String(title).trim(),
    team_a_id,
    team_b_id,
    overs_limit: overs,
    players_per_side: sideSize,
    venue: String(venue).trim() || 'Legend Turf Ground',
    scheduled_at: scheduled_at || now,
    status: 'upcoming',
    toss_winner_id: null,
    toss_decision: null,
    current_innings: 1,
    winner_team_id: null,
    result_text: '',
    man_of_match_id: null,
    man_of_match_reason: '',
    is_tie: 0,
    created_at: now,
    updated_at: now,
  });

  await broadcastMatchUpdate(id);
  res.status(201).json(await getFullMatch(id));
}));

app.delete('/api/matches/:id', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  await col.balls.deleteMany({ match_id: req.params.id });
  await col.innings.deleteMany({ match_id: req.params.id });
  await col.matches.deleteOne({ _id: req.params.id });
  await broadcastAll();
  res.json({ ok: true });
}));

app.post('/api/matches/:id/start', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const { toss_winner_id, toss_decision, striker_id, non_striker_id, bowler_id } = req.body || {};
  if (!toss_winner_id || !['bat', 'bowl'].includes(toss_decision)) {
    return res.status(400).json({ error: 'Toss winner and decision (bat/bowl) are required.' });
  }
  if (!striker_id || !non_striker_id || !bowler_id || striker_id === non_striker_id) {
    return res.status(400).json({ error: 'Please select 2 different opening batters and 1 opening bowler.' });
  }

  const otherTeamId = toss_winner_id === match.team_a_id ? match.team_b_id : match.team_a_id;
  const battingTeamId = toss_decision === 'bat' ? toss_winner_id : otherTeamId;
  const bowlingTeamId = battingTeamId === match.team_a_id ? match.team_b_id : match.team_a_id;
  const now = new Date().toISOString();

  await col.innings.deleteMany({ match_id: match.id });
  await col.balls.deleteMany({ match_id: match.id });
  const innId = uid();
  await col.innings.insertOne({
    _id: innId,
    id: innId,
    match_id: match.id,
    innings_number: 1,
    batting_team_id: battingTeamId,
    bowling_team_id: bowlingTeamId,
    target: null,
    striker_id,
    non_striker_id,
    current_bowler_id: bowler_id,
    is_completed: 0,
  });

  await col.matches.updateOne(
    { _id: match.id },
    {
      $set: {
        toss_winner_id,
        toss_decision,
        status: 'live',
        current_innings: 1,
        winner_team_id: null,
        result_text: '',
        is_tie: 0,
        man_of_match_id: null,
        man_of_match_reason: '',
        updated_at: now,
      },
    }
  );

  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

app.post('/api/matches/:id/start-innings2', requireScorer, asyncHandler(async (req, res) => {
  const full = await getFullMatch(req.params.id);
  if (!full) return res.status(404).json({ error: 'Match not found' });
  const inn1 = full.innings.find((i) => i.innings_number === 1);
  if (!inn1) return res.status(400).json({ error: 'First innings has not started.' });

  const { striker_id, non_striker_id, bowler_id } = req.body || {};
  if (!striker_id || !non_striker_id || !bowler_id || striker_id === non_striker_id) {
    return res.status(400).json({ error: 'Please select 2 different batters and 1 opening bowler.' });
  }

  const target = inn1.runs + 1;
  const now = new Date().toISOString();
  const col = collections();

  await col.innings.updateOne(
    { match_id: full.id, innings_number: 1 },
    { $set: { is_completed: 1 } }
  );
  await col.innings.deleteMany({ match_id: full.id, innings_number: 2 });
  const inn2Id = uid();
  await col.innings.insertOne({
    _id: inn2Id,
    id: inn2Id,
    match_id: full.id,
    innings_number: 2,
    batting_team_id: inn1.bowling_team.id,
    bowling_team_id: inn1.batting_team.id,
    target,
    striker_id,
    non_striker_id,
    current_bowler_id: bowler_id,
    is_completed: 0,
  });

  await col.matches.updateOne(
    { _id: full.id },
    { $set: { status: 'live', current_innings: 2, updated_at: now } }
  );

  await broadcastMatchUpdate(full.id);
  res.json(await getFullMatch(full.id));
}));

// --- LIVE BALL-BY-BALL SCORING ---
app.post('/api/matches/:id/ball', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  if (match.status !== 'live') {
    return res.status(400).json({ error: `Cannot record ball when match status is "${match.status}".` });
  }

  const innRow = await col.innings.findOne({
    match_id: match.id,
    innings_number: match.current_innings,
  });
  if (!innRow || innRow.is_completed) {
    return res.status(400).json({ error: 'Current innings is already completed.' });
  }
  if (!innRow.striker_id || !innRow.non_striker_id || !innRow.current_bowler_id) {
    return res.status(400).json({ error: 'Please select striker, non-striker, and bowler first.' });
  }

  const {
    runs_off_bat = 0,
    extra_type = null,
    extra_runs = 0,
    is_wicket = false,
    wicket_type = null,
    out_player_id = null,
    fielder_id = null,
    new_batter_id = null,
  } = req.body || {};

  const existingBalls = await col.balls
    .find({ match_id: match.id, innings_number: match.current_innings })
    .sort({ seq: 1 })
    .toArray();

  const legalBefore = existingBalls.filter((b) => b.is_legal === 1).length;
  const maxLegalBalls = match.overs_limit * 6;
  if (legalBefore >= maxLegalBalls) {
    return res.status(400).json({ error: 'All overs completed for this innings.' });
  }

  const validExtra = ['wide', 'no_ball', 'bye', 'leg_bye'].includes(extra_type) ? extra_type : null;
  let batRuns = Math.max(0, Math.min(7, Number(runs_off_bat) || 0));
  let extRuns = Math.max(0, Math.min(7, Number(extra_runs) || 0));

  if (validExtra === 'wide') {
    batRuns = 0;
    extRuns = Math.max(1, extRuns || 1);
  } else if (validExtra === 'no_ball') {
    extRuns = Math.max(1, extRuns || 1);
  } else if (validExtra === 'bye' || validExtra === 'leg_bye') {
    batRuns = 0;
    extRuns = Math.max(1, extRuns || 1);
  } else {
    extRuns = 0;
  }

  const isLegal = validExtra === 'wide' || validExtra === 'no_ball' ? 0 : 1;
  const totalRuns = batRuns + extRuns;
  const overNo = Math.floor(legalBefore / 6);
  const ballInOver = (legalBefore % 6) + (isLegal ? 1 : 0) || 1;
  const seq = existingBalls.length + 1;

  const actualOutId = is_wicket ? out_player_id || innRow.striker_id : null;
  const playersMap = await getPlayersMap();
  const ballId = uid();
  const ballDraft = {
    _id: ballId,
    id: ballId,
    match_id: match.id,
    innings_number: match.current_innings,
    seq,
    over_no: overNo,
    ball_in_over: ballInOver,
    striker_id: innRow.striker_id,
    non_striker_id: innRow.non_striker_id,
    bowler_id: innRow.current_bowler_id,
    runs_off_bat: batRuns,
    extra_type: validExtra,
    extra_runs: extRuns,
    total_runs: totalRuns,
    is_legal: isLegal,
    is_wicket: is_wicket ? 1 : 0,
    wicket_type: is_wicket ? wicket_type || 'bowled' : null,
    out_player_id: actualOutId,
    fielder_id: is_wicket && fielder_id ? fielder_id : null,
  };
  const commentary = generateCommentary(ballDraft, playersMap);
  const now = new Date().toISOString();

  await col.balls.insertOne({ ...ballDraft, commentary, created_at: now });

  let nextStriker = innRow.striker_id;
  let nextNonStriker = innRow.non_striker_id;

  let runsForRotation = 0;
  if (validExtra === 'wide') runsForRotation = extRuns - 1;
  else if (validExtra === 'no_ball') runsForRotation = batRuns + (extRuns - 1);
  else if (validExtra === 'bye' || validExtra === 'leg_bye') runsForRotation = extRuns;
  else runsForRotation = batRuns;

  if (runsForRotation % 2 === 1) {
    [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
  }

  if (is_wicket && actualOutId && new_batter_id) {
    if (nextStriker === actualOutId) nextStriker = new_batter_id;
    else if (nextNonStriker === actualOutId) nextNonStriker = new_batter_id;
  }

  const legalAfter = legalBefore + isLegal;
  if (isLegal && legalAfter % 6 === 0 && legalAfter < maxLegalBalls) {
    [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
  }

  await col.innings.updateOne(
    { _id: innRow._id },
    { $set: { striker_id: nextStriker, non_striker_id: nextNonStriker } }
  );
  await col.matches.updateOne({ _id: match.id }, { $set: { updated_at: now } });

  await evaluateMatchProgression(match.id);

  const eventPayload = {
    match_id: match.id,
    label: buildBallLabel(ballDraft),
    commentary,
    is_wicket: Boolean(is_wicket),
    runs_off_bat: batRuns,
    extra_type: validExtra,
    total_runs: totalRuns,
    over_display: `${overNo}.${ballInOver}`,
    timestamp: now,
  };

  await broadcastMatchUpdate(match.id, eventPayload);
  res.status(201).json({ match: await getFullMatch(match.id), ball: eventPayload });
}));

// --- UNDO LAST BALL ---
app.post('/api/matches/:id/undo', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const lastBall = await col.balls
    .find({ match_id: match.id, innings_number: match.current_innings })
    .sort({ seq: -1 })
    .limit(1)
    .next();

  if (!lastBall) {
    return res.status(400).json({ error: 'No balls recorded in the current innings to undo.' });
  }

  await col.balls.deleteOne({ _id: lastBall._id });
  await col.innings.updateOne(
    { match_id: match.id, innings_number: match.current_innings },
    {
      $set: {
        striker_id: lastBall.striker_id,
        non_striker_id: lastBall.non_striker_id,
        current_bowler_id: lastBall.bowler_id,
        is_completed: 0,
      },
    }
  );
  await col.matches.updateOne(
    { _id: match.id },
    {
      $set: {
        status: 'live',
        winner_team_id: null,
        result_text: '',
        is_tie: 0,
        updated_at: new Date().toISOString(),
      },
    }
  );

  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

app.post('/api/matches/:id/swap-strike', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const inn = await col.innings.findOne({
    match_id: match.id,
    innings_number: match.current_innings,
  });
  if (!inn) return res.status(400).json({ error: 'Innings not started.' });

  await col.innings.updateOne(
    { _id: inn._id },
    { $set: { striker_id: inn.non_striker_id, non_striker_id: inn.striker_id } }
  );
  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

app.post('/api/matches/:id/set-batter', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const inn = await col.innings.findOne({
    match_id: match.id,
    innings_number: match.current_innings,
  });
  if (!inn) return res.status(400).json({ error: 'Innings not started.' });

  const { player_id, slot = 'auto' } = req.body || {};
  if (!player_id) return res.status(400).json({ error: 'Player ID is required.' });

  const full = await getFullMatch(match.id);
  const curInn = full.innings.find((i) => i.innings_number === match.current_innings);
  const strikerOut = curInn?.batting_card.find((b) => b.player_id === inn.striker_id)?.is_out;
  const nonStrikerOut = curInn?.batting_card.find((b) => b.player_id === inn.non_striker_id)?.is_out;

  let nextStriker = inn.striker_id;
  let nextNonStriker = inn.non_striker_id;
  if (slot === 'striker' || (slot === 'auto' && strikerOut)) nextStriker = player_id;
  else if (slot === 'non_striker' || (slot === 'auto' && nonStrikerOut)) nextNonStriker = player_id;
  else nextStriker = player_id;

  await col.innings.updateOne(
    { _id: inn._id },
    { $set: { striker_id: nextStriker, non_striker_id: nextNonStriker } }
  );
  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

app.post('/api/matches/:id/set-bowler', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const { bowler_id } = req.body || {};
  if (!bowler_id) return res.status(400).json({ error: 'Bowler ID is required.' });

  await col.innings.updateOne(
    { match_id: match.id, innings_number: match.current_innings },
    { $set: { current_bowler_id: bowler_id } }
  );
  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

app.post('/api/matches/:id/end-innings', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const now = new Date().toISOString();

  await col.innings.updateOne(
    { match_id: match.id, innings_number: match.current_innings },
    { $set: { is_completed: 1 } }
  );

  if (match.current_innings === 1) {
    await col.matches.updateOne(
      { _id: match.id },
      { $set: { status: 'innings_break', updated_at: now } }
    );
  } else {
    const full = await getFullMatch(match.id);
    const inn1 = full.innings.find((i) => i.innings_number === 1);
    const inn2 = full.innings.find((i) => i.innings_number === 2);
    if (inn1 && inn2) {
      if (inn2.runs > inn1.runs) {
        await finalizeMatchWithAutoMom(match.id, inn2.batting_team.id, `${inn2.batting_team.name} won`, 0, now);
      } else if (inn2.runs === inn1.runs) {
        await finalizeMatchWithAutoMom(match.id, null, 'Match Tied!', 1, now);
      } else {
        await finalizeMatchWithAutoMom(
          match.id,
          inn1.batting_team.id,
          `${inn1.batting_team.name} won by ${inn1.runs - inn2.runs} runs`,
          0,
          now
        );
      }
    }
  }
  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

app.post('/api/matches/:id/end-match', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const { winner_team_id = null, is_tie = false, result_text = 'Match Completed' } = req.body || {};

  await col.innings.updateMany({ match_id: match.id }, { $set: { is_completed: 1 } });
  await finalizeMatchWithAutoMom(
    match.id,
    is_tie ? null : winner_team_id,
    result_text,
    is_tie ? 1 : 0,
    new Date().toISOString()
  );
  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

app.post('/api/matches/:id/man-of-match', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  const match = await col.matches.findOne({ _id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const { player_id, reason = '' } = req.body || {};
  if (!player_id) return res.status(400).json({ error: 'Player ID is required.' });

  const player = await col.players.findOne({ _id: player_id });
  if (!player) return res.status(404).json({ error: 'Player not found.' });

  const full = await getFullMatch(match.id);
  const autoReason =
    reason || full.mom_suggestions?.find((s) => s.player_id === player_id)?.summary || 'Match-winning performance';

  await col.matches.updateOne(
    { _id: match.id },
    {
      $set: {
        man_of_match_id: player_id,
        man_of_match_reason: autoReason,
        updated_at: new Date().toISOString(),
      },
    }
  );
  await broadcastMatchUpdate(match.id);
  res.json(await getFullMatch(match.id));
}));

// --- ANALYTICS & RECORDS ---
app.get('/api/analytics', asyncHandler(async (req, res) => {
  res.json(await computeTournamentAnalytics());
}));

// --- ADMIN HELPERS ---
app.post('/api/admin/clear-all', requireScorer, asyncHandler(async (req, res) => {
  const col = collections();
  await Promise.all([
    col.balls.deleteMany({}),
    col.innings.deleteMany({}),
    col.matches.deleteMany({}),
    col.players.deleteMany({}),
    col.teams.deleteMany({}),
  ]);
  await broadcastAll();
  res.json({ ok: true });
}));

app.post('/api/admin/seed-sample', requireScorer, asyncHandler(async (req, res) => {
  const seeded = await seedSampleDataIfEmpty();
  await broadcastAll();
  res.json({ ok: true, seeded });
}));

// --- SERVE BUILT WEB APP (if present) ---
const distPath = path.resolve(__dirname, '..', '..', 'app', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      ok: true,
      app: 'Legend Turf Tournament API',
      message: 'Backend is running! To serve the web scoreboard here, build the frontend (npm --prefix app run build) and redeploy.',
      health: '/api/health',
      matches: '/api/matches',
      teams: '/api/teams',
      analytics: '/api/analytics',
    });
  });
}

// Express error handler
app.use((err, req, res, _next) => {
  console.error('API Error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  const info = getActiveDbInfo();
  console.log(`Connecting to MongoDB: ${info.uri} (db: ${info.dbName})...`);
  if (!process.env.MONGODB_URI) {
    console.warn('⚠️  MONGODB_URI environment variable is not set! Falling back to localhost:27017 (will fail on Render/cloud).');
  }
  await connectDb();
  if (SEED_SAMPLE) {
    const seeded = await seedSampleDataIfEmpty();
    if (seeded) console.log(`Seeded Legend Turf Tournament sample data into MongoDB (${info.dbName}).`);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🏆 Legend Turf Tournament API running on http://localhost:${PORT}`);
    console.log(`🔑 Scorer PIN: ${SCORER_PIN}`);
    console.log(`🍃 MongoDB: ${info.uri} (db: ${info.dbName})\n`);
  });
}

start().catch((err) => {
  console.error('❌ Failed to start server (check MongoDB connection):', err.message);
  process.exit(1);
});
