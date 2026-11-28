# Staging deployment

Staging is **pending**: no cloud account, domain, MongoDB service, private object store, EAS project or provider credentials were supplied. Do not deploy using local or placeholder secrets.

Required deployment configuration: Node/npm versions from the root pins, HTTPS origin, MongoDB replica set connection string, server-side `AUTH_SIGNING_KEY`, private S3-compatible endpoint/credentials, optional server-only `EXPO_ACCESS_TOKEN`, and EAS project/APNs/FCM configuration. Mobile receives only the public EAS project ID and HTTPS API origin. Restrict CORS to actual trusted origins, keep object buckets private, enable TLS, redact logs, and configure health/readiness probes.

Before enabling traffic: deploy API, verify `/v1/health/live` and `/v1/health/ready`, create at least two isolated test accounts, run messaging/auth/realtime and push-device tests, verify opt-out and removal, send a provider test notification to a physical device, check no content appears in payload or logs, then disable test accounts and inspect data retention. Record deployment commit, device/build and actual provider receipts in the Stage 8 test evidence.
