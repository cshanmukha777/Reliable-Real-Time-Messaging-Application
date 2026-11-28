# Staging deployment

Staging is **pending**: no cloud account, domain, MongoDB service, private object store, EAS project or provider credentials were supplied. Do not deploy using local or placeholder secrets.

Required deployment configuration: Node/npm versions from the root pins, HTTPS origin, MongoDB replica set connection string, server-side `AUTH_SIGNING_KEY`, private S3-compatible endpoint/credentials, optional server-only `EXPO_ACCESS_TOKEN`, and EAS project/APNs/FCM configuration. Mobile receives only the public EAS project ID and HTTPS API origin. Restrict CORS to actual trusted origins, keep object buckets private, enable TLS, redact logs, and configure health/readiness probes.

Before enabling traffic: deploy API, verify `/v1/health/live` and `/v1/health/ready`, create at least two isolated test accounts, run messaging/auth/realtime and push-device tests, verify opt-out and removal, send a provider test notification to a physical device, check no content appears in payload or logs, then disable test accounts and inspect data retention. Record deployment commit, device/build and actual provider receipts in the Stage 8 test evidence.

## Stage 9 physical push checklist

1. Apply the additive Prisma schema on staging and run the existing index checks. Confirm health on TLS and use a private bucket. Existing push devices re-register on foreground to establish session binding.
2. Link the Expo project to the iOS and Android identifiers in `apps/mobile/app.json`. Provision APNs and FCM credentials through EAS. Set `EXPO_PUBLIC_EAS_PROJECT_ID` and the staging HTTPS API origin before creating the development builds. Keep provider access, signing keys and storage secrets on the appropriate server or signing service.
3. Install builds on physical iOS and Android phones. Use two test accounts, opt in from Notifications, and confirm server registration is associated with the intended session without logging its token.
4. Send a message from the second account. Confirm ticket and receipt, capture the actual generic alert, and tap it in foreground, background and after termination. Repeat for a muted chat, an active chat, expired or revoked authorization, and a message deleted before the tap.
5. Deny and later restore OS permission, sign out and switch accounts, and verify a second registered device behaves correctly. Record each result using the [Stage 9 matrix](TEST_PLAN.md#stage-9-native-device-matrix).

## Desktop origin

Add `https://chatapp.invalid` to the explicit API `CORS_ORIGINS` and private bucket CORS policy when deploying for Electron. Use the staging HTTPS API and public signed-object origin in the desktop build. Keep the MongoDB replica set and backing objects private. Use the [desktop user guide](USER_GUIDE.md) and [macOS release guide](RELEASE_GUIDE.md) for build settings and deployment verification.
