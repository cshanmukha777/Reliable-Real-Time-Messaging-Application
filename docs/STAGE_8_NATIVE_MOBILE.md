# Stage 8 — native mobile and notifications

## Scope and current result

Stage 8 extends the Stage 7 durable account-event stream. A canonical message and the recipient's `PushDispatch` row are written in the same MongoDB transaction. A separate worker rechecks membership, membership history visibility, message tombstone, notification preference, mute preference, and the recipient's active conversation before contacting Expo Push. Payloads contain only opaque IDs and generic wording. Push-provider failure does not undo a message commit.

The mobile client has an explanatory notification settings screen, explicit opt-in, native permission/settings status, a stable non-sensitive installation identifier, Expo token registration, foreground token refresh, sign-out cleanup, foreground notification suppression for the viewed thread, and authenticated notification-tap routing. The existing SQLite outbox and durable attachment staging remain authoritative. Photo selection adds a rationale before opening the OS photo picker; documents continue through the native document picker and Stage 6 staging.

Automated verification recorded on this branch: Prisma generation/schema validation; API build and TypeScript checks; `npm test` (63/63 passed); `npm run test:api` (3/3 passed); lint, formatting, and mobile secret/template scan passed; Expo Doctor (19/19 checks); Router configuration check; Android/iOS bundle exports. Expo catalog validation reports current packages in offline mode but warns the check is unreliable; Expo Doctor's dependency-version subcheck was skipped as in the existing CI job. This Linux workspace has no `xcodebuild`, Android SDK/emulator, Docker, or MongoDB executable; native installs, real push delivery, replica-set integration, staging, backups and device performance are not claimed as verified. `npm audit --json` did not return through the configured proxy.

## Implemented files

- API: `apps/api/src/notifications/notifications.controller.ts`, `notifications.service.ts`, `policy.ts`; durable event integration in `apps/api/src/realtime/events.ts`; viewed-thread detection in `gateway.ts`.
- Database: push devices, user and conversation preferences, dispatch jobs, and per-device provider receipts in `apps/api/prisma/schema.prisma`.
- Mobile: `app/notifications.tsx`, `src/notifications/`, notification runtime in `app/_layout.tsx`, settings link, and photo-picker explanation in `src/messaging/native-files.ts`.
- Shared validation: `packages/contracts/src/notifications.ts`.

## Endpoints

All endpoints are `/v1`, require the existing access-token guard, validate strict request bodies, and return no token or message content:

| Method | Route                                        | Purpose                                                      |
| ------ | -------------------------------------------- | ------------------------------------------------------------ |
| PUT    | `/notifications/devices`                     | Upsert the active account's native installation token        |
| DELETE | `/notifications/devices/:installationId`     | Remove this account's installation token on sign-out/disable |
| GET    | `/notifications/preferences`                 | Read opt-in state (defaults off)                             |
| PUT    | `/notifications/preferences`                 | Update global push opt-in                                    |
| PUT    | `/conversations/:id/notification-preference` | Mute/unmute as an active member                              |

## Known limitations and release blockers

- No EAS project ID, APNs/FCM credentials, Expo access token, distribution build, test account or staging host was provided. The app reads `EXPO_PUBLIC_EAS_PROJECT_ID`; the API reads optional server-only `EXPO_ACCESS_TOKEN`. Real APNs/FCM delivery is pending these deployment prerequisites.
- Provider tickets are recorded and Expo receipts are checked after the provider's documented delay; invalid-device receipts disable their token. Expo and the network remain at-least-once/best-effort, so exact once delivery cannot be promised. Stable collapse/tag identifiers and local foreground dedupe reduce duplicates.
- A tap opens the authorized conversation after fetching it through the active session. Scrolling to the exact message is not yet implemented; a tap while that same thread is already visible is consumed without a duplicate route.
- The notification settings UI has global opt-in, but the per-conversation mute endpoint has no user-facing control yet.
- Camera capture is not offered. Photo selection uses the system picker; broad library permission is not requested unnecessarily. Document access is scoped by the OS picker.
- Stage 6 durable file staging already exists; Stage 8 preserves it rather than creating a second staging mechanism. Native persistence on real iOS/Android and interrupted device uploads remain pending device evidence.
- Existing lifecycle suspend/resume behavior remains under Stage 7; this change adds foreground push token reconciliation. Full real-device background/terminated matrices remain pending.

## Verification status

See [test evidence](TEST_EVIDENCE.md#stage-8-native-mobile), [native test matrix](NATIVE_DEVICE_TEST_MATRIX.md), and [assessment traceability](ASSESSMENT_TRACEABILITY.md). No screenshots were captured in this environment; `docs/screenshots/stage-8/` is reserved for real device evidence.
