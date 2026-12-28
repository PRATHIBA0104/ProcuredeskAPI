// Saves a copy of the whole database into a new folder.
//   npm run backup                 -> backups/backup-2026-12-28-1530
//   npm run backup -- D:\safe\here -> that folder
// Needs MONGODB_URI in backend/.env. Backups hold real data and password hashes: keep them private, never on GitHub.
const path = require('path');
const mongoose = require('mongoose');
const env = require('../src/config/env');
const connectDB = require('../src/config/db');
const { dumpDatabase } = require('../src/utils/backup');

(async () => {
  try {
    const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Calcutta' }).replace(' ', '-').replace(/:/g, '').slice(0, 15);
    const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'backups', `backup-${stamp}`));
    await connectDB(env.mongoUri);
    const res = await dumpDatabase(mongoose.connection.db, dir);
    const total = Object.values(res.collections).reduce((a, b) => a + b, 0);
    console.log(`Backup saved to ${res.dir}`);
    for (const [n, c] of Object.entries(res.collections)) console.log(`  ${n}: ${c}`);
    console.log(`Done: ${total} records in ${Object.keys(res.collections).length} collections.`);
  } catch (err) {
    console.error('Backup failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
