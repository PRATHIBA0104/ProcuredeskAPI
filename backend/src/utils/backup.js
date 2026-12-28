const fs = require('fs');
const path = require('path');
const { BSON } = require('mongoose').mongo;

// Backup format: one folder per backup, one .json file per collection, written as "extended JSON" so that
// ObjectIds, dates and uploaded files (resumes, pictures, contract documents) come back exactly as they were.
// Works against any object shaped like a MongoDB database (db.listCollections, db.collection), which keeps it testable.

const MANIFEST = 'manifest.json';
const toJson = (docs) => BSON.EJSON.stringify(docs, { relaxed: false }, 2);
const fromJson = (text) => BSON.EJSON.parse(text, { relaxed: false });

async function dumpDatabase(db, dir, now = new Date()) {
  fs.mkdirSync(dir, { recursive: true });
  const infos = await db.listCollections({}, { nameOnly: true }).toArray();
  const names = infos.map((c) => c.name).filter((n) => !n.startsWith('system.')).sort();
  const collections = {};
  for (const name of names) {
    const docs = await db.collection(name).find({}).toArray();
    fs.writeFileSync(path.join(dir, `${name}.json`), toJson(docs));
    collections[name] = docs.length;
  }
  fs.writeFileSync(path.join(dir, MANIFEST), JSON.stringify({ createdAt: now.toISOString(), format: 1, collections }, null, 2));
  return { dir, collections };
}

function readBackup(dir) {
  const manifestPath = path.join(dir, MANIFEST);
  if (!fs.existsSync(manifestPath)) throw new Error(`"${dir}" is not a backup folder (manifest.json is missing)`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const data = {};
  for (const [name, count] of Object.entries(manifest.collections)) {
    const file = path.join(dir, `${name}.json`);
    if (!fs.existsSync(file)) throw new Error(`The backup is incomplete: ${name}.json is missing`);
    const docs = fromJson(fs.readFileSync(file, 'utf8'));
    if (docs.length !== count) throw new Error(`The backup is damaged: ${name}.json has ${docs.length} records but the manifest says ${count}`);
    data[name] = docs;
  }
  return { manifest, data };
}

// Without { replace: true } nothing is written if any collection already holds data.
async function restoreDatabase(db, dir, { replace = false } = {}) {
  const { manifest, data } = readBackup(dir); // checks the whole backup before touching the database
  if (!replace) {
    for (const name of Object.keys(data)) {
      const existing = await db.collection(name).countDocuments({});
      if (existing > 0) throw new Error(`Collection "${name}" already has ${existing} records. Nothing was changed. Use --replace to overwrite it.`);
    }
  }
  const restored = {};
  for (const [name, docs] of Object.entries(data)) {
    const col = db.collection(name);
    if (replace) await col.deleteMany({});
    for (let i = 0; i < docs.length; i += 500) await col.insertMany(docs.slice(i, i + 500));
    restored[name] = docs.length;
  }
  return { createdAt: manifest.createdAt, collections: restored };
}

module.exports = { dumpDatabase, restoreDatabase, readBackup, MANIFEST };
