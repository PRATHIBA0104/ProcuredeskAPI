# Database backup and recovery

ProcureDesk keeps everything in one MongoDB database: accounts, vendors, contracts, signed documents, negotiations, website content, resumes and pictures. The backup scripts copy all of it to a folder on your computer and can put it back.

## Take a backup

1. Open a terminal in the `backend` folder. Make sure `backend/.env` has `MONGODB_URI` (the same value Render uses).
2. Run `npm run backup`.
3. A folder like `backend/backups/backup-2026-12-28-1530` is created. It holds one `.json` file per collection and a `manifest.json` with the record counts. The script prints the counts when it finishes.

To choose the folder: `npm run backup -- D:\ProcureDeskBackups\weekly`.

## Keep backups safe

* Backups hold real customer data and password hashes. Never put them on GitHub (`backups/` is already in `.gitignore`).
* A backup that lives only on the same computer is not enough. Copy the folder to a second place, for example a private cloud drive.
* Suggested routine: once a week, and before every big change. Windows Task Scheduler can run `npm run backup` weekly.
* Atlas free clusters (M0) do not offer automatic cloud backups. Check the Backup tab of your cluster in Atlas to see what your plan includes. Paid clusters can do continuous backups and point-in-time restore.

## Recover

Always rehearse this once on an empty test database before you ever need it.

1. Put a test database name in the connection string, for example `.../procuredesk_restore_test`, in a separate `.env` or by changing `MONGODB_URI` for one run.
2. Run `npm run restore -- backups/backup-2026-12-28-1530`.
3. The script checks the whole backup first, then asks you to type the database name. It refuses to write if any collection already has data, and changes nothing in that case.
4. To overwrite a database that has data (a real recovery), add `--replace`: `npm run restore -- backups/backup-2026-12-28-1530 --replace`. This deletes the current records in each collection in the backup first.
5. After restoring, start the app against that database and check that you can sign in and see your vendors and contracts.

## What a restore brings back

Everything the backup contains, with the same ids and dates, including uploaded documents, resumes and pictures (they are stored in MongoDB). Anything created after the backup is lost, so the backup interval is the most data you can lose.

## Limits

* A backup is a copy of one moment, not a continuous log.
* The scripts read and write whole collections, which is fine at the current size. For very large databases use MongoDB's own `mongodump` or Atlas backups.
* Indexes are not in the backup. The app creates its own indexes when it starts.
* The scripts have been tested only against an in-memory stand-in for MongoDB, not against Atlas.
