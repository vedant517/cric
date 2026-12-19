import crypto from 'node:crypto';
import { db } from './db.js';
import { generateCommentary, getPlayersMap, evaluateMatchProgression, getFullMatch } from './engine.js';

const uid = () => crypto.randomUUID();

function insertBallHelper({
  matchId,
  inningsNumber,
  seq,
  overNo,
  ballInOver,
  strikerId,
  nonStrikerId,
  bowlerId,
  runsOffBat = 0,
  extraType = null,
  extraRuns = 0,
  isWicket = false,
  wicketType = null,
  outPlayerId = null,
  fielderId = null,
}) {
  const isLegal = extraType === 'wide' || extraType === 'no_ball' ? 0 : 1;
  const totalRuns = runsOffBat + extraRuns;
  const playersMap = getPlayersMap();
  const commentary = generateCommentary(
    {
      striker_id: strikerId,
      bowler_id: bowlerId,
      runs_off_bat: runsOffBat,
      extra_type: extraType,
      extra_runs: extraRuns,
      is_wicket: isWicket ? 1 : 0,
      wicket_type: wicketType,
      out_player_id: outPlayerId,
      fielder_id: fielderId,
    },
    playersMap
  );

  db.prepare(
    `INSERT INTO balls (
      id, match_id, innings_number, seq, over_no, ball_in_over,
      striker_id, non_striker_id, bowler_id,
      runs_off_bat, extra_type, extra_runs, total_runs, is_legal,
      is_wicket, wicket_type, out_player_id, fielder_id, commentary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uid(),
    matchId,
    inningsNumber,
    seq,
    overNo,
    ballInOver,
    strikerId,
    nonStrikerId,
    bowlerId,
    runsOffBat,
    extraType,
    extraRuns,
    totalRuns,
    isLegal,
    isWicket ? 1 : 0,
    wicketType,
    outPlayerId,
    fielderId,
    commentary,
    new Date().toISOString()
  );
}

export function seedSampleDataIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) as c FROM teams').get().c;
  if (count > 0) return false;

  const now = new Date().toISOString();

  const teamDefs = [
    {
      name: 'Royal Turf Kings',
      short_name: 'RTK',
      captain_name: 'Arjun Patel',
      contact: '9876543210',
      color: '#F5B82E',
      players: [
        ['Arjun Patel', 'All-Rounder', 7, 'RHB', 'RM'],
        ['Rohan Sharma', 'Batter', 45, 'RHB', 'None'],
        ['Kabir Mehta', 'Wicket-Keeper', 18, 'RHB', 'None'],
        ['Vikram Rao', 'Bowler', 93, 'RHB', 'RAF'],
        ['Siddharth Joshi', 'All-Rounder', 12, 'LHB', 'Spin'],
        ['Neel Desai', 'Bowler', 24, 'RHB', 'Off-Spin'],
        ['Tanmay Verma', 'Batter', 10, 'RHB', 'None'],
        ['Harsh Singh', 'All-Rounder', 33, 'LHB', 'RM'],
      ],
    },
    {
      name: 'Crimson Strikers',
      short_name: 'CSK',
      captain_name: 'Dev Malhotra',
      contact: '9822334455',
      color: '#E63946',
      players: [
        ['Dev Malhotra', 'Batter', 1, 'RHB', 'None'],
        ['Aryan Kapoor', 'All-Rounder', 8, 'LHB', 'RAF'],
        ['Manav Iyer', 'Wicket-Keeper', 19, 'RHB', 'None'],
        ['Karan Nair', 'Bowler', 99, 'RHB', 'RAF'],
        ['Ritesh Kulkarni', 'All-Rounder', 27, 'RHB', 'Leg-Spin'],
        ['Sagar Gupta', 'Batter', 3, 'LHB', 'None'],
        ['Yash Chauhan', 'Bowler', 55, 'RHB', 'RM'],
        ['Pranav Shah', 'All-Rounder', 14, 'RHB', 'Off-Spin'],
      ],
    },
    {
      name: 'Emerald Warriors',
      short_name: 'EMW',
      captain_name: 'Kunal Bhatt',
      contact: '9811223344',
      color: '#10B981',
      players: [
        ['Kunal Bhatt', 'All-Rounder', 11, 'RHB', 'RM'],
        ['Omkar Yadav', 'Batter', 9, 'RHB', 'None'],
        ['Jayesh Patil', 'Wicket-Keeper', 5, 'LHB', 'None'],
        ['Nikhil Rana', 'Bowler', 77, 'RHB', 'RAF'],
        ['Vivek Menon', 'All-Rounder', 22, 'LHB', 'Spin'],
        ['Aditya Saini', 'Batter', 17, 'RHB', 'None'],
        ['Gaurav Mishra', 'Bowler', 88, 'RHB', 'Leg-Spin'],
        ['Chirag Jain', 'All-Rounder', 4, 'RHB', 'RM'],
      ],
    },
    {
      name: 'Silver Titans',
      short_name: 'SLT',
      captain_name: 'Saurabh Tiwari',
      contact: '9899001122',
      color: '#94A3B8',
      players: [
        ['Saurabh Tiwari', 'Batter', 23, 'RHB', 'None'],
        ['Mayank Dubey', 'All-Rounder', 15, 'RHB', 'RAF'],
        ['Dhruv Saxena', 'Wicket-Keeper', 6, 'RHB', 'None'],
        ['Ankit Sharma', 'Bowler', 66, 'LHB', 'RM'],
        ['Rajat Agarwal', 'All-Rounder', 20, 'RHB', 'Off-Spin'],
        ['Varun Reddy', 'Batter', 31, 'LHB', 'None'],
        ['Shubham Jha', 'Bowler', 42, 'RHB', 'Spin'],
        ['Deepak Thakur', 'All-Rounder', 2, 'RHB', 'RM'],
      ],
    },
  ];

  const teams = {};
  for (const td of teamDefs) {
    const teamId = uid();
    db.prepare(
      `INSERT INTO teams (id, name, short_name, captain_name, contact, color, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(teamId, td.name, td.short_name, td.captain_name, td.contact, td.color, now);

    const playerIds = [];
    for (const [name, role, jersey, bat, bowl] of td.players) {
      const pid = uid();
      db.prepare(
        `INSERT INTO players (id, team_id, name, role, jersey_no, batting_style, bowling_style, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(pid, teamId, name, role, jersey, bat, bowl, now);
      playerIds.push(pid);
    }
    teams[td.short_name] = { id: teamId, players: playerIds };
  }

  // --- Match 1: COMPLETED (RTK vs CSK, 4 overs turf thriller) ---
  const m1 = uid();
  db.prepare(
    `INSERT INTO matches (
      id, title, team_a_id, team_b_id, overs_limit, players_per_side,
      venue, scheduled_at, status, toss_winner_id, toss_decision,
      current_innings, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    m1,
    'Match #1 • Group A',
    teams.RTK.id,
    teams.CSK.id,
    4,
    8,
    'Legend Turf Arena - Pitch 1',
    new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    'live',
    teams.RTK.id,
    'bat',
    1,
    now,
    now
  );

  // Innings 1: RTK bats
  db.prepare(
    `INSERT INTO innings (id, match_id, innings_number, batting_team_id, bowling_team_id, target, striker_id, non_striker_id, current_bowler_id, is_completed)
     VALUES (?, ?, 1, ?, ?, NULL, ?, ?, ?, 0)`
  ).run(uid(), m1, teams.RTK.id, teams.CSK.id, teams.RTK.players[0], teams.RTK.players[1], teams.CSK.players[3]);

  const rtk = teams.RTK.players;
  const csk = teams.CSK.players;
  const m1i1Balls = [
    // Over 1 (Karan Nair)
    [0, 1, rtk[0], rtk[1], csk[3], 4, null, 0, false, null, null, null],
    [0, 2, rtk[0], rtk[1], csk[3], 6, null, 0, false, null, null, null],
    [0, 3, rtk[0], rtk[1], csk[3], 1, null, 0, false, null, null, null],
    [0, 4, rtk[1], rtk[0], csk[3], 0, 'wide', 1, false, null, null, null],
    [0, 4, rtk[1], rtk[0], csk[3], 2, null, 0, false, null, null, null],
    [0, 5, rtk[1], rtk[0], csk[3], 4, null, 0, false, null, null, null],
    [0, 6, rtk[1], rtk[0], csk[3], 0, null, 0, true, 'caught', rtk[1], csk[0]],
    // Over 2 (Ritesh Kulkarni)
    [1, 1, rtk[0], rtk[2], csk[4], 6, null, 0, false, null, null, null],
    [1, 2, rtk[0], rtk[2], csk[4], 4, null, 0, false, null, null, null],
    [1, 3, rtk[0], rtk[2], csk[4], 2, null, 0, false, null, null, null],
    [1, 4, rtk[0], rtk[2], csk[4], 1, null, 0, false, null, null, null],
    [1, 5, rtk[2], rtk[0], csk[4], 4, null, 0, false, null, null, null],
    [1, 6, rtk[2], rtk[0], csk[4], 1, null, 0, false, null, null, null],
    // Over 3 (Aryan Kapoor)
    [2, 1, rtk[2], rtk[0], csk[1], 0, null, 0, true, 'bowled', rtk[2], null],
    [2, 2, rtk[4], rtk[0], csk[1], 4, null, 0, false, null, null, null],
    [2, 3, rtk[4], rtk[0], csk[1], 1, null, 0, false, null, null, null],
    [2, 4, rtk[0], rtk[4], csk[1], 6, null, 0, false, null, null, null],
    [2, 5, rtk[0], rtk[4], csk[1], 1, null, 0, false, null, null, null],
    [2, 6, rtk[4], rtk[0], csk[1], 2, null, 0, false, null, null, null],
    // Over 4 (Yash Chauhan)
    [3, 1, rtk[0], rtk[4], csk[6], 6, null, 0, false, null, null, null],
    [3, 2, rtk[0], rtk[4], csk[6], 0, null, 0, true, 'caught', rtk[0], csk[2]],
    [3, 3, rtk[6], rtk[4], csk[6], 1, null, 0, false, null, null, null],
    [3, 4, rtk[4], rtk[6], csk[6], 4, null, 0, false, null, null, null],
    [3, 5, rtk[4], rtk[6], csk[6], 2, null, 0, false, null, null, null],
    [3, 6, rtk[4], rtk[6], csk[6], 6, null, 0, false, null, null, null],
  ];
  m1i1Balls.forEach((b, i) => {
    insertBallHelper({
      matchId: m1, inningsNumber: 1, seq: i + 1,
      overNo: b[0], ballInOver: b[1], strikerId: b[2], nonStrikerId: b[3], bowlerId: b[4],
      runsOffBat: b[5], extraType: b[6], extraRuns: b[7], isWicket: b[8],
      wicketType: b[9], outPlayerId: b[10], fielderId: b[11],
    });
  });
  evaluateMatchProgression(m1); // transitions to innings_break
  const m1AfterInn1 = getFullMatch(m1);
  const m1Target = (m1AfterInn1.innings[0]?.runs || 0) + 1;

  // Start Innings 2: CSK chases exact target
  db.prepare('UPDATE matches SET status = ?, current_innings = 2 WHERE id = ?').run('live', m1);
  db.prepare(
    `INSERT INTO innings (id, match_id, innings_number, batting_team_id, bowling_team_id, target, striker_id, non_striker_id, current_bowler_id, is_completed)
     VALUES (?, ?, 2, ?, ?, ?, ?, ?, ?, 0)`
  ).run(uid(), m1, teams.CSK.id, teams.RTK.id, m1Target, csk[0], csk[1], rtk[3]);

  const m1i2Balls = [
    // Over 1 (Vikram Rao)
    [0, 1, csk[0], csk[1], rtk[3], 4, null, 0, false, null, null, null],
    [0, 2, csk[0], csk[1], rtk[3], 0, null, 0, true, 'bowled', csk[0], null],
    [0, 3, csk[2], csk[1], rtk[3], 2, null, 0, false, null, null, null],
    [0, 4, csk[2], csk[1], rtk[3], 0, null, 0, false, null, null, null],
    [0, 5, csk[2], csk[1], rtk[3], 4, null, 0, false, null, null, null],
    [0, 6, csk[2], csk[1], rtk[3], 1, null, 0, false, null, null, null],
    // Over 2 (Arjun Patel)
    [1, 1, csk[2], csk[1], rtk[0], 1, null, 0, false, null, null, null],
    [1, 2, csk[1], csk[2], rtk[0], 6, null, 0, false, null, null, null],
    [1, 3, csk[1], csk[2], rtk[0], 0, null, 0, true, 'caught', csk[1], rtk[4]],
    [1, 4, csk[5], csk[2], rtk[0], 2, null, 0, false, null, null, null],
    [1, 5, csk[5], csk[2], rtk[0], 0, 'wide', 1, false, null, null, null],
    [1, 5, csk[5], csk[2], rtk[0], 4, null, 0, false, null, null, null],
    [1, 6, csk[5], csk[2], rtk[0], 1, null, 0, false, null, null, null],
    // Over 3 (Neel Desai)
    [2, 1, csk[5], csk[2], rtk[5], 0, null, 0, true, 'lbw', csk[5], null],
    [2, 2, csk[4], csk[2], rtk[5], 4, null, 0, false, null, null, null],
    [2, 3, csk[4], csk[2], rtk[5], 2, null, 0, false, null, null, null],
    [2, 4, csk[4], csk[2], rtk[5], 1, null, 0, false, null, null, null],
    [2, 5, csk[2], csk[4], rtk[5], 6, null, 0, false, null, null, null],
    [2, 6, csk[2], csk[4], rtk[5], 1, null, 0, false, null, null, null],
    // Over 4 (Vikram Rao)
    [3, 1, csk[2], csk[4], rtk[3], 4, null, 0, false, null, null, null],
    [3, 2, csk[2], csk[4], rtk[3], 2, null, 0, false, null, null, null],
    [3, 3, csk[2], csk[4], rtk[3], 0, null, 0, true, 'caught', csk[2], rtk[0]],
    [3, 4, csk[3], csk[4], rtk[3], 1, null, 0, false, null, null, null],
    [3, 5, csk[4], csk[3], rtk[3], 4, null, 0, false, null, null, null],
    [3, 6, csk[4], csk[3], rtk[3], 2, null, 0, false, null, null, null],
  ];
  m1i2Balls.forEach((b, i) => {
    insertBallHelper({
      matchId: m1, inningsNumber: 2, seq: i + 1,
      overNo: b[0], ballInOver: b[1], strikerId: b[2], nonStrikerId: b[3], bowlerId: b[4],
      runsOffBat: b[5], extraType: b[6], extraRuns: b[7], isWicket: b[8],
      wicketType: b[9], outPlayerId: b[10], fielderId: b[11],
    });
  });
  evaluateMatchProgression(m1); // Completes match & assigns MOM automatically!

  // --- Match 2: LIVE IN PROGRESS (EMW vs SLT, 6 overs) ---
  const m2 = uid();
  const emw = teams.EMW.players;
  const slt = teams.SLT.players;
  db.prepare(
    `INSERT INTO matches (
      id, title, team_a_id, team_b_id, overs_limit, players_per_side,
      venue, scheduled_at, status, toss_winner_id, toss_decision,
      current_innings, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'live', ?, 'bat', 1, ?, ?)`
  ).run(
    m2,
    'Match #2 • Group B (LIVE)',
    teams.EMW.id,
    teams.SLT.id,
    6,
    8,
    'Legend Turf Arena - Pitch 1',
    now,
    teams.EMW.id,
    now,
    now
  );

  db.prepare(
    `INSERT INTO innings (id, match_id, innings_number, batting_team_id, bowling_team_id, target, striker_id, non_striker_id, current_bowler_id, is_completed)
     VALUES (?, ?, 1, ?, ?, NULL, ?, ?, ?, 0)`
  ).run(uid(), m2, teams.EMW.id, teams.SLT.id, emw[0], emw[1], slt[3]);

  const m2i1Balls = [
    [0, 1, emw[0], emw[1], slt[3], 4, null, 0, false, null, null, null],
    [0, 2, emw[0], emw[1], slt[3], 1, null, 0, false, null, null, null],
    [0, 3, emw[1], emw[0], slt[3], 6, null, 0, false, null, null, null],
    [0, 4, emw[1], emw[0], slt[3], 0, 'wide', 1, false, null, null, null],
    [0, 4, emw[1], emw[0], slt[3], 0, null, 0, false, null, null, null],
    [0, 5, emw[1], emw[0], slt[3], 2, null, 0, false, null, null, null],
    [0, 6, emw[1], emw[0], slt[3], 4, null, 0, false, null, null, null],
    // Over 2 (currently 1.3)
    [1, 1, emw[0], emw[1], slt[1], 6, null, 0, false, null, null, null],
    [1, 2, emw[0], emw[1], slt[1], 1, null, 0, false, null, null, null],
    [1, 3, emw[1], emw[0], slt[1], 0, null, 0, true, 'caught', emw[1], slt[2]],
  ];
  m2i1Balls.forEach((b, i) => {
    insertBallHelper({
      matchId: m2, inningsNumber: 1, seq: i + 1,
      overNo: b[0], ballInOver: b[1], strikerId: b[2], nonStrikerId: b[3], bowlerId: b[4],
      runsOffBat: b[5], extraType: b[6], extraRuns: b[7], isWicket: b[8],
      wicketType: b[9], outPlayerId: b[10], fielderId: b[11],
    });
  });
  // Update striker to new batter emw[2] so live match is ready for immediate next ball!
  db.prepare(
    'UPDATE innings SET striker_id = ?, non_striker_id = ?, current_bowler_id = ? WHERE match_id = ? AND innings_number = 1'
  ).run(emw[2], emw[0], slt[1], m2);

  // --- Match 3: UPCOMING (RTK vs EMW) ---
  db.prepare(
    `INSERT INTO matches (
      id, title, team_a_id, team_b_id, overs_limit, players_per_side,
      venue, scheduled_at, status, current_innings, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 6, 8, ?, ?, 'upcoming', 1, ?, ?)`
  ).run(
    uid(),
    'Match #3 • Semi-Final Preview',
    teams.RTK.id,
    teams.EMW.id,
    'Legend Turf Arena - Pitch 1',
    new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
    now,
    now
  );

  return true;
}
