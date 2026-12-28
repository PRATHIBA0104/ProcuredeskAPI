const fs = require('fs');
const os = require('os');
const path = require('path');
const { ObjectId, Binary } = require('mongoose').mongo;
const { dumpDatabase, restoreDatabase } = require('../../src/utils/backup');

// A tiny in-memory stand-in for a MongoDB database.
function fakeDb(initial = {}) {
  const store = JSON.parse(JSON.stringify({})) && { ...initial };
  return {
    store,
    listCollections: () => ({ toArray: async () => Object.keys(store).map((name) => ({ name })) }),
    collection: (name) => ({
      find: () => ({ toArray: async () => [...(store[name] || [])] }),
      countDocuments: async () => (store[name] || []).length,
      deleteMany: async () => { store[name] = []; },
      insertMany: async (docs) => { store[name] = [...(store[name] || []), ...docs]; },
    }),
  };
}

let dir;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-')); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const sample = () => ({
  users: [{ _id: new ObjectId(), name: 'Asha', createdAt: new Date('2026-12-01T10:00:00Z'), orgId: new ObjectId() }],
  resumes: [{ _id: new ObjectId(), file: new Binary(Buffer.from([1, 2, 3, 255])) }],
  empty: [],
});

describe('backup and restore', () => {
  it('writes one file per collection and a manifest with counts', async () => {
    const res = await dumpDatabase(fakeDb(sample()), dir);
    expect(res.collections).toEqual({ empty: 0, resumes: 1, users: 1 });
    expect(fs.readdirSync(dir).sort()).toEqual(['empty.json', 'manifest.json', 'resumes.json', 'users.json']);
  });

  it('restores ids, dates and file bytes exactly', async () => {
    const original = sample();
    await dumpDatabase(fakeDb(original), dir);
    const target = fakeDb({});
    await restoreDatabase(target, dir);
    const u = target.store.users[0];
    expect(u._id.toString()).toBe(original.users[0]._id.toString());
    expect(u.createdAt.toISOString()).toBe('2026-12-01T10:00:00.000Z');
    expect(u.orgId).toBeInstanceOf(ObjectId);
    expect(Buffer.from(target.store.resumes[0].file.buffer)).toEqual(Buffer.from([1, 2, 3, 255]));
  });

  it('refuses to overwrite existing data unless asked, and changes nothing', async () => {
    await dumpDatabase(fakeDb(sample()), dir);
    const target = fakeDb({ users: [{ _id: new ObjectId(), name: 'Existing' }] });
    await expect(restoreDatabase(target, dir)).rejects.toThrow(/already has 1 records/);
    expect(target.store.users).toHaveLength(1);
    expect(target.store.resumes).toBeUndefined();
  });

  it('replaces data with --replace', async () => {
    await dumpDatabase(fakeDb(sample()), dir);
    const target = fakeDb({ users: [{ _id: new ObjectId(), name: 'Existing' }] });
    await restoreDatabase(target, dir, { replace: true });
    expect(target.store.users).toHaveLength(1);
    expect(target.store.users[0].name).toBe('Asha');
  });

  it('rejects a folder that is not a backup and a damaged backup before writing', async () => {
    await expect(restoreDatabase(fakeDb({}), dir)).rejects.toThrow(/not a backup folder/);
    await dumpDatabase(fakeDb(sample()), dir);
    fs.writeFileSync(path.join(dir, 'users.json'), '[]');
    const target = fakeDb({});
    await expect(restoreDatabase(target, dir)).rejects.toThrow(/damaged/);
    expect(target.store.resumes).toBeUndefined();
  });
});
