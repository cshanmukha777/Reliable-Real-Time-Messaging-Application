# Push notification architecture

```mermaid
flowchart TD
  Message["Message transaction"] --> Event["Durable account event"]
  Event --> Job["Unique recipient dispatch job"]
  Job --> Gate["Membership, mute, visibility, active-thread checks"]
  Gate --> Device["Registered Expo device token"]
  Device --> Expo["Expo push provider"]
  Expo --> OS["iOS or Android notification"]
  OS --> Tap["Tap handler validates opaque target"]
  Tap --> API["Authenticated conversation fetch"]
  API --> Screen["Authorized thread route"]
```

`appendChange` writes each account-stream event and, only when the recipient opted in and did not mute that conversation at event time, a `PushDispatch` row in the same MongoDB transaction. A unique `(eventId, recipientId)` index prevents duplicate logical jobs. The worker leases jobs with an atomic update, checks the current active membership and `visibleFrom` boundary, ignores deleted messages, rechecks notification/mute preferences, suppresses the currently watched room, and then sends a generic title/body plus event, conversation, and optional message IDs. The sender is excluded when account events are persisted.

The Expo push token is bound to the current account and stable installation UUID. Registering the same token moves it from any prior account/install association inside a transaction. Sign-out attempts an authenticated device delete before session revocation and local credential clearing. Token errors `DeviceNotRegistered` disable the device. Provider tickets are stored per dispatch/device and receipts are polled after 15 minutes; bad-token receipts disable the token.

Dispatch records are durable and retry with exponential delay, capped at 12 attempts before entering a terminal `FAILED` state. A provider response can be lost after acceptance, so Expo cannot supply an exactly-once guarantee. Stable event IDs are used as collapse/tag keys; foreground event IDs are deduplicated in memory and already-viewed conversations suppress the banner. These are mitigations, not a guarantee against every duplicate OS alert.

Server push delivery is separate from canonical message commit: provider errors never change message transaction success. Logs contain only generic worker status; they exclude tokens, signed URLs, user content and provider response bodies. The optional `EXPO_ACCESS_TOKEN` is server-only. Payload privacy is deliberate: no sender name, body, filename or attachment URL is included.

## Preference endpoints

Authenticated operations are documented in [API messaging contracts](API_MESSAGING_CONTRACTS.md). Global notifications default to off. The conversation mute endpoint requires an active membership. Current UI exposes global enable/disable; per-conversation mute UI remains a limitation.

## Provider semantics

An Expo ticket means the provider accepted a request, not that the device displayed it. Expo/APNs/FCM delivery is best-effort and may be delayed, dropped, coalesced or duplicated. In-app realtime event replay remains canonical and push does not replace it.
