# Backup and restore rehearsal

No MongoDB/object-storage service or disposable staging environment is available in this workspace; a backup/restore rehearsal is pending. Do not run restore commands against a live database.

For an isolated staging replica set, take a credential-protected archive with `mongodump --uri "$DATABASE_URL" --archive=chatapp-stage8.archive.gz --gzip`, store the archive encrypted with restricted access, and record the MongoDB/Prisma schema version and API commit. Restore only into a disposable database using `mongorestore --uri "$RESTORE_DATABASE_URL" --archive=chatapp-stage8.archive.gz --gzip --nsFrom='chatapp.*' --nsTo='chatapp_restore.*'`. Validate readiness, users, memberships, event cursors, receipts, push device associations, unique indexes and message/attachment references before considering promotion.

Object storage needs a separate versioned/encrypted backup or provider replication strategy. Database and objects are not one atomic backup: retain objects at least as long as database references, restore objects before enabling download routes, and run a reconciliation report for missing object keys. After restore, replay cursors must be treated carefully if events were pruned; snapshot recovery is the existing mechanism. Record a real disposable-environment rehearsal result before Stage 9.

## Stage 9 rehearsal

On 29 November 2026 (IST), MongoDB Database Tools 100.14.1 dumped a disposable seeded database on MongoDB 7.0.40 to an archive and restored it under a different database name on the same local replica set. For the renamed restore, the connection URI omitted its database path and `--nsInclude` selected the source namespace alongside `--nsFrom` and `--nsTo`. Restoration initially selected no records when the URI named the destination database. The revised command restored into the intended namespace.

Verified 2 users, 2 sessions, 1 conversation, 2 memberships, 82 messages, 255 realtime events, 82 receipt rows, 10 attachment metadata rows and 1 push device registration. Compared the latest measured message and one attached file record against the source and checked the restored unique client-message index. Both disposable databases were dropped after checking them. Ten signed uploads/downloads were verified in the live object store during seeding. Object backup and restore, disaster recovery across hosts and production RPO/RTO remain unverified.
