# Reliable Real-Time Messaging Application

ChatApp addresses uncertain message and attachment outcomes on slow or interrupted networks. The interface exposes transient send states and keeps failed drafts and operations available for recovery. Stable operation identifiers and atomic server writes prevent a retry from creating another canonical message. Socket.IO advertises changes and authenticated REST replay fills durable gaps. The shared NestJS service uses a MongoDB replica set and private signed object access.

| Capability                                                                             | iOS and Android                               | Electron desktop                                                              |
| -------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| Registration, session rotation, profile and account isolation                          | Expo SecureStore and shared session manager   | Electron OS credential vault and shared session manager                       |
| Direct and group chat, user discovery, membership controls, search and sender deletion | Expo screens                                  | Shared screens with conversation sidebar                                      |
| History, draft recovery, outgoing queue, stable idempotent retries                     | Native Expo SQLite and staged files           | Expo SQLite WebAssembly and private Chromium storage                          |
| Live delivery, read receipts, typing and presence                                      | Authenticated REST and Socket.IO              | Same contracts and clients                                                    |
| Attachment selection, previews, private upload and download                            | Native picker and share flow                  | Native open/save dialog and private OPFS staging                              |
| Optional notifications and conversation mute                                           | Expo push and authorized conversation routing | Content-free Electron alert while running and authorized conversation routing |
| Platform controls                                                                      | Mobile navigation and gestures                | App menu, tray, window restoration and app-scoped shortcuts                   |
| Distribution                                                                           | Native build instructions and bundle exports  | Separate arm64 and x64 evaluation DMG CI jobs                                 |

The table describes implemented paths. See [assessment traceability](ASSESSMENT_TRACEABILITY.md) for the verification status of each criterion. Existing replica-set and realtime service tests exercise the authoritative messaging semantics. The desktop acceptance sequence covers behaviors that require the running desktop app, and the mobile matrix covers device-only behavior.

## Evaluation handoff

- [Shared architecture](ARCHITECTURE.md) and [Electron architecture](DESKTOP_ARCHITECTURE.md)
- [Test plan](TEST_PLAN.md), [results](TEST_EVIDENCE.md), [performance measurements](PERFORMANCE_REPORT.md), and [bug fixes](BUG_FIX_LOG.md)
- [Operational and backup evidence](BACKUP_AND_RESTORE.md) and [staging prerequisites](STAGING_DEPLOYMENT.md)
- [User guide](USER_GUIDE.md), [release guide](RELEASE_GUIDE.md), and [evaluator demonstration](DEMONSTRATION_GUIDE.md#desktop-evaluation)
- [AI assistance and engineering reflection](AI_USAGE_AND_REFLECTION.md)

The macOS workflow's output and inspection logs come from its target architecture runners. Developer ID signing, notarization, hosted staging and final physical-device acceptance are required before a public production rollout. No academic result is claimed by the engineering audit.
