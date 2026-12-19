import 'dotenv/config';
import { connectDb, collections, closeDb, getActiveDbInfo } from './db.js';

await connectDb();
const info = getActiveDbInfo();
const col = collections();

const [b, i, m, p, t] = await Promise.all([
  col.balls.deleteMany({}),
  col.innings.deleteMany({}),
  col.matches.deleteMany({}),
  col.players.deleteMany({}),
  col.teams.deleteMany({}),
]);

console.log(`Cleared MongoDB database "${info.dbName}" (${info.uri}):`);
console.log(`  teams: ${t.deletedCount}, players: ${p.deletedCount}, matches: ${m.deletedCount}, innings: ${i.deletedCount}, balls: ${b.deletedCount}`);

await closeDb();
