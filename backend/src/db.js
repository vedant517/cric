import { MongoClient } from 'mongodb';

const rawUri = (process.env.MONGODB_URI || 'mongodb://localhost:27017/legend_turf').trim();

function resolveDbName(uri) {
  if (process.env.MONGODB_DB && process.env.MONGODB_DB.trim()) {
    return process.env.MONGODB_DB.trim();
  }
  try {
    const parsed = new URL(uri.replace(/^mongodb\+srv:\/\//, 'http://').replace(/^mongodb:\/\//, 'http://'));
    const pathName = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    return pathName || 'legend_turf';
  } catch {
    return 'legend_turf';
  }
}

const dbName = resolveDbName(rawUri);
let client = null;
let database = null;

export async function connectDb() {
  if (database) return database;
  client = new MongoClient(rawUri, {
    serverSelectionTimeoutMS: 8000,
  });
  await client.connect();
  database = client.db(dbName);
  await initIndexes(database);
  return database;
}

export function getDb() {
  if (!database) {
    throw new Error('MongoDB is not connected yet. Call connectDb() first.');
  }
  return database;
}

export function collections() {
  const db = getDb();
  return {
    teams: db.collection('teams'),
    players: db.collection('players'),
    matches: db.collection('matches'),
    innings: db.collection('innings'),
    balls: db.collection('balls'),
  };
}

async function initIndexes(db) {
  await Promise.all([
    db.collection('teams').createIndex({ name: 1 }, { unique: true }),
    db.collection('players').createIndex({ team_id: 1 }),
    db.collection('innings').createIndex({ match_id: 1, innings_number: 1 }, { unique: true }),
    db.collection('balls').createIndex({ match_id: 1, innings_number: 1, seq: 1 }),
    db.collection('matches').createIndex({ status: 1, updated_at: -1 }),
  ]);
}

export async function closeDb() {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}

export function cleanDoc(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: doc.id ?? String(_id), ...rest };
}

export function getActiveDbInfo() {
  const safeUri = rawUri.replace(/\/\/([^:/@]+):([^@]+)@/, '//***:***@');
  return {
    type: 'mongodb',
    uri: safeUri,
    dbName,
  };
}
