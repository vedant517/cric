import 'dotenv/config';
import fs from 'node:fs';
import { getDbPath } from './db.js';

const dbPath = getDbPath();
for (const suffix of ['', '-wal', '-shm']) {
  const f = `${dbPath}${suffix}`;
  if (fs.existsSync(f)) {
    fs.unlinkSync(f);
    console.log(`Deleted ${f}`);
  }
}
console.log('Database reset complete. Restart the backend to recreate schema.');
