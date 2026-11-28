# Backup and restore rehearsal

No MongoDB/object-storage service or disposable staging environment is available in this workspace; a backup/restore rehearsal is pending. Do not run restore commands against a live database.

For an isolated staging replica set, take a credential-protected archive with `mongodump --uri "$DATABASE_URL" --archive=chatapp-stage8.archive.gz --gzip`, store the archive encrypted with restricted access, and record the MongoDB/Prisma schema version and API commit. Restore only into a disposable database using `mongorestore --uri "$RESTORE_DATABASE_URL" --archive=chatapp-stage8.archive.gz --gzip --nsFrom='chatapp.*' --nsTo='chatapp_restore.*'`. Validate readiness, users, memberships, event cursors, receipts, push device associations, unique indexes and message/attachment references before considering promotion.

Object storage needs a separate versioned/encrypted backup or provider replication strategy. Database and objects are not one atomic backup: retain objects at least as long as database references, restore objects before enabling download routes, and run a reconciliation report for missing object keys. After restore, replay cursors must be treated carefully if events were pruned; snapshot recovery is the existing mechanism. Record a real disposable-environment rehearsal result before Stage 9.
