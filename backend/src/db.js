import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.join(__dirname, '..', 'data', 'legend-turf.db');
const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : defaultDbPath;

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      short_name TEXT NOT NULL,
      captain_name TEXT DEFAULT '',
      contact TEXT DEFAULT '',
      color TEXT DEFAULT '#F5B82E',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'All-Rounder',
      jersey_no INTEGER,
      batting_style TEXT DEFAULT 'RHB',
      bowling_style TEXT DEFAULT 'RM',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      title TEXT DEFAULT '',
      team_a_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      team_b_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      overs_limit INTEGER NOT NULL DEFAULT 6,
      players_per_side INTEGER NOT NULL DEFAULT 8,
      venue TEXT DEFAULT 'Legend Turf Ground',
      scheduled_at TEXT,
      status TEXT NOT NULL DEFAULT 'upcoming',
      toss_winner_id TEXT REFERENCES teams(id),
      toss_decision TEXT,
      current_innings INTEGER NOT NULL DEFAULT 1,
      winner_team_id TEXT REFERENCES teams(id),
      result_text TEXT DEFAULT '',
      man_of_match_id TEXT REFERENCES players(id),
      man_of_match_reason TEXT DEFAULT '',
      is_tie INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS innings (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      innings_number INTEGER NOT NULL,
      batting_team_id TEXT NOT NULL REFERENCES teams(id),
      bowling_team_id TEXT NOT NULL REFERENCES teams(id),
      target INTEGER,
      striker_id TEXT REFERENCES players(id),
      non_striker_id TEXT REFERENCES players(id),
      current_bowler_id TEXT REFERENCES players(id),
      is_completed INTEGER NOT NULL DEFAULT 0,
      UNIQUE(match_id, innings_number)
    );

    CREATE TABLE IF NOT EXISTS balls (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      innings_number INTEGER NOT NULL,
      seq INTEGER NOT NULL,
      over_no INTEGER NOT NULL,
      ball_in_over INTEGER NOT NULL,
      striker_id TEXT NOT NULL REFERENCES players(id),
      non_striker_id TEXT NOT NULL REFERENCES players(id),
      bowler_id TEXT NOT NULL REFERENCES players(id),
      runs_off_bat INTEGER NOT NULL DEFAULT 0,
      extra_type TEXT,
      extra_runs INTEGER NOT NULL DEFAULT 0,
      total_runs INTEGER NOT NULL DEFAULT 0,
      is_legal INTEGER NOT NULL DEFAULT 1,
      is_wicket INTEGER NOT NULL DEFAULT 0,
      wicket_type TEXT,
      out_player_id TEXT REFERENCES players(id),
      fielder_id TEXT REFERENCES players(id),
      commentary TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id);
    CREATE INDEX IF NOT EXISTS idx_balls_match_innings ON balls(match_id, innings_number, seq);
    CREATE INDEX IF NOT EXISTS idx_innings_match ON innings(match_id, innings_number);
  `);
}

export function getDbPath() {
  return dbPath;
}
