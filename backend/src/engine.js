import { collections, cleanDoc } from './db.js';

export function formatOvers(legalBalls) {
  const ov = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${ov}.${rem}`;
}

export function round2(n) {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export async function getPlayersMap() {
  const { players } = collections();
  const rows = await players.find({}).toArray();
  const map = new Map();
  for (const r of rows) {
    const doc = cleanDoc(r);
    map.set(doc.id, doc);
  }
  return map;
}

export async function getTeamsMap() {
  const { teams } = collections();
  const rows = await teams.find({}).toArray();
  const map = new Map();
  for (const r of rows) {
    const doc = cleanDoc(r);
    map.set(doc.id, doc);
  }
  return map;
}

function dismissalText(ball, playersMap) {
  const bowler = playersMap.get(ball.bowler_id)?.name || 'Bowler';
  const fielder = ball.fielder_id ? playersMap.get(ball.fielder_id)?.name : null;
  switch (ball.wicket_type) {
    case 'bowled':
      return `b ${bowler}`;
    case 'caught':
      if (!fielder) return `c & b ${bowler}`;
      return fielder === bowler ? `c & b ${bowler}` : `c ${fielder} b ${bowler}`;
    case 'lbw':
      return `lbw b ${bowler}`;
    case 'stumped':
      return fielder ? `st ${fielder} b ${bowler}` : `st b ${bowler}`;
    case 'run_out':
      return fielder ? `run out (${fielder})` : 'run out';
    case 'hit_wicket':
      return `hit wicket b ${bowler}`;
    case 'retired_out':
      return 'retired out';
    default:
      return `out b ${bowler}`;
  }
}

export function buildBallLabel(ball) {
  if (ball.is_wicket) {
    if (ball.extra_type === 'wide') return 'W+Wd';
    if (ball.extra_type === 'no_ball') return 'W+Nb';
    return ball.runs_off_bat > 0 ? `W+${ball.runs_off_bat}` : 'W';
  }
  if (ball.extra_type === 'wide') {
    return ball.extra_runs > 1 ? `${ball.extra_runs}Wd` : 'Wd';
  }
  if (ball.extra_type === 'no_ball') {
    return ball.runs_off_bat > 0
      ? `Nb+${ball.runs_off_bat}`
      : ball.extra_runs > 1
      ? `Nb+${ball.extra_runs - 1}`
      : 'Nb';
  }
  if (ball.extra_type === 'bye') return `${ball.extra_runs}B`;
  if (ball.extra_type === 'leg_bye') return `${ball.extra_runs}Lb`;
  return String(ball.runs_off_bat);
}

export function generateCommentary(ball, playersMap) {
  const striker = playersMap.get(ball.striker_id)?.name || 'Batter';
  const bowler = playersMap.get(ball.bowler_id)?.name || 'Bowler';
  const outPlayer = ball.out_player_id ? playersMap.get(ball.out_player_id)?.name : striker;

  if (ball.is_wicket) {
    const typeLabel = dismissalText(ball, playersMap);
    return `OUT! ${outPlayer} ${typeLabel}! Big breakthrough for ${bowler}.`;
  }
  if (ball.extra_type === 'wide') {
    return `Wide ball from ${bowler}. +${ball.extra_runs} extra run${ball.extra_runs > 1 ? 's' : ''}.`;
  }
  if (ball.extra_type === 'no_ball') {
    const extraDetail = ball.runs_off_bat > 0 ? ` ${striker} scores ${ball.runs_off_bat} off it!` : '';
    return `No ball from ${bowler}!${extraDetail}`;
  }
  if (ball.extra_type === 'bye') {
    return `${ball.extra_runs} bye${ball.extra_runs > 1 ? 's' : ''} taken off ${bowler}.`;
  }
  if (ball.extra_type === 'leg_bye') {
    return `${ball.extra_runs} leg bye${ball.extra_runs > 1 ? 's' : ''} off the pads.`;
  }
  if (ball.runs_off_bat === 6) return `MASSIVE SIX! ${striker} launches ${bowler} into the turf net!`;
  if (ball.runs_off_bat === 4) return `FOUR! Cracking shot by ${striker} off ${bowler}.`;
  if (ball.runs_off_bat === 0) return `Dot ball. Good delivery from ${bowler} to ${striker}.`;
  return `${striker} takes ${ball.runs_off_bat} run${ball.runs_off_bat > 1 ? 's' : ''} off ${bowler}.`;
}

export function getMaxWicketsForMatch(match, battingPlayersCount) {
  const effectiveSide = Math.min(
    match.players_per_side || 11,
    battingPlayersCount || match.players_per_side || 11
  );
  return Math.max(1, effectiveSide - 1);
}

function sortPlayers(list) {
  return [...list].sort((a, b) => {
    const aj = a.jersey_no ?? 9999;
    const bj = b.jersey_no ?? 9999;
    if (aj !== bj) return aj - bj;
    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}

export function computeInningsScorecard(match, inningsRow, balls, playersMap, teamsMap, allPlayersList) {
  if (!inningsRow) return null;

  const battingTeam = teamsMap.get(inningsRow.batting_team_id) || null;
  const bowlingTeam = teamsMap.get(inningsRow.bowling_team_id) || null;
  const battingSquad = sortPlayers(allPlayersList.filter((p) => p.team_id === inningsRow.batting_team_id));

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = { wides: 0, no_balls: 0, byes: 0, leg_byes: 0, total: 0 };

  const battingStats = new Map();
  const battingOrder = [];
  const ensureBatter = (playerId) => {
    if (!playerId) return null;
    if (!battingStats.has(playerId)) {
      const p = playersMap.get(playerId);
      battingStats.set(playerId, {
        player_id: playerId,
        name: p?.name || 'Unknown',
        role: p?.role || '',
        jersey_no: p?.jersey_no ?? null,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strike_rate: 0,
        is_out: false,
        dismissal: 'not out',
      });
      battingOrder.push(playerId);
    }
    return battingStats.get(playerId);
  };

  const bowlingStats = new Map();
  const bowlingOrder = [];
  const ensureBowler = (playerId) => {
    if (!playerId) return null;
    if (!bowlingStats.has(playerId)) {
      const p = playersMap.get(playerId);
      bowlingStats.set(playerId, {
        player_id: playerId,
        name: p?.name || 'Unknown',
        role: p?.role || '',
        jersey_no: p?.jersey_no ?? null,
        legal_balls: 0,
        overs: '0.0',
        maidens: 0,
        runs_conceded: 0,
        wickets: 0,
        wides: 0,
        no_balls: 0,
        dots: 0,
        economy: 0,
      });
      bowlingOrder.push(playerId);
    }
    return bowlingStats.get(playerId);
  };

  const fallOfWickets = [];
  const oversMap = new Map();
  let partnershipRuns = 0;
  let partnershipBalls = 0;

  if (inningsRow.striker_id) ensureBatter(inningsRow.striker_id);
  if (inningsRow.non_striker_id) ensureBatter(inningsRow.non_striker_id);
  if (inningsRow.current_bowler_id) ensureBowler(inningsRow.current_bowler_id);

  const overBowlerTracking = new Map();

  for (const ball of balls) {
    const bat = ensureBatter(ball.striker_id);
    ensureBatter(ball.non_striker_id);
    const bowl = ensureBowler(ball.bowler_id);

    runs += ball.total_runs;
    partnershipRuns += ball.total_runs;
    if (ball.is_legal) {
      legalBalls += 1;
      partnershipBalls += 1;
    }

    if (ball.extra_type === 'wide') {
      extras.wides += ball.extra_runs;
      extras.total += ball.extra_runs;
      if (bowl) {
        bowl.wides += 1;
        bowl.runs_conceded += ball.extra_runs;
      }
    } else if (ball.extra_type === 'no_ball') {
      extras.no_balls += ball.extra_runs;
      extras.total += ball.extra_runs;
      if (bowl) {
        bowl.no_balls += 1;
        bowl.runs_conceded += ball.extra_runs + ball.runs_off_bat;
      }
    } else if (ball.extra_type === 'bye') {
      extras.byes += ball.extra_runs;
      extras.total += ball.extra_runs;
    } else if (ball.extra_type === 'leg_bye') {
      extras.leg_byes += ball.extra_runs;
      extras.total += ball.extra_runs;
    } else if (bowl) {
      bowl.runs_conceded += ball.runs_off_bat;
    }

    if (bat) {
      if (ball.extra_type !== 'wide') bat.balls += 1;
      bat.runs += ball.runs_off_bat;
      if (ball.runs_off_bat === 4) bat.fours += 1;
      if (ball.runs_off_bat === 6) bat.sixes += 1;
    }

    if (bowl && ball.is_legal) {
      bowl.legal_balls += 1;
      if (ball.total_runs === 0) bowl.dots += 1;
    }

    if (!overBowlerTracking.has(ball.over_no)) {
      overBowlerTracking.set(ball.over_no, { bowler_id: ball.bowler_id, legal: 0, bowlerRuns: 0 });
    }
    const ot = overBowlerTracking.get(ball.over_no);
    if (ball.is_legal) ot.legal += 1;
    if (ball.extra_type !== 'bye' && ball.extra_type !== 'leg_bye') {
      ot.bowlerRuns += ball.total_runs;
    }

    if (!oversMap.has(ball.over_no)) {
      oversMap.set(ball.over_no, {
        over_number: ball.over_no + 1,
        bowler_id: ball.bowler_id,
        bowler_name: playersMap.get(ball.bowler_id)?.name || 'Unknown',
        runs: 0,
        wickets: 0,
        balls: [],
      });
    }
    const ovObj = oversMap.get(ball.over_no);
    ovObj.runs += ball.total_runs;
    if (ball.is_wicket) ovObj.wickets += 1;
    ovObj.balls.push({
      id: ball.id,
      seq: ball.seq,
      over_display: `${ball.over_no}.${ball.ball_in_over}`,
      label: buildBallLabel(ball),
      runs: ball.total_runs,
      runs_off_bat: ball.runs_off_bat,
      extra_type: ball.extra_type,
      is_legal: Boolean(ball.is_legal),
      is_wicket: Boolean(ball.is_wicket),
      wicket_type: ball.wicket_type,
      commentary: ball.commentary || generateCommentary(ball, playersMap),
      striker_name: playersMap.get(ball.striker_id)?.name || '',
      bowler_name: playersMap.get(ball.bowler_id)?.name || '',
    });

    if (ball.is_wicket) {
      wickets += 1;
      const outId = ball.out_player_id || ball.striker_id;
      const outBatter = ensureBatter(outId);
      if (outBatter) {
        outBatter.is_out = true;
        outBatter.dismissal = dismissalText(ball, playersMap);
      }
      if (bowl && ball.wicket_type !== 'run_out' && ball.wicket_type !== 'retired_out') {
        bowl.wickets += 1;
      }
      fallOfWickets.push({
        wicket_no: wickets,
        score: `${runs}-${wickets}`,
        over: formatOvers(legalBalls),
        player_id: outId,
        player_name: playersMap.get(outId)?.name || 'Unknown',
        dismissal: dismissalText(ball, playersMap),
      });
      partnershipRuns = 0;
      partnershipBalls = 0;
    }
  }

  for (const ot of overBowlerTracking.values()) {
    if (ot.legal === 6 && ot.bowlerRuns === 0) {
      const bowl = bowlingStats.get(ot.bowler_id);
      if (bowl) bowl.maidens += 1;
    }
  }

  const battingCard = battingOrder.map((id) => {
    const b = battingStats.get(id);
    b.strike_rate = b.balls > 0 ? round2((b.runs / b.balls) * 100) : 0;
    b.is_striker = id === inningsRow.striker_id && !b.is_out && !inningsRow.is_completed;
    b.is_non_striker = id === inningsRow.non_striker_id && !b.is_out && !inningsRow.is_completed;
    return b;
  });

  const yetToBat = battingSquad
    .filter((p) => !battingStats.has(p.id))
    .map((p) => ({
      player_id: p.id,
      name: p.name,
      role: p.role,
      jersey_no: p.jersey_no ?? null,
    }));

  const bowlingCard = bowlingOrder.map((id) => {
    const bw = bowlingStats.get(id);
    bw.overs = formatOvers(bw.legal_balls);
    bw.economy = bw.legal_balls > 0 ? round2(bw.runs_conceded / (bw.legal_balls / 6)) : 0;
    bw.is_current = id === inningsRow.current_bowler_id && !inningsRow.is_completed;
    return bw;
  });

  const oversArray = Array.from(oversMap.values()).sort((a, b) => a.over_number - b.over_number);
  const currentOverNumber = Math.floor(legalBalls / 6) + 1;
  const activeOverObj =
    oversMap.get(Math.floor(legalBalls / 6)) ||
    (legalBalls > 0 && legalBalls % 6 === 0 ? oversMap.get(Math.floor(legalBalls / 6) - 1) : null);

  const runRate = legalBalls > 0 ? round2(runs / (legalBalls / 6)) : 0;
  const maxLegalBalls = match.overs_limit * 6;
  const ballsRemaining = Math.max(0, maxLegalBalls - legalBalls);
  const runsNeeded = inningsRow.target ? Math.max(0, inningsRow.target - runs) : null;
  const requiredRunRate =
    inningsRow.target && ballsRemaining > 0 && runsNeeded > 0
      ? round2(runsNeeded / (ballsRemaining / 6))
      : 0;

  const recentBalls = balls
    .slice(-12)
    .reverse()
    .map((ball) => ({
      id: ball.id,
      seq: ball.seq,
      over_display: `${ball.over_no}.${ball.ball_in_over}`,
      label: buildBallLabel(ball),
      runs: ball.total_runs,
      is_legal: Boolean(ball.is_legal),
      is_wicket: Boolean(ball.is_wicket),
      extra_type: ball.extra_type,
      runs_off_bat: ball.runs_off_bat,
      commentary: ball.commentary || generateCommentary(ball, playersMap),
      striker_name: playersMap.get(ball.striker_id)?.name || '',
      bowler_name: playersMap.get(ball.bowler_id)?.name || '',
    }));

  const currentOver = oversMap.get(Math.floor(legalBalls / 6))?.balls || [];

  const needsNewBatter =
    !inningsRow.is_completed &&
    balls.length > 0 &&
    wickets < getMaxWicketsForMatch(match, battingSquad.length) &&
    (!inningsRow.striker_id ||
      !inningsRow.non_striker_id ||
      battingStats.get(inningsRow.striker_id)?.is_out ||
      battingStats.get(inningsRow.non_striker_id)?.is_out);

  const overJustEnded =
    !inningsRow.is_completed &&
    legalBalls > 0 &&
    legalBalls < maxLegalBalls &&
    legalBalls % 6 === 0 &&
    balls.length > 0 &&
    Boolean(balls[balls.length - 1].is_legal) &&
    balls[balls.length - 1].bowler_id === inningsRow.current_bowler_id;

  return {
    innings_number: inningsRow.innings_number,
    batting_team: battingTeam,
    bowling_team: bowlingTeam,
    runs,
    wickets,
    legal_balls: legalBalls,
    overs: formatOvers(legalBalls),
    overs_limit: match.overs_limit,
    max_wickets: getMaxWicketsForMatch(match, battingSquad.length),
    run_rate: runRate,
    target: inningsRow.target ?? null,
    runs_needed: runsNeeded,
    balls_remaining: ballsRemaining,
    required_run_rate: requiredRunRate,
    extras,
    partnership: { runs: partnershipRuns, balls: partnershipBalls },
    striker_id: inningsRow.striker_id,
    non_striker_id: inningsRow.non_striker_id,
    current_bowler_id: inningsRow.current_bowler_id,
    is_completed: Boolean(inningsRow.is_completed),
    needs_new_batter: Boolean(needsNewBatter),
    needs_new_bowler: Boolean(overJustEnded),
    current_over_number: currentOverNumber,
    current_over_balls: currentOver,
    last_over_balls: activeOverObj?.balls || [],
    batting_card: battingCard,
    yet_to_bat: yetToBat,
    bowling_card: bowlingCard,
    fall_of_wickets: fallOfWickets,
    overs_summary: oversArray,
    recent_balls: recentBalls,
  };
}

export function computeMomSuggestions(matchState, playersMap, matchWicketBalls) {
  const impact = new Map();
  const ensure = (playerId, teamId) => {
    if (!impact.has(playerId)) {
      const p = playersMap.get(playerId);
      impact.set(playerId, {
        player_id: playerId,
        name: p?.name || 'Unknown',
        team_id: teamId || p?.team_id || '',
        points: 0,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        runs_conceded: 0,
        overs: '0.0',
        catches: 0,
        run_outs: 0,
      });
    }
    return impact.get(playerId);
  };

  for (const inn of matchState.innings) {
    if (!inn) continue;
    for (const b of inn.batting_card) {
      const rec = ensure(b.player_id, inn.batting_team?.id);
      rec.runs += b.runs;
      rec.balls += b.balls;
      rec.fours += b.fours;
      rec.sixes += b.sixes;
      rec.points += b.runs + b.fours * 1 + b.sixes * 2;
      if (b.runs >= 30) rec.points += 8;
      if (b.runs >= 50) rec.points += 12;
      if (b.balls >= 8 && b.strike_rate >= 150) rec.points += 6;
      if (b.balls >= 8 && b.strike_rate >= 200) rec.points += 6;
    }
    for (const bw of inn.bowling_card) {
      const rec = ensure(bw.player_id, inn.bowling_team?.id);
      rec.wickets += bw.wickets;
      rec.runs_conceded += bw.runs_conceded;
      rec.overs = bw.overs;
      rec.points += bw.wickets * 25 + bw.maidens * 6;
      if (bw.wickets >= 3) rec.points += 10;
      if (bw.legal_balls >= 6 && bw.economy <= 6) rec.points += 8;
      if (bw.legal_balls >= 6 && bw.economy <= 4) rec.points += 6;
    }
  }

  for (const ball of matchWicketBalls) {
    if (ball.fielder_id) {
      const rec = ensure(ball.fielder_id, playersMap.get(ball.fielder_id)?.team_id);
      if (ball.wicket_type === 'caught' || ball.wicket_type === 'stumped') {
        rec.catches += 1;
        rec.points += 10;
      } else if (ball.wicket_type === 'run_out') {
        rec.run_outs += 1;
        rec.points += 12;
      }
    }
  }

  return Array.from(impact.values())
    .sort((a, b) => b.points - a.points)
    .slice(0, 5)
    .map((x) => {
      const parts = [];
      if (x.runs > 0) parts.push(`${x.runs}(${x.balls})`);
      if (x.wickets > 0) parts.push(`${x.wickets}/${x.runs_conceded}`);
      if (x.catches > 0) parts.push(`${x.catches} ct`);
      if (x.run_outs > 0) parts.push(`${x.run_outs} RO`);
      return { ...x, summary: parts.join(' • ') || 'Impact Player' };
    });
}

function buildMatchStateFromLoaded(match, inningsRows, matchBalls, teamsMap, playersMap, allPlayersList) {
  const innings = inningsRows
    .sort((a, b) => a.innings_number - b.innings_number)
    .map((row) => {
      const innBalls = matchBalls
        .filter((b) => b.innings_number === row.innings_number)
        .sort((a, b) => a.seq - b.seq);
      return computeInningsScorecard(match, row, innBalls, playersMap, teamsMap, allPlayersList);
    });

  const momPlayer = match.man_of_match_id ? playersMap.get(match.man_of_match_id) : null;
  const momTeam = momPlayer ? teamsMap.get(momPlayer.team_id) : null;

  const state = {
    ...match,
    is_tie: Boolean(match.is_tie),
    team_a: teamsMap.get(match.team_a_id) || null,
    team_b: teamsMap.get(match.team_b_id) || null,
    toss_winner: match.toss_winner_id ? teamsMap.get(match.toss_winner_id) || null : null,
    winner_team: match.winner_team_id ? teamsMap.get(match.winner_team_id) || null : null,
    man_of_match: momPlayer
      ? {
          id: momPlayer.id,
          name: momPlayer.name,
          role: momPlayer.role,
          team_name: momTeam?.name || '',
          team_short: momTeam?.short_name || '',
          reason: match.man_of_match_reason || '',
        }
      : null,
    innings,
  };

  const wicketBalls = matchBalls.filter((b) => b.is_wicket);
  state.mom_suggestions = computeMomSuggestions(state, playersMap, wicketBalls);
  return state;
}

export async function getFullMatch(matchId) {
  const col = collections();
  const matchDoc = await col.matches.findOne({ _id: matchId });
  if (!matchDoc) return null;

  const [teamsRows, playersRows, inningsRows, ballsRows] = await Promise.all([
    col.teams.find({}).toArray(),
    col.players.find({}).toArray(),
    col.innings.find({ match_id: matchId }).sort({ innings_number: 1 }).toArray(),
    col.balls.find({ match_id: matchId }).sort({ innings_number: 1, seq: 1 }).toArray(),
  ]);

  const teamsMap = new Map(teamsRows.map((r) => {
    const d = cleanDoc(r);
    return [d.id, d];
  }));
  const allPlayersList = playersRows.map(cleanDoc);
  const playersMap = new Map(allPlayersList.map((p) => [p.id, p]));

  return buildMatchStateFromLoaded(
    cleanDoc(matchDoc),
    inningsRows.map(cleanDoc),
    ballsRows.map(cleanDoc),
    teamsMap,
    playersMap,
    allPlayersList
  );
}

const STATUS_ORDER = { live: 0, innings_break: 1, upcoming: 2, completed: 3 };

export async function getAllMatchesSummary() {
  const col = collections();
  const [matchesRows, teamsRows, playersRows, inningsRows, ballsRows] = await Promise.all([
    col.matches.find({}).toArray(),
    col.teams.find({}).toArray(),
    col.players.find({}).toArray(),
    col.innings.find({}).toArray(),
    col.balls.find({}).toArray(),
  ]);

  const teamsMap = new Map(teamsRows.map((r) => {
    const d = cleanDoc(r);
    return [d.id, d];
  }));
  const allPlayersList = playersRows.map(cleanDoc);
  const playersMap = new Map(allPlayersList.map((p) => [p.id, p]));
  const allInnings = inningsRows.map(cleanDoc);
  const allBalls = ballsRows.map(cleanDoc);

  return matchesRows
    .map(cleanDoc)
    .sort((a, b) => {
      const sa = STATUS_ORDER[a.status] ?? 4;
      const sb = STATUS_ORDER[b.status] ?? 4;
      if (sa !== sb) return sa - sb;
      return (b.updated_at || '').localeCompare(a.updated_at || '');
    })
    .map((m) =>
      buildMatchStateFromLoaded(
        m,
        allInnings.filter((i) => i.match_id === m.id),
        allBalls.filter((b) => b.match_id === m.id),
        teamsMap,
        playersMap,
        allPlayersList
      )
    );
}

export async function computeTournamentAnalytics() {
  const col = collections();
  const [teamsRows, playersRows, matchesRows, inningsRows, ballsRows] = await Promise.all([
    col.teams.find({}).sort({ name: 1 }).toArray(),
    col.players.find({}).toArray(),
    col.matches.find({}).toArray(),
    col.innings.find({}).toArray(),
    col.balls.find({}).toArray(),
  ]);

  const teams = teamsRows.map(cleanDoc);
  const players = sortPlayers(playersRows.map(cleanDoc));
  const matches = matchesRows.map(cleanDoc);
  const allInnings = inningsRows.map(cleanDoc);
  const allBalls = ballsRows.map(cleanDoc);

  const teamsMap = new Map(teams.map((t) => [t.id, t]));
  const playersMap = new Map(players.map((p) => [p.id, p]));

  const standingsMap = new Map();
  for (const t of teams) {
    standingsMap.set(t.id, {
      team_id: t.id,
      name: t.name,
      short_name: t.short_name,
      color: t.color,
      captain_name: t.captain_name,
      player_count: players.filter((p) => p.team_id === t.id).length,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      runs_for: 0,
      balls_faced_for_nrr: 0,
      runs_against: 0,
      balls_bowled_for_nrr: 0,
      nrr: 0,
      total_runs: 0,
      total_wickets: 0,
    });
  }

  const playerStatsMap = new Map();
  for (const p of players) {
    const team = teamsMap.get(p.team_id);
    playerStatsMap.set(p.id, {
      player_id: p.id,
      name: p.name,
      role: p.role,
      jersey_no: p.jersey_no,
      batting_style: p.batting_style,
      bowling_style: p.bowling_style,
      team_id: p.team_id,
      team_name: team?.name || '',
      team_short: team?.short_name || '',
      team_color: team?.color || '#F5B82E',
      matches: 0,
      match_ids: new Set(),
      innings_batted: 0,
      runs: 0,
      balls_faced: 0,
      highest_score: 0,
      highest_not_out: false,
      not_outs: 0,
      fours: 0,
      sixes: 0,
      thirties: 0,
      fifties: 0,
      ducks: 0,
      batting_avg: 0,
      strike_rate: 0,
      innings_bowled: 0,
      legal_balls_bowled: 0,
      overs_bowled: '0.0',
      maidens: 0,
      runs_conceded: 0,
      wickets: 0,
      wides: 0,
      no_balls: 0,
      best_bowling_wickets: 0,
      best_bowling_runs: 999,
      best_bowling: '-',
      economy: 0,
      bowling_avg: 0,
      catches: 0,
      run_outs: 0,
      mom_awards: 0,
      mvp_points: 0,
    });
  }

  for (const m of matches) {
    if (m.man_of_match_id && playerStatsMap.has(m.man_of_match_id)) {
      playerStatsMap.get(m.man_of_match_id).mom_awards += 1;
    }

    const matchInns = allInnings.filter((i) => i.match_id === m.id);
    const matchBalls = allBalls.filter((b) => b.match_id === m.id);
    const full = buildMatchStateFromLoaded(m, matchInns, matchBalls, teamsMap, playersMap, players);

    if (m.status === 'completed') {
      const sa = standingsMap.get(m.team_a_id);
      const sb = standingsMap.get(m.team_b_id);
      if (sa && sb) {
        sa.played += 1;
        sb.played += 1;
        if (m.is_tie) {
          sa.tied += 1;
          sb.tied += 1;
          sa.points += 1;
          sb.points += 1;
        } else if (m.winner_team_id === m.team_a_id) {
          sa.won += 1;
          sb.lost += 1;
          sa.points += 2;
        } else if (m.winner_team_id === m.team_b_id) {
          sb.won += 1;
          sa.lost += 1;
          sb.points += 2;
        }
      }
    }

    for (const inn of full.innings) {
      if (!inn) continue;
      const batTeam = standingsMap.get(inn.batting_team?.id);
      const bowlTeam = standingsMap.get(inn.bowling_team?.id);

      if (batTeam) {
        batTeam.total_runs += inn.runs;
        if (m.status === 'completed') {
          batTeam.runs_for += inn.runs;
          batTeam.balls_faced_for_nrr +=
            inn.wickets >= inn.max_wickets ? m.overs_limit * 6 : inn.legal_balls;
        }
      }
      if (bowlTeam) {
        bowlTeam.total_wickets += inn.wickets;
        if (m.status === 'completed') {
          bowlTeam.runs_against += inn.runs;
          bowlTeam.balls_bowled_for_nrr +=
            inn.wickets >= inn.max_wickets ? m.overs_limit * 6 : inn.legal_balls;
        }
      }

      for (const b of inn.batting_card) {
        const ps = playerStatsMap.get(b.player_id);
        if (!ps) continue;
        ps.match_ids.add(m.id);
        if (b.balls > 0 || b.is_out) {
          ps.innings_batted += 1;
          ps.runs += b.runs;
          ps.balls_faced += b.balls;
          ps.fours += b.fours;
          ps.sixes += b.sixes;
          if (!b.is_out) ps.not_outs += 1;
          if (b.runs === 0 && b.is_out) ps.ducks += 1;
          if (b.runs >= 50) ps.fifties += 1;
          else if (b.runs >= 30) ps.thirties += 1;
          if (
            b.runs > ps.highest_score ||
            (b.runs === ps.highest_score && !b.is_out && ps.highest_not_out === false)
          ) {
            ps.highest_score = b.runs;
            ps.highest_not_out = !b.is_out;
          }
        }
      }

      for (const bw of inn.bowling_card) {
        const ps = playerStatsMap.get(bw.player_id);
        if (!ps) continue;
        ps.match_ids.add(m.id);
        if (bw.legal_balls > 0 || bw.wides > 0 || bw.no_balls > 0) {
          ps.innings_bowled += 1;
          ps.legal_balls_bowled += bw.legal_balls;
          ps.maidens += bw.maidens;
          ps.runs_conceded += bw.runs_conceded;
          ps.wickets += bw.wickets;
          ps.wides += bw.wides;
          ps.no_balls += bw.no_balls;
          if (
            bw.wickets > ps.best_bowling_wickets ||
            (bw.wickets === ps.best_bowling_wickets && bw.wickets > 0 && bw.runs_conceded < ps.best_bowling_runs)
          ) {
            ps.best_bowling_wickets = bw.wickets;
            ps.best_bowling_runs = bw.runs_conceded;
          }
        }
      }
    }

    const wicketBalls = matchBalls.filter((b) => b.is_wicket);
    for (const ball of wicketBalls) {
      if (ball.fielder_id && playerStatsMap.has(ball.fielder_id)) {
        const ps = playerStatsMap.get(ball.fielder_id);
        ps.match_ids.add(m.id);
        if (ball.wicket_type === 'caught' || ball.wicket_type === 'stumped') ps.catches += 1;
        if (ball.wicket_type === 'run_out') ps.run_outs += 1;
      }
    }
  }

  const standings = Array.from(standingsMap.values())
    .map((s) => {
      const forRate = s.balls_faced_for_nrr > 0 ? s.runs_for / (s.balls_faced_for_nrr / 6) : 0;
      const againstRate = s.balls_bowled_for_nrr > 0 ? s.runs_against / (s.balls_bowled_for_nrr / 6) : 0;
      s.nrr = s.played > 0 ? Math.round((forRate - againstRate) * 1000) / 1000 : 0;
      return s;
    })
    .sort((a, b) => b.points - a.points || b.nrr - a.nrr || b.won - a.won || a.name.localeCompare(b.name));

  const playerStats = Array.from(playerStatsMap.values()).map((ps) => {
    ps.matches = ps.match_ids.size;
    delete ps.match_ids;
    const dismissals = ps.innings_batted - ps.not_outs;
    ps.batting_avg = dismissals > 0 ? round2(ps.runs / dismissals) : ps.runs;
    ps.strike_rate = ps.balls_faced > 0 ? round2((ps.runs / ps.balls_faced) * 100) : 0;
    ps.overs_bowled = formatOvers(ps.legal_balls_bowled);
    ps.economy = ps.legal_balls_bowled > 0 ? round2(ps.runs_conceded / (ps.legal_balls_bowled / 6)) : 0;
    ps.bowling_avg = ps.wickets > 0 ? round2(ps.runs_conceded / ps.wickets) : 0;
    ps.best_bowling =
      ps.best_bowling_wickets > 0 ? `${ps.best_bowling_wickets}/${ps.best_bowling_runs}` : '-';
    ps.highest_score_display = ps.innings_batted > 0 ? `${ps.highest_score}${ps.highest_not_out ? '*' : ''}` : '-';
    ps.mvp_points =
      ps.runs +
      ps.fours * 1 +
      ps.sixes * 2 +
      ps.wickets * 25 +
      ps.maidens * 6 +
      ps.catches * 10 +
      ps.run_outs * 12 +
      ps.mom_awards * 20;
    return ps;
  });

  const teamWiseRecords = teams.map((t) => {
    const squadStats = playerStats
      .filter((p) => p.team_id === t.id)
      .sort((a, b) => b.mvp_points - a.mvp_points || b.runs - a.runs || b.wickets - a.wickets);
    return {
      team: t,
      standing: standings.find((s) => s.team_id === t.id),
      top_scorer: [...squadStats].sort((a, b) => b.runs - a.runs)[0] || null,
      top_wicket_taker: [...squadStats].sort((a, b) => b.wickets - a.wickets)[0] || null,
      players: squadStats,
    };
  });

  const momWinners = matches
    .filter((m) => m.man_of_match_id)
    .map((m) => {
      const p = playersMap.get(m.man_of_match_id);
      const t = p ? teamsMap.get(p.team_id) : null;
      const ta = teamsMap.get(m.team_a_id);
      const tb = teamsMap.get(m.team_b_id);
      return {
        match_id: m.id,
        match_title: m.title || `${ta?.short_name || ''} vs ${tb?.short_name || ''}`,
        matchup: `${ta?.short_name || ''} vs ${tb?.short_name || ''}`,
        player_id: p?.id,
        player_name: p?.name || 'Unknown',
        team_name: t?.name || '',
        team_short: t?.short_name || '',
        team_color: t?.color || '#F5B82E',
        reason: m.man_of_match_reason || '',
        date: m.updated_at,
      };
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return {
    summary: {
      total_teams: teams.length,
      total_players: players.length,
      total_matches: matches.length,
      live_matches: matches.filter((m) => m.status === 'live' || m.status === 'innings_break').length,
      completed_matches: matches.filter((m) => m.status === 'completed').length,
      total_runs: playerStats.reduce((s, p) => s + p.runs, 0),
      total_wickets: playerStats.reduce((s, p) => s + p.wickets, 0),
      total_sixes: playerStats.reduce((s, p) => s + p.sixes, 0),
      total_fours: playerStats.reduce((s, p) => s + p.fours, 0),
    },
    standings,
    leaderboards: {
      orange_cap: [...playerStats].filter((p) => p.runs > 0).sort((a, b) => b.runs - a.runs || b.strike_rate - a.strike_rate).slice(0, 15),
      purple_cap: [...playerStats].filter((p) => p.wickets > 0).sort((a, b) => b.wickets - a.wickets || a.economy - b.economy).slice(0, 15),
      most_sixes: [...playerStats].filter((p) => p.sixes > 0).sort((a, b) => b.sixes - a.sixes || b.runs - a.runs).slice(0, 15),
      best_strike_rate: [...playerStats].filter((p) => p.balls_faced >= 6).sort((a, b) => b.strike_rate - a.strike_rate || b.runs - a.runs).slice(0, 15),
      best_economy: [...playerStats].filter((p) => p.legal_balls_bowled >= 6).sort((a, b) => a.economy - b.economy || b.wickets - a.wickets).slice(0, 15),
      mvp: [...playerStats].filter((p) => p.mvp_points > 0).sort((a, b) => b.mvp_points - a.mvp_points).slice(0, 15),
    },
    team_wise_records: teamWiseRecords,
    mom_winners: momWinners,
    all_players: playerStats,
  };
}

export async function finalizeMatchWithAutoMom(matchId, winnerId, resultText, isTie, now) {
  const { matches } = collections();
  await matches.updateOne(
    { _id: matchId },
    {
      $set: {
        status: 'completed',
        winner_team_id: winnerId,
        result_text: resultText,
        is_tie: isTie ? 1 : 0,
        updated_at: now,
      },
    }
  );

  const matchDoc = await matches.findOne({ _id: matchId });
  if (matchDoc && !matchDoc.man_of_match_id) {
    const full = await getFullMatch(matchId);
    const top = full?.mom_suggestions?.[0];
    if (top) {
      await matches.updateOne(
        { _id: matchId },
        {
          $set: {
            man_of_match_id: top.player_id,
            man_of_match_reason: top.summary,
          },
        }
      );
    }
  }
}

export async function evaluateMatchProgression(matchId) {
  const col = collections();
  const matchDoc = await col.matches.findOne({ _id: matchId });
  if (!matchDoc || matchDoc.status === 'completed') return;

  const full = await getFullMatch(matchId);
  const inn = full?.innings.find((i) => i.innings_number === matchDoc.current_innings);
  if (!inn) return;

  const maxLegalBalls = matchDoc.overs_limit * 6;
  const now = new Date().toISOString();

  if (matchDoc.current_innings === 1) {
    const allOut = inn.wickets >= inn.max_wickets;
    const oversDone = inn.legal_balls >= maxLegalBalls;
    if (allOut || oversDone) {
      await col.innings.updateOne(
        { match_id: matchId, innings_number: 1 },
        { $set: { is_completed: 1 } }
      );
      await col.matches.updateOne(
        { _id: matchId },
        { $set: { status: 'innings_break', updated_at: now } }
      );
    }
  } else if (matchDoc.current_innings === 2) {
    const target = inn.target || 0;
    const chased = target > 0 && inn.runs >= target;
    const allOut = inn.wickets >= inn.max_wickets;
    const oversDone = inn.legal_balls >= maxLegalBalls;

    if (chased) {
      const wicketsLeft = Math.max(1, inn.max_wickets - inn.wickets);
      const winner = inn.batting_team;
      const resultText = `${winner.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
      await col.innings.updateOne(
        { match_id: matchId, innings_number: 2 },
        { $set: { is_completed: 1 } }
      );
      await finalizeMatchWithAutoMom(matchId, winner.id, resultText, 0, now);
    } else if (allOut || oversDone) {
      const inn1 = full.innings.find((i) => i.innings_number === 1);
      await col.innings.updateOne(
        { match_id: matchId, innings_number: 2 },
        { $set: { is_completed: 1 } }
      );
      if (inn.runs === inn1.runs) {
        await finalizeMatchWithAutoMom(matchId, null, 'Match Tied!', 1, now);
      } else {
        const margin = inn1.runs - inn.runs;
        const winner = inn1.batting_team;
        const resultText = `${winner.name} won by ${margin} run${margin === 1 ? '' : 's'}`;
        await finalizeMatchWithAutoMom(matchId, winner.id, resultText, 0, now);
      }
    }
  }
}
