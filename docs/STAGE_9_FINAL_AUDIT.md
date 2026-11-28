# Stage 9 final mobile audit

Project 2401010230. The branch started from `main` at `3bf1c7b` after Git verified all eight earlier merge commits. Stage 8 supplied the existing push worker and permission workflows. The six-criterion [traceability table](ASSESSMENT_TRACEABILITY.md#stage-9-final-mobile-rubric) links implementation to automated and device evidence.

## Release behavior

- Fixed the strict push parser rejecting the server’s version-1 payload. Tap handling validates authenticated conversation access, deduplicates, and cancels outdated requests. Conversation details now shows the authenticated user’s persisted mute state.
- Bound push registrations to live sessions and fenced invalid-token cleanup by token fingerprint. Turning off the account preference blocks new dispatch eligibility even if device unregister fails. Notification permissions are reconciled again on foreground.
- Virtualized conversation history, guarded older-page requests, kept the composer outside the list, and limited repeat media actions. Invalid links show a recovery screen.
- Verified the existing SQLite outbox and replica-set idempotency under lost-response tests. The media picker accesses selected assets, previews the draft, and stages its file under the account before sending.

## Verification

[Executed commands and results](TEST_EVIDENCE.md#stage-9-final-mobile-audit) include 66 standard, 3 HTTP and 25 real-service integration tests. [Loopback measurements](PERFORMANCE_REPORT.md#stage-9-loopback-measurements) and a [disposable MongoDB restore](BACKUP_AND_RESTORE.md#stage-9-rehearsal) completed. Both mobile bundle variants exported, the source and bundle secret checks passed, and full Expo Doctor passed 20/20 after aligning six versions with the SDK 58 catalog.

The [native test plan](TEST_PLAN.md#stage-9-native-device-matrix) describes the 15 device scenarios still to record. This Linux workspace had no iOS Simulator/Xcode, Android emulator or connected device. No genuine native screenshots were possible. There was no configured EAS/APNs/FCM project or staging deployment. Provider tests used controlled responses. The notification path opens an authorized conversation, including one where the original message was deleted, with its current history. Exact-message pagination and scrolling are deferred.

## Security and release

Session rotation/revocation, account-scoped data, REST membership, socket authentication, private storage access, event replay and message idempotency were reviewed and exercised in integration. Bundle scans did not expose server-only canaries. Object grants remain short-lived and authorized at issuance. Apply the additive Prisma schema before serving the new API. A provider notification already accepted by the OS can outlast logout, mute changes, or role changes, so tap-time authorization remains required.

The full npm advisory report identified 12 package entries (3 high, 9 moderate, 0 critical). Its underlying reviewed paths are DeepmergeTS through Prisma CLI configuration and minimatch through Expo fingerprint and TypeScript ESLint tooling. Only SDK 58 catalog updates were taken. Prisma remained pinned for MongoDB compatibility. Reassess remaining advisories when supported upstream upgrades are available. Keep build and CLI tools separate from the deployed API runtime. Push-job retention and object-store restore policy still need a production deployment decision. No deployment credentials were used.

The branch is ready for code review and a controlled device demonstration. Completing the native matrix and observing real push delivery and tap navigation remain necessary to claim full rubric verification. Use the [demo sequence](DEMONSTRATION_GUIDE.md#stage-9-evaluation-sequence) and [physical push checklist](STAGING_DEPLOYMENT.md#stage-9-physical-push-checklist).
