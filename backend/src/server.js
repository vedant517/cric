import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server } from 'socket.io';
import { db, initSchema, getDbPath } from './db.js';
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
const SEED_SAMPLE = String(process.env.SEED_SAMPLE_DATA ?? 'true').toLowerCase() !== 'false';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const uid = () => crypto.randomUUID();

initSchema();
if (SEED_SAMPLE) {
  const seeded = seedSampleDataIfEmpty();
  if (seeded) console.log('Seeded Legend Turf Tournament sample data.');
}

const app = express();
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

// Track live viewers count for fun tournament feel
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

function broadcastMatchUpdate(matchId, eventPayload = null) {
  const match = getFullMatch(matchId);
  if (match) {
    io.emit('match:update', match);
    io.to(`match:${matchId}`).emit('match:detail', match);
  }
  if (eventPayload) {
    io.emit('ball:new', eventPayload);
  }
  io.emit('matches:list', getAllMatchesSummary());
  io.emit('analytics:update', computeTournamentAnalytics());
}

function broadcastAll() {
  io.emit('matches:list', getAllMatchesSummary());
  io.emit('analytics:update', computeTournamentAnalytics());
  io.emit('teams:update', getTeamsWithPlayers());
}

function getTeamsWithPlayers() {
  const teams = db.prepare('SELECT * FROM teams ORDER BY name ASC').all();
  const players = db.prepare('SELECT * FROM players ORDER BY jersey_no IS NULL, jersey_no, name').all();
  return teams.map((t) => ({
    ...t,
    players: players.filter((p) => p.team_id === t.id),
  }));
}

function requireScorer(req, res, next) {
  const pin = req.headers['x-scorer-pin'] || req.body?.pin;
  if (!SCORER_PIN || String(pin || '') === SCORER_PIN) {
    return next();
  }
  return res.status(401).json({ error: 'Invalid scorer PIN. Unlock Scorer Mode to perform this action.' });
}

// --- HEALTH & AUTH ---
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    app: 'Legend Turf Tournament API',
    time: new Date().toISOString(),
    viewers: connectedViewers,
    db: path.basename(getDbPath()),
  });
});

app.post('/api/auth/verify-pin', (req, res) => {
  const pin = String(req.body?.pin ?? '');
  if (pin === SCORER_PIN) {
    return res.json({ ok: true, role: 'scorer' });
  }
  return res.status(401).json({ ok: false, error: 'Incorrect Scorer PIN' });
});

// --- TEAMS ---
app.get('/api/teams', (req, res) => {
  res.json(getTeamsWithPlayers());
});

app.post('/api/teams', (req, res) => {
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

    db.prepare(
      `INSERT INTO teams (id, name, short_name, captain_name, contact, color, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, name, shortName, captainName, contact, color, now);

    // Optional initial squad players registered along with team
    const playersInput = Array.isArray(req.body?.players) ? req.body.players : [];
    const insertPlayer = db.prepare(
      `INSERT INTO players (id, team_id, name, role, jersey_no, batting_style, bowling_style, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of playersInput) {
      const pName = typeof p === 'string' ? p.trim() : String(p?.name || '').trim();
      if (!pName) continue;
      insertPlayer.run(
        uid(),
        id,
        pName,
        p?.role || 'All-Rounder',
        p?.jersey_no !== undefined && p?.jersey_no !== '' ? Number(p.jersey_no) : null,
        p?.batting_style || 'RHB',
        p?.bowling_style || 'RM',
        now
      );
    }

    const created = getTeamsWithPlayers().find((t) => t.id === id);
    broadcastAll();
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'A team with that name already exists.' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/teams/:id', requireScorer, (req, res) => {
  const existing = db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Team not found' });

  db.prepare(
    `UPDATE teams SET name = ?, short_name = ?, captain_name = ?, contact = ?, color = ? WHERE id = ?`
  ).run(
    String(req.body?.name ?? existing.name).trim(),
    String(req.body?.short_name ?? existing.short_name).trim().toUpperCase().slice(0, 4),
    String(req.body?.captain_name ?? existing.captain_name).trim(),
    String(req.body?.contact ?? existing.contact).trim(),
    String(req.body?.color ?? existing.color).trim(),
    req.params.id
  );
  broadcastAll();
  res.json(getTeamsWithPlayers().find((t) => t.id === req.params.id));
});

app.delete('/api/teams/:id', requireScorer, (req, res) => {
  db.prepare('DELETE FROM teams WHERE id = ?').run(req.params.id);
  broadcastAll();
  res.json({ ok: true });
});

// --- PLAYERS ---
app.post('/api/teams/:id/players', (req, res) => {
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id);
  if (!team) return res.status(404).json({ error: 'Team not found' });

  const now = new Date().toISOString();
  const list = Array.isArray(req.body?.players) ? req.body.players : [req.body];
  const created = [];
  const stmt = db.prepare(
    `INSERT INTO players (id, team_id, name, role, jersey_no, batting_style, bowling_style, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const item of list) {
    const name = typeof item === 'string' ? item.trim() : String(item?.name || '').trim();
    if (!name) continue;
    const pid = uid();
    const jersey =
      item?.jersey_no !== undefined && item?.jersey_no !== '' && item?.jersey_no !== null
        ? Number(item.jersey_no)
        : null;
    stmt.run(
      pid,
      team.id,
      name,
      item?.role || 'All-Rounder',
      Number.isFinite(jersey) ? jersey : null,
      item?.batting_style || 'RHB',
      item?.bowling_style || 'RM',
      now
    );
    created.push(db.prepare('SELECT * FROM players WHERE id = ?').get(pid));
  }

  if (created.length === 0) {
    return res.status(400).json({ error: 'Player name is required' });
  }
  broadcastAll();
  res.status(201).json(Array.isArray(req.body?.players) ? created : created[0]);
});

app.put('/api/players/:id', requireScorer, (req, res) => {
  const existing = db.prepare('SELECT * FROM players WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Player not found' });

  const jersey =
    req.body?.jersey_no !== undefined && req.body?.jersey_no !== '' && req.body?.jersey_no !== null
      ? Number(req.body.jersey_no)
      : existing.jersey_no;

  db.prepare(
    `UPDATE players SET name = ?, role = ?, jersey_no = ?, batting_style = ?, bowling_style = ? WHERE id = ?`
  ).run(
    String(req.body?.name ?? existing.name).trim(),
    String(req.body?.role ?? existing.role),
    Number.isFinite(jersey) ? jersey : null,
    String(req.body?.batting_style ?? existing.batting_style),
    String(req.body?.bowling_style ?? existing.bowling_style),
    req.params.id
  );
  broadcastAll();
  res.json(db.prepare('SELECT * FROM players WHERE id = ?').get(req.params.id));
});

app.delete('/api/players/:id', requireScorer, (req, res) => {
  try {
    db.prepare('DELETE FROM players WHERE id = ?').run(req.params.id);
    broadcastAll();
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: 'Cannot delete player who has already appeared in recorded balls.' });
  }
});

app.get('/api/players/:id/stats', (req, res) => {
  const analytics = computeTournamentAnalytics();
  const profile = analytics.all_players.find((p) => p.player_id === req.params.id);
  if (!profile) return res.status(404).json({ error: 'Player not found' });

  // Match-by-match log
  const allMatches = getAllMatchesSummary();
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
});

// --- MATCHES ---
app.get('/api/matches', (req, res) => {
  res.json(getAllMatchesSummary());
});

app.get('/api/matches/:id', (req, res) => {
  const match = getFullMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  res.json(match);
});

app.post('/api/matches', requireScorer, (req, res) => {
  const { team_a_id, team_b_id, overs_limit = 6, players_per_side = 8, title = '', venue = 'Legend Turf Ground', scheduled_at = null } = req.body || {};
  if (!team_a_id || !team_b_id || team_a_id === team_b_id) {
    return res.status(400).json({ error: 'Please select two different teams.' });
  }
  const overs = Math.max(1, Math.min(50, Number(overs_limit) || 6));
  const sideSize = Math.max(2, Math.min(11, Number(players_per_side) || 8));
  const now = new Date().toISOString();
  const id = uid();

  db.prepare(
    `INSERT INTO matches (
      id, title, team_a_id, team_b_id, overs_limit, players_per_side,
      venue, scheduled_at, status, current_innings, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'upcoming', 1, ?, ?)`
  ).run(id, String(title).trim(), team_a_id, team_b_id, overs, sideSize, String(venue).trim() || 'Legend Turf Ground', scheduled_at || now, now, now);

  broadcastMatchUpdate(id);
  res.status(201).json(getFullMatch(id));
});

app.delete('/api/matches/:id', requireScorer, (req, res) => {
  db.prepare('DELETE FROM matches WHERE id = ?').run(req.params.id);
  broadcastAll();
  res.json({ ok: true });
});

app.post('/api/matches/:id/start', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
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

  db.prepare('DELETE FROM innings WHERE match_id = ?').run(match.id);
  db.prepare('DELETE FROM balls WHERE match_id = ?').run(match.id);
  db.prepare(
    `INSERT INTO innings (id, match_id, innings_number, batting_team_id, bowling_team_id, target, striker_id, non_striker_id, current_bowler_id, is_completed)
     VALUES (?, ?, 1, ?, ?, NULL, ?, ?, ?, 0)`
  ).run(uid(), match.id, battingTeamId, bowlingTeamId, striker_id, non_striker_id, bowler_id);

  db.prepare(
    `UPDATE matches
     SET toss_winner_id = ?, toss_decision = ?, status = 'live', current_innings = 1,
         winner_team_id = NULL, result_text = '', is_tie = 0, man_of_match_id = NULL, man_of_match_reason = '', updated_at = ?
     WHERE id = ?`
  ).run(toss_winner_id, toss_decision, now, match.id);

  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

app.post('/api/matches/:id/start-innings2', requireScorer, (req, res) => {
  const full = getFullMatch(req.params.id);
  if (!full) return res.status(404).json({ error: 'Match not found' });
  const inn1 = full.innings.find((i) => i.innings_number === 1);
  if (!inn1) return res.status(400).json({ error: 'First innings has not started.' });

  const { striker_id, non_striker_id, bowler_id } = req.body || {};
  if (!striker_id || !non_striker_id || !bowler_id || striker_id === non_striker_id) {
    return res.status(400).json({ error: 'Please select 2 different batters and 1 opening bowler.' });
  }

  const target = inn1.runs + 1;
  const now = new Date().toISOString();

  db.prepare('UPDATE innings SET is_completed = 1 WHERE match_id = ? AND innings_number = 1').run(full.id);
  db.prepare('DELETE FROM innings WHERE match_id = ? AND innings_number = 2').run(full.id);
  db.prepare(
    `INSERT INTO innings (id, match_id, innings_number, batting_team_id, bowling_team_id, target, striker_id, non_striker_id, current_bowler_id, is_completed)
     VALUES (?, ?, 2, ?, ?, ?, ?, ?, ?, 0)`
  ).run(uid(), full.id, inn1.bowling_team.id, inn1.batting_team.id, target, striker_id, non_striker_id, bowler_id);

  db.prepare(`UPDATE matches SET status = 'live', current_innings = 2, updated_at = ? WHERE id = ?`).run(now, full.id);

  broadcastMatchUpdate(full.id);
  res.json(getFullMatch(full.id));
});

// --- LIVE BALL-BY-BALL SCORING ---
app.post('/api/matches/:id/ball', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  if (match.status !== 'live') {
    return res.status(400).json({ error: `Cannot record ball when match status is "${match.status}".` });
  }

  const innRow = db
    .prepare('SELECT * FROM innings WHERE match_id = ? AND innings_number = ?')
    .get(match.id, match.current_innings);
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

  const existingBalls = db
    .prepare('SELECT * FROM balls WHERE match_id = ? AND innings_number = ? ORDER BY seq ASC')
    .all(match.id, match.current_innings);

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
  const playersMap = getPlayersMap();
  const ballDraft = {
    id: uid(),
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

  db.prepare(
    `INSERT INTO balls (
      id, match_id, innings_number, seq, over_no, ball_in_over,
      striker_id, non_striker_id, bowler_id,
      runs_off_bat, extra_type, extra_runs, total_runs, is_legal,
      is_wicket, wicket_type, out_player_id, fielder_id, commentary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    ballDraft.id,
    ballDraft.match_id,
    ballDraft.innings_number,
    ballDraft.seq,
    ballDraft.over_no,
    ballDraft.ball_in_over,
    ballDraft.striker_id,
    ballDraft.non_striker_id,
    ballDraft.bowler_id,
    ballDraft.runs_off_bat,
    ballDraft.extra_type,
    ballDraft.extra_runs,
    ballDraft.total_runs,
    ballDraft.is_legal,
    ballDraft.is_wicket,
    ballDraft.wicket_type,
    ballDraft.out_player_id,
    ballDraft.fielder_id,
    commentary,
    now
  );

  // Rotate strike logic:
  // Normal/no-ball: rotate on odd batRuns; wide: rotate on even total wide runs (i.e., odd extra runs run); bye/leg-bye: rotate on odd extra runs.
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

  // Handle wicket replacement
  if (is_wicket && actualOutId) {
    if (new_batter_id) {
      if (nextStriker === actualOutId) nextStriker = new_batter_id;
      else if (nextNonStriker === actualOutId) nextNonStriker = new_batter_id;
    } else {
      // Keep out player flagged so UI prompts for new batter immediately
      if (nextStriker === actualOutId) nextStriker = actualOutId;
    }
  }

  // Over completion swaps ends
  const legalAfter = legalBefore + isLegal;
  if (isLegal && legalAfter % 6 === 0 && legalAfter < maxLegalBalls) {
    [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
  }

  db.prepare(
    `UPDATE innings SET striker_id = ?, non_striker_id = ? WHERE match_id = ? AND innings_number = ?`
  ).run(nextStriker, nextNonStriker, match.id, match.current_innings);

  db.prepare('UPDATE matches SET updated_at = ? WHERE id = ?').run(now, match.id);

  // Auto-evaluate innings break or match finish
  evaluateMatchProgression(match.id);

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

  broadcastMatchUpdate(match.id, eventPayload);
  res.status(201).json({ match: getFullMatch(match.id), ball: eventPayload });
});

// --- UNDO LAST BALL ---
app.post('/api/matches/:id/undo', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const lastBall = db
    .prepare(
      'SELECT * FROM balls WHERE match_id = ? AND innings_number = ? ORDER BY seq DESC LIMIT 1'
    )
    .get(match.id, match.current_innings);

  if (!lastBall) {
    return res.status(400).json({ error: 'No balls recorded in the current innings to undo.' });
  }

  db.prepare('DELETE FROM balls WHERE id = ?').run(lastBall.id);
  db.prepare(
    `UPDATE innings
     SET striker_id = ?, non_striker_id = ?, current_bowler_id = ?, is_completed = 0
     WHERE match_id = ? AND innings_number = ?`
  ).run(lastBall.striker_id, lastBall.non_striker_id, lastBall.bowler_id, match.id, match.current_innings);

  db.prepare(
    `UPDATE matches
     SET status = 'live', winner_team_id = NULL, result_text = '', is_tie = 0, updated_at = ?
     WHERE id = ?`
  ).run(new Date().toISOString(), match.id);

  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

app.post('/api/matches/:id/swap-strike', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const inn = db
    .prepare('SELECT * FROM innings WHERE match_id = ? AND innings_number = ?')
    .get(match.id, match.current_innings);
  if (!inn) return res.status(400).json({ error: 'Innings not started.' });

  db.prepare('UPDATE innings SET striker_id = ?, non_striker_id = ? WHERE id = ?').run(
    inn.non_striker_id,
    inn.striker_id,
    inn.id
  );
  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

app.post('/api/matches/:id/set-batter', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const inn = db
    .prepare('SELECT * FROM innings WHERE match_id = ? AND innings_number = ?')
    .get(match.id, match.current_innings);
  if (!inn) return res.status(400).json({ error: 'Innings not started.' });

  const { player_id, slot = 'auto' } = req.body || {};
  if (!player_id) return res.status(400).json({ error: 'Player ID is required.' });

  const full = getFullMatch(match.id);
  const curInn = full.innings.find((i) => i.innings_number === match.current_innings);
  const strikerOut = curInn?.batting_card.find((b) => b.player_id === inn.striker_id)?.is_out;
  const nonStrikerOut = curInn?.batting_card.find((b) => b.player_id === inn.non_striker_id)?.is_out;

  let nextStriker = inn.striker_id;
  let nextNonStriker = inn.non_striker_id;
  if (slot === 'striker' || (slot === 'auto' && strikerOut)) nextStriker = player_id;
  else if (slot === 'non_striker' || (slot === 'auto' && nonStrikerOut)) nextNonStriker = player_id;
  else nextStriker = player_id;

  db.prepare('UPDATE innings SET striker_id = ?, non_striker_id = ? WHERE id = ?').run(
    nextStriker,
    nextNonStriker,
    inn.id
  );
  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

app.post('/api/matches/:id/set-bowler', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const { bowler_id } = req.body || {};
  if (!bowler_id) return res.status(400).json({ error: 'Bowler ID is required.' });

  db.prepare(
    'UPDATE innings SET current_bowler_id = ? WHERE match_id = ? AND innings_number = ?'
  ).run(bowler_id, match.id, match.current_innings);

  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

app.post('/api/matches/:id/end-innings', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const now = new Date().toISOString();

  db.prepare('UPDATE innings SET is_completed = 1 WHERE match_id = ? AND innings_number = ?').run(
    match.id,
    match.current_innings
  );

  if (match.current_innings === 1) {
    db.prepare(`UPDATE matches SET status = 'innings_break', updated_at = ? WHERE id = ?`).run(now, match.id);
  } else {
    const full = getFullMatch(match.id);
    const inn1 = full.innings.find((i) => i.innings_number === 1);
    const inn2 = full.innings.find((i) => i.innings_number === 2);
    if (inn1 && inn2) {
      if (inn2.runs > inn1.runs) {
        finalizeMatchWithAutoMom(match.id, inn2.batting_team.id, `${inn2.batting_team.name} won`, 0, now);
      } else if (inn2.runs === inn1.runs) {
        finalizeMatchWithAutoMom(match.id, null, 'Match Tied!', 1, now);
      } else {
        finalizeMatchWithAutoMom(
          match.id,
          inn1.batting_team.id,
          `${inn1.batting_team.name} won by ${inn1.runs - inn2.runs} runs`,
          0,
          now
        );
      }
    }
  }
  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

app.post('/api/matches/:id/end-match', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const { winner_team_id = null, is_tie = false, result_text = 'Match Completed' } = req.body || {};
  db.prepare('UPDATE innings SET is_completed = 1 WHERE match_id = ?').run(match.id);
  finalizeMatchWithAutoMom(match.id, is_tie ? null : winner_team_id, result_text, is_tie ? 1 : 0, new Date().toISOString());
  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

app.post('/api/matches/:id/man-of-match', requireScorer, (req, res) => {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  const { player_id, reason = '' } = req.body || {};
  if (!player_id) return res.status(400).json({ error: 'Player ID is required.' });

  const player = db.prepare('SELECT * FROM players WHERE id = ?').get(player_id);
  if (!player) return res.status(404).json({ error: 'Player not found.' });

  const full = getFullMatch(match.id);
  const autoReason =
    reason || full.mom_suggestions?.find((s) => s.player_id === player_id)?.summary || 'Match-winning performance';

  db.prepare('UPDATE matches SET man_of_match_id = ?, man_of_match_reason = ?, updated_at = ? WHERE id = ?').run(
    player_id,
    autoReason,
    new Date().toISOString(),
    match.id
  );
  broadcastMatchUpdate(match.id);
  res.json(getFullMatch(match.id));
});

// --- ANALYTICS & RECORDS ---
app.get('/api/analytics', (req, res) => {
  res.json(computeTournamentAnalytics());
});

// --- ADMIN HELPERS ---
app.post('/api/admin/clear-all', requireScorer, (req, res) => {
  db.exec('DELETE FROM balls; DELETE FROM innings; DELETE FROM matches; DELETE FROM players; DELETE FROM teams;');
  broadcastAll();
  res.json({ ok: true });
});

app.post('/api/admin/seed-sample', requireScorer, (req, res) => {
  const seeded = seedSampleDataIfEmpty();
  broadcastAll();
  res.json({ ok: true, seeded });
});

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

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🏆 Legend Turf Tournament API running on http://localhost:${PORT}`);
  console.log(`🔑 Scorer PIN: ${SCORER_PIN}`);
  console.log(`💾 SQLite DB: ${getDbPath()}\n`);
});
