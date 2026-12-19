import crypto from 'node:crypto';
import { collections } from './db.js';
import { generateCommentary, getPlayersMap, evaluateMatchProgression, getFullMatch } from './engine.js';

const uid = () => crypto.randomUUID();

async function insertBallHelper({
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
  playersMap,
}) {
  const isLegal = extraType === 'wide' || extraType === 'no_ball' ? 0 : 1;
  const totalRuns = runsOffBat + extraRuns;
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

  const id = uid();
  await collections().balls.insertOne({
    _id: id,
    id,
    match_id: matchId,
    innings_number: inningsNumber,
    seq,
    over_no: overNo,
    ball_in_over: ballInOver,
    striker_id: strikerId,
    non_striker_id: nonStrikerId,
    bowler_id: bowlerId,
    runs_off_bat: runsOffBat,
    extra_type: extraType,
    extra_runs: extraRuns,
    total_runs: totalRuns,
    is_legal: isLegal,
    is_wicket: isWicket ? 1 : 0,
    wicket_type: wicketType,
    out_player_id: outPlayerId,
    fielder_id: fielderId,
    commentary,
    created_at: new Date().toISOString(),
  });
}

export async function seedSampleDataIfEmpty() {
  const col = collections();
  const count = await col.teams.countDocuments();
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
    await col.teams.insertOne({
      _id: teamId,
      id: teamId,
      name: td.name,
      short_name: td.short_name,
      captain_name: td.captain_name,
      contact: td.contact,
      color: td.color,
      created_at: now,
    });

    const playerIds = [];
    const playerDocs = [];
    for (const [name, role, jersey, bat, bowl] of td.players) {
      const pid = uid();
      playerDocs.push({
        _id: pid,
        id: pid,
        team_id: teamId,
        name,
        role,
        jersey_no: jersey,
        batting_style: bat,
        bowling_style: bowl,
        created_at: now,
      });
      playerIds.push(pid);
    }
    await col.players.insertMany(playerDocs);
    teams[td.short_name] = { id: teamId, players: playerIds };
  }

  const playersMap = await getPlayersMap();

  // --- Match 1: COMPLETED (RTK vs CSK, 4 overs) ---
  const m1 = uid();
  await col.matches.insertOne({
    _id: m1,
    id: m1,
    title: 'Match #1 • Group A',
    team_a_id: teams.RTK.id,
    team_b_id: teams.CSK.id,
    overs_limit: 4,
    players_per_side: 8,
    venue: 'Legend Turf Arena - Pitch 1',
    scheduled_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    status: 'live',
    toss_winner_id: teams.RTK.id,
    toss_decision: 'bat',
    current_innings: 1,
    winner_team_id: null,
    result_text: '',
    man_of_match_id: null,
    man_of_match_reason: '',
    is_tie: 0,
    created_at: now,
    updated_at: now,
  });

  const inn1Id = uid();
  await col.innings.insertOne({
    _id: inn1Id,
    id: inn1Id,
    match_id: m1,
    innings_number: 1,
    batting_team_id: teams.RTK.id,
    bowling_team_id: teams.CSK.id,
    target: null,
    striker_id: teams.RTK.players[0],
    non_striker_id: teams.RTK.players[1],
    current_bowler_id: teams.CSK.players[3],
    is_completed: 0,
  });

  const rtk = teams.RTK.players;
  const csk = teams.CSK.players;
  const m1i1Balls = [
    [0, 1, rtk[0], rtk[1], csk[3], 4, null, 0, false, null, null, null],
    [0, 2, rtk[0], rtk[1], csk[3], 6, null, 0, false, null, null, null],
    [0, 3, rtk[0], rtk[1], csk[3], 1, null, 0, false, null, null, null],
    [0, 4, rtk[1], rtk[0], csk[3], 0, 'wide', 1, false, null, null, null],
    [0, 4, rtk[1], rtk[0], csk[3], 2, null, 0, false, null, null, null],
    [0, 5, rtk[1], rtk[0], csk[3], 4, null, 0, false, null, null, null],
    [0, 6, rtk[1], rtk[0], csk[3], 0, null, 0, true, 'caught', rtk[1], csk[0]],
    [1, 1, rtk[0], rtk[2], csk[4], 6, null, 0, false, null, null, null],
    [1, 2, rtk[0], rtk[2], csk[4], 4, null, 0, false, null, null, null],
    [1, 3, rtk[0], rtk[2], csk[4], 2, null, 0, false, null, null, null],
    [1, 4, rtk[0], rtk[2], csk[4], 1, null, 0, false, null, null, null],
    [1, 5, rtk[2], rtk[0], csk[4], 4, null, 0, false, null, null, null],
    [1, 6, rtk[2], rtk[0], csk[4], 1, null, 0, false, null, null, null],
    [2, 1, rtk[2], rtk[0], csk[1], 0, null, 0, true, 'bowled', rtk[2], null],
    [2, 2, rtk[4], rtk[0], csk[1], 4, null, 0, false, null, null, null],
    [2, 3, rtk[4], rtk[0], csk[1], 1, null, 0, false, null, null, null],
    [2, 4, rtk[0], rtk[4], csk[1], 6, null, 0, false, null, null, null],
    [2, 5, rtk[0], rtk[4], csk[1], 1, null, 0, false, null, null, null],
    [2, 6, rtk[4], rtk[0], csk[1], 2, null, 0, false, null, null, null],
    [3, 1, rtk[0], rtk[4], csk[6], 6, null, 0, false, null, null, null],
    [3, 2, rtk[0], rtk[4], csk[6], 0, null, 0, true, 'caught', rtk[0], csk[2]],
    [3, 3, rtk[6], rtk[4], csk[6], 1, null, 0, false, null, null, null],
    [3, 4, rtk[4], rtk[6], csk[6], 4, null, 0, false, null, null, null],
    [3, 5, rtk[4], rtk[6], csk[6], 2, null, 0, false, null, null, null],
    [3, 6, rtk[4], rtk[6], csk[6], 6, null, 0, false, null, null, null],
  ];
  for (let i = 0; i < m1i1Balls.length; i++) {
    const b = m1i1Balls[i];
    await insertBallHelper({
      matchId: m1, inningsNumber: 1, seq: i + 1,
      overNo: b[0], ballInOver: b[1], strikerId: b[2], nonStrikerId: b[3], bowlerId: b[4],
      runsOffBat: b[5], extraType: b[6], extraRuns: b[7], isWicket: b[8],
      wicketType: b[9], outPlayerId: b[10], fielderId: b[11], playersMap,
    });
  }
  await evaluateMatchProgression(m1);
  const m1AfterInn1 = await getFullMatch(m1);
  const m1Target = (m1AfterInn1.innings[0]?.runs || 0) + 1;

  await col.matches.updateOne({ _id: m1 }, { $set: { status: 'live', current_innings: 2 } });
  const inn2Id = uid();
  await col.innings.insertOne({
    _id: inn2Id,
    id: inn2Id,
    match_id: m1,
    innings_number: 2,
    batting_team_id: teams.CSK.id,
    bowling_team_id: teams.RTK.id,
    target: m1Target,
    striker_id: csk[0],
    non_striker_id: csk[1],
    current_bowler_id: rtk[3],
    is_completed: 0,
  });

  const m1i2Balls = [
    [0, 1, csk[0], csk[1], rtk[3], 4, null, 0, false, null, null, null],
    [0, 2, csk[0], csk[1], rtk[3], 0, null, 0, true, 'bowled', csk[0], null],
    [0, 3, csk[2], csk[1], rtk[3], 2, null, 0, false, null, null, null],
    [0, 4, csk[2], csk[1], rtk[3], 0, null, 0, false, null, null, null],
    [0, 5, csk[2], csk[1], rtk[3], 4, null, 0, false, null, null, null],
    [0, 6, csk[2], csk[1], rtk[3], 1, null, 0, false, null, null, null],
    [1, 1, csk[2], csk[1], rtk[0], 1, null, 0, false, null, null, null],
    [1, 2, csk[1], csk[2], rtk[0], 6, null, 0, false, null, null, null],
    [1, 3, csk[1], csk[2], rtk[0], 0, null, 0, true, 'caught', csk[1], rtk[4]],
    [1, 4, csk[5], csk[2], rtk[0], 2, null, 0, false, null, null, null],
    [1, 5, csk[5], csk[2], rtk[0], 0, 'wide', 1, false, null, null, null],
    [1, 5, csk[5], csk[2], rtk[0], 4, null, 0, false, null, null, null],
    [1, 6, csk[5], csk[2], rtk[0], 1, null, 0, false, null, null, null],
    [2, 1, csk[5], csk[2], rtk[5], 0, null, 0, true, 'lbw', csk[5], null],
    [2, 2, csk[4], csk[2], rtk[5], 4, null, 0, false, null, null, null],
    [2, 3, csk[4], csk[2], rtk[5], 2, null, 0, false, null, null, null],
    [2, 4, csk[4], csk[2], rtk[5], 1, null, 0, false, null, null, null],
    [2, 5, csk[2], csk[4], rtk[5], 6, null, 0, false, null, null, null],
    [2, 6, csk[2], csk[4], rtk[5], 1, null, 0, false, null, null, null],
    [3, 1, csk[2], csk[4], rtk[3], 4, null, 0, false, null, null, null],
    [3, 2, csk[2], csk[4], rtk[3], 2, null, 0, false, null, null, null],
    [3, 3, csk[2], csk[4], rtk[3], 0, null, 0, true, 'caught', csk[2], rtk[0]],
    [3, 4, csk[3], csk[4], rtk[3], 1, null, 0, false, null, null, null],
    [3, 5, csk[4], csk[3], rtk[3], 4, null, 0, false, null, null, null],
    [3, 6, csk[4], csk[3], rtk[3], 2, null, 0, false, null, null, null],
  ];
  for (let i = 0; i < m1i2Balls.length; i++) {
    const b = m1i2Balls[i];
    await insertBallHelper({
      matchId: m1, inningsNumber: 2, seq: i + 1,
      overNo: b[0], ballInOver: b[1], strikerId: b[2], nonStrikerId: b[3], bowlerId: b[4],
      runsOffBat: b[5], extraType: b[6], extraRuns: b[7], isWicket: b[8],
      wicketType: b[9], outPlayerId: b[10], fielderId: b[11], playersMap,
    });
  }
  await evaluateMatchProgression(m1);

  // --- Match 2: LIVE IN PROGRESS (EMW vs SLT, 6 overs) ---
  const m2 = uid();
  const emw = teams.EMW.players;
  const slt = teams.SLT.players;
  await col.matches.insertOne({
    _id: m2,
    id: m2,
    title: 'Match #2 • Group B (LIVE)',
    team_a_id: teams.EMW.id,
    team_b_id: teams.SLT.id,
    overs_limit: 6,
    players_per_side: 8,
    venue: 'Legend Turf Arena - Pitch 1',
    scheduled_at: now,
    status: 'live',
    toss_winner_id: teams.EMW.id,
    toss_decision: 'bat',
    current_innings: 1,
    winner_team_id: null,
    result_text: '',
    man_of_match_id: null,
    man_of_match_reason: '',
    is_tie: 0,
    created_at: now,
    updated_at: now,
  });

  const m2InnId = uid();
  await col.innings.insertOne({
    _id: m2InnId,
    id: m2InnId,
    match_id: m2,
    innings_number: 1,
    batting_team_id: teams.EMW.id,
    bowling_team_id: teams.SLT.id,
    target: null,
    striker_id: emw[2],
    non_striker_id: emw[0],
    current_bowler_id: slt[1],
    is_completed: 0,
  });

  const m2i1Balls = [
    [0, 1, emw[0], emw[1], slt[3], 4, null, 0, false, null, null, null],
    [0, 2, emw[0], emw[1], slt[3], 1, null, 0, false, null, null, null],
    [0, 3, emw[1], emw[0], slt[3], 6, null, 0, false, null, null, null],
    [0, 4, emw[1], emw[0], slt[3], 0, 'wide', 1, false, null, null, null],
    [0, 4, emw[1], emw[0], slt[3], 0, null, 0, false, null, null, null],
    [0, 5, emw[1], emw[0], slt[3], 2, null, 0, false, null, null, null],
    [0, 6, emw[1], emw[0], slt[3], 4, null, 0, false, null, null, null],
    [1, 1, emw[0], emw[1], slt[1], 6, null, 0, false, null, null, null],
    [1, 2, emw[0], emw[1], slt[1], 1, null, 0, false, null, null, null],
    [1, 3, emw[1], emw[0], slt[1], 0, null, 0, true, 'caught', emw[1], slt[2]],
  ];
  for (let i = 0; i < m2i1Balls.length; i++) {
    const b = m2i1Balls[i];
    await insertBallHelper({
      matchId: m2, inningsNumber: 1, seq: i + 1,
      overNo: b[0], ballInOver: b[1], strikerId: b[2], nonStrikerId: b[3], bowlerId: b[4],
      runsOffBat: b[5], extraType: b[6], extraRuns: b[7], isWicket: b[8],
      wicketType: b[9], outPlayerId: b[10], fielderId: b[11], playersMap,
    });
  }

  // --- Match 3: UPCOMING (RTK vs EMW) ---
  const m3 = uid();
  await col.matches.insertOne({
    _id: m3,
    id: m3,
    title: 'Match #3 • Semi-Final Preview',
    team_a_id: teams.RTK.id,
    team_b_id: teams.EMW.id,
    overs_limit: 6,
    players_per_side: 8,
    venue: 'Legend Turf Arena - Pitch 1',
    scheduled_at: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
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

  return true;
}
