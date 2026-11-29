# Stage 5 test plan

| Layer               | Cases and expected outcome                                                                                                                                                                            | Command                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Shared contracts    | Reject malformed IDs, sizes, file names, search terms, duplicate attachment IDs and unknown sensitive fields                                                                                          | `npm test`                                            |
| API policy          | Reciprocal direct keys, immutable owner role, canonical fingerprints, seek cursor validation and byte validation                                                                                      | `npm test`                                            |
| API HTTP            | Existing versioned health endpoints and safe error envelopes                                                                                                                                          | `npm run test:api`                                    |
| MongoDB replica set | Reciprocal direct creation, atomic group creation, removal and rejoin authorization, concurrent sends, changed payload conflict, repeated deletion, scoped text search and equal-timestamp pagination | `npm run test:db`                                     |
| Private object API  | Upload completeness, signature enforcement, private reads, ownership, conversation scope, membership removal, deletion and downloaded byte equality                                                   | `npm run test:db` with `CHATAPP_TEST_S3_*` configured |
| Mobile services     | Current bearer and origin, redirects, retry preservation, canonical confirmed message rows, discovery, group requests, attachment cancellation, search and deletion responses                         | `npm test`                                            |
| Mobile builds       | Expo compatibility, route validation, Android/iOS export and storage-secret canary checks                                                                                                             | See [evidence](TEST_EVIDENCE.md)                      |
| Devices             | Two real accounts, native photo/PDF pick, cancel, progress, preview/share, deletion prompt and backend switch regression                                                                              | [Demonstration walkthrough](DEMONSTRATION_GUIDE.md)   |

Integration setup requires an elected MongoDB primary at a loopback `chatapp_test` origin. Each test uses a randomly named database and drops it afterward. The storage test can use an independent bucket on a local VersityGW instance and removes it afterward. Without the test S3 environment, attachment domain tests substitute a deterministic in-process storage service. CI supplies the real service and random credentials.

For a local full stack, start the Compose services described in [Stage 5 implementation](STAGE_5_IMPLEMENTATION.md). Export `CHATAPP_TEST_DATABASE_URL`, `CHATAPP_TEST_S3_ENDPOINT`, `CHATAPP_TEST_S3_ACCESS_KEY_ID` and `CHATAPP_TEST_S3_SECRET_ACCESS_KEY` from the local setup before invoking the test command. Keep the API test signing key and database isolated from developer data.

## Stage 7 checks

Use `npm test` for SQLite v3, cursor rollback, draft process kill, replay overlap, duplicate projection and foreground/read eligibility. Use `npm run test:db` with the documented replica set and object store for authenticated WebSocket and REST tests. These cover relay lease recovery, presence, typing, access loss, scoped replay, receipt progression and legacy regression. Use the native gate in [test evidence](TEST_EVIDENCE.md#stage-7-verification) for foreground/background, force-close, account switch, permissions and two-device rendering.

## Stage 8 checks

`npm test` adds push eligibility/opaque-payload policy tests, strict Expo token and route schemas, and notification preference JSON codec tests. `npm run build:api`, `npm run typecheck`, `npm run doctor -w @chatapp/mobile`, `npm run router:check -w @chatapp/mobile`, Expo catalog validation, and `npm run export:android`/`export:ios` verify code/catalog/bundling only. `npm run test:db` remains required for Prisma schema and transactional dispatch/device endpoint behavior against the real replica set. Physical-device permission grant/denial, APNs/FCM delivery, notification tap states, attachment pickers, force-close staging, VoiceOver/TalkBack, performance, staging, and restore are a separate pending matrix in [native device tests](NATIVE_DEVICE_TEST_MATRIX.md).

## Stage 9 native device matrix

Use the [development build setup](LOCAL_DEVELOPMENT.md#mobile-development). Start from a clean install, use two isolated accounts, and record the device model, OS version, build and commit, date, observations, result, and screenshot or video timestamp for each row. Save genuine captures under `docs/screenshots/` and redact private content. All rows below are **Not Verified** in Stage 9 for iOS and Android. Linux had no iOS Simulator, Android SDK/emulator, KVM, or connected physical devices.

| Scenario                             | Acceptance check on iOS and Android                                                                                                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First launch                         | Open the sign-in screen on a new install. Check safe areas and screen reader focus.                                                                                                    |
| Register, sign in, refresh, sign out | Sign in and let access refresh. Return to the auth stack on sign-out and check protected back/deep links.                                                                              |
| Direct and group flows               | Open each from Inbox, inspect members, then return with app and hardware/gesture back.                                                                                                 |
| Keyboard and composer                | Enter long, multiline and unbroken text at normal and large font sizes. Check composer visibility and 48-unit controls.                                                                |
| Photo and document selection         | Cancel once, then select JPEG and PDF. See preview before send, upload progress, and receiver open/share.                                                                              |
| Permission denial and recovery       | Deny notification permission, open OS settings and re-enable. Try the scoped media picker with restricted access and confirm text messaging remains available.                         |
| Offline send and retry               | Disconnect, send text and an attachment, reconnect, and observe a single confirmed message per operation.                                                                              |
| Force-close with pending messages    | Wait for “Saving draft…” to clear before force-close; restart offline and check the draft and outbox, then reconnect.                                                                  |
| Background/foreground                | Minimize with a draft and return. Check retained route, keyboard, and connection recovery.                                                                                             |
| Socket disconnect and replay         | While recipient is offline, send several messages and delete one. Reconnect and observe canonical results and no duplicates.                                                           |
| Delivery and read receipts           | Receive in Inbox, open chat, and scroll into view. Check delivered/read and group recipient counts.                                                                                    |
| Notification tap, foreground         | On configured physical hardware, send from a second account with a different thread open. Tap and verify membership-gated routing. Repeat in the active thread to confirm suppression. |
| Notification tap, background         | Background the recipient app, send and tap a generic banner, and verify the expected thread.                                                                                           |
| Notification tap, terminated         | Terminate the recipient, send and tap. Verify session restoration and the expected thread once auth resolves.                                                                          |
| Account switch and revocation        | Open an old tap after changing accounts/backend or being removed. Check unavailable feedback, no protected content, and no notifications to a revoked registration.                    |

For provider work, follow [staging setup](STAGING_DEPLOYMENT.md). Capture an actual Expo ticket/receipt and an observed alert independently. Record delivery and foreground/background/terminated tap outcomes separately.

## Stage 10

Run the existing unit, HTTP and MongoDB/private-storage/Socket.IO suites first. Run `npm run test -w @chatapp/desktop` for the sender/frame guard, safe path mapping, attachment and credential limits, deep-link parsing and encrypted or volatile credential behavior. Build using `npm run build -w @chatapp/desktop`. On Linux with a display, or under `xvfb-run -a`, run `npm run test:smoke -w @chatapp/desktop`. It checks the production export in a real Electron window, isolated page surface, invalid IPC, SQLite probe write/read and restoration after relaunch. With the loopback desktop build, executable sandbox helper and a running disposable API at `127.0.0.1:3000`, run `npm run test:interop -w @chatapp/desktop` under Xvfb. This harness registers synthetic accounts, drives the real desktop UI, checks live text against an authenticated API peer, and verifies draft restoration and a single canonical send after an offline queue and process restart.

| Scenario                              | Required observation                                                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Native OS controls and close/minimize | Menu and shortcuts open the intended screens, tray restores, focus returns to the composer, and Quit ends the process                                  |
| Renderer reload and sleep/wake        | One active client and worker, current account restored, no duplicate send                                                                              |
| Offline launch and interruption       | Queue or draft survives retry or restart with original UUID, and attachment resume uses the existing upload identity                                   |
| Direct/group interoperability         | Use two desktop accounts and a native device. Check both directions, typing, presence, delivery/read, search, revoked access, deletion and attachments |
| Notification eligibility              | Opt-in and mute, active-thread suppression, no private preview text, exact authorized conversation after tap                                           |
| Native dialog and filesystem          | Cancellation, supported image/document selection, preview, inaccessible file, invalid types and size, safe download, and save cancellation             |
| Desktop SQLite and account switch     | Try fresh profile, migrated data and restart. Verify old account state cannot appear while signed into another account or backend                      |
| Mac evaluation DMG                    | Verify checksum, architecture and signature, mount, copy to Applications, launch and repeat the authenticated desktop path                             |
| Mobile                                | Execute the [15-scenario matrix](#stage-9-native-device-matrix) using the same backend, physical push credentials and current native development build |

For comparative performance, record OS, build, hardware, data size and sample count. Use consistent datasets for cold/warm startup, inbox and history loading, send and replay latency, attachment throughput, idle CPU and memory. Record p50/p95 only with sufficient repetitions. Record package sizes and SHA-256 independently by architecture.
