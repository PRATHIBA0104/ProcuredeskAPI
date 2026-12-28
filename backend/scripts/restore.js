// Puts a backup back into the database.
//   npm run restore -- backups/backup-2026-12-28-1530            (only into an EMPTY database)
//   npm run restore -- backups/backup-2026-12-28-1530 --replace  (deletes what is there first)
const path = require('path');
const readline = require('readline');
const mongoose = require('mongoose');
const env = require('../src/config/env');
const connectDB = require('../src/config/db');
const { restoreDatabase, readBackup } = require('../src/utils/backup');

const ask = (q) => new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); res(a); }); });

(async () => {
  try {
    const args = process.argv.slice(2);
    const replace = args.includes('--replace');
    const folder = args.find((a) => !a.startsWith('--'));
    if (!folder) throw new Error('Say which backup folder to restore, for example: npm run restore -- backups/backup-2026-12-28-1530');
    const dir = path.resolve(folder);
    const { manifest } = readBackup(dir);
    await connectDB(env.mongoUri);
    const dbName = mongoose.connection.name;
    console.log(`Backup from ${manifest.createdAt} will be restored into the database "${dbName}".`);
    if (replace) console.log('WARNING: --replace deletes the current records in every collection in the backup first.');
    const answer = await ask(`Type the database name (${dbName}) to continue: `);
    if (answer.trim() !== dbName) throw new Error('The name did not match. Nothing was changed.');
    const res = await restoreDatabase(mongoose.connection.db, dir, { replace });
    console.log('Restored:');
    for (const [n, c] of Object.entries(res.collections)) console.log(`  ${n}: ${c}`);
  } catch (err) {
    console.error('Restore failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
