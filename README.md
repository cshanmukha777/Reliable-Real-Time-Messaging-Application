<div align="center">
  <img src="apps/desktop/assets/icon.png" width="88" height="88" alt="ChatApp icon">
  <h1>Reliable Real-Time Messaging Application</h1>
  <p><strong>Real-time conversations that recover after a disconnect.</strong></p>
  <p>ChatApp saves drafts and outgoing messages on Android, iOS, and Electron. It retries sends without duplicating messages and catches up on missed events when the connection returns.</p>
  <p>
    <a href="https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/workflows/stage-2.yml"><img src="https://img.shields.io/github/actions/workflow/status/cshanmukha777/Reliable-Real-Time-Messaging-Application/stage-2.yml?branch=main&amp;style=flat&amp;label=Foundation%20CI" alt="Foundation CI on main"></a>
    <a href="https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/workflows/stage-10-desktop.yml"><img src="https://img.shields.io/github/actions/workflow/status/cshanmukha777/Reliable-Real-Time-Messaging-Application/stage-10-desktop.yml?branch=main&amp;style=flat&amp;label=Desktop%20CI" alt="Desktop CI on main"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-536471?style=flat" alt="MIT license"></a>
  </p>
  <p><a href="#showcase">Showcase</a> · <a href="#architecture">Architecture</a> · <a href="#quick-start">Quick start</a> · <a href="#downloads-and-builds">Downloads</a> · <a href="#documentation">Documentation</a></p>
  <p>
    <img src="docs/screenshots/stage-5/inbox.png" width="180" alt="Inbox with direct and group conversations">
    <img src="docs/screenshots/stage-5/direct-thread.png" width="180" alt="Direct thread with message bubbles and delivery status">
  </p>
  <sub>Inbox and direct messaging · Chromium mobile-layout harness with the real API</sub>
</div>

## Showcase

<details>
<summary>Group messaging, themes, and recovery</summary>

<p align="center">
  <img src="docs/screenshots/stage-5/group-thread.png" width="180" alt="Group conversation with three test accounts">
  <img src="docs/screenshots/stage-5/retry.png" width="180" alt="Client offers to retry after a send response was dropped">
  <br><sub>Group thread and interrupted send · Stage 5 browser harness with the real API</sub>
</p>
<p align="center">
  <img src="docs/screenshots/stage-3/03-conversation-light.jpg" width="180" alt="Conversation in the light theme">
  <img src="docs/screenshots/stage-3/04-conversation-dark.jpg" width="180" alt="Conversation in the dark theme">
  <br><sub>Light and dark themes · Stage 3 fixture-based design preview</sub>
</p>

[Attachment composer preview](docs/screenshots/stage-3/13-composer-upload.jpg) · [Reconnect and replay capture](docs/screenshots/stage-7/reconnect-replay.png) · [Capture methods](docs/TEST_EVIDENCE.md)

</details>

<details>
<summary>Electron desktop capture</summary>

<p align="center">
  <img src="docs/screenshots/stage-10/linux-sign-in.png" width="680" alt="ChatApp sign-in screen in a running Electron window">
  <br><sub>Production renderer in an unpackaged Electron window · Ubuntu 24.04 under Xvfb</sub>
</p>

[Desktop capture provenance](docs/screenshots/stage-10/README.md) · [Authenticated desktop demo](docs/DEMONSTRATION_GUIDE.md#desktop-evaluation)

</details>

## Features

A send can time out after the server has saved the message. ChatApp retains the message ID across retries so the server can return the original record, and shows when outgoing work is queued or needs attention. Recipients can recover missed updates after a disconnect.

| Area             | Implemented behavior                                                                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Messaging        | Direct and group threads, inbox and message search, typing, multi-session presence, delivery and read receipts, image and document attachments                    |
| Offline recovery | Account-scoped SQLite outbox and drafts, automatic retry with backoff, manual retry, staged attachment recovery, and event replay                                 |
| Security         | Argon2 password hashing, JWT access tokens, refresh-token rotation, session revocation, conversation membership checks, and signed grants for private attachments |
| Desktop          | Conversation sidebar, native menu and tray, keyboard commands, system file dialogs, sandboxed IPC, and optional local OS alerts                                   |
| Mobile           | Expo Router, SecureStore, native file pickers, app lifecycle handling, push enrollment, and notification routing                                                  |

## Architecture

```mermaid
flowchart TD
  Mobile["Expo mobile app"] --> NativeDB["Native SQLite"]
  subgraph Desktop["Electron desktop"]
    Renderer["Expo Router renderer"] --> Bridge["Sandboxed preload"]
    Bridge -->|"Validated IPC"| Main["Electron main"]
    Renderer --> WebDB["SQLite WASM in Chromium OPFS"]
    Main --> Alerts["Desktop OS alerts"]
  end
  Mobile -->|"REST and Socket.IO"| API["NestJS API"]
  Renderer -->|"REST and Socket.IO"| API
  API --> Auth["Session and membership checks"]
  API --> Prisma["Prisma"]
  Prisma --> Mongo["MongoDB replica set"]
  Mongo --- Events["Durable event log"]
  API --> Storage["Private S3-compatible storage"]
  Mobile -->|"Signed transfers"| Storage
  Renderer -->|"Signed transfers"| Storage
  API --> Push["Expo push service"]
  Push -->|"Via APNs or FCM"| Mobile
```

The desktop renderer connects directly to the API and uses named preload capabilities for OS operations. The main process encrypts stored refresh credentials through the OS when available. Mobile uses Expo SecureStore. The API checks membership before issuing time-limited grants for private objects. See [desktop architecture](docs/DESKTOP_ARCHITECTURE.md), [IPC contracts](docs/IPC_CONTRACTS.md), and [push architecture](docs/PUSH_NOTIFICATION_ARCHITECTURE.md).

### Reliable delivery

The outbox persists a client-generated message ID before sending. MongoDB enforces uniqueness on `(senderId, clientMessageId)`. Server transactions persist messaging changes and their durable events together. Socket.IO signals new activity. On reconnect the client reads authorized event pages after its saved cursor and commits the projection and cursor together in SQLite. A stale cursor can trigger snapshot recovery.

```mermaid
sequenceDiagram
  participant C as Client and outbox
  participant A as NestJS API
  participant D as MongoDB replica set
  C->>C: Save queued message and client ID
  C->>A: Send with stable ID
  A->>D: Commit message and durable events
  A--xC: Response lost during disconnect
  C->>A: Retry with the same ID
  A->>D: Find message by sender and client ID
  A-->>C: Return canonical message
  C->>C: Reconcile local entry
  C->>A: Replay after saved cursor
  A-->>C: Return authorized event page
  C->>C: Commit projection and cursor
```

```mermaid
stateDiagram-v2
  [*] --> Queued
  Queued --> Sending: Worker leases job
  Sending --> Queued: Retryable interruption
  Sending --> Failed: Needs attention
  Failed --> Queued: Retry recoverable job
  Sending --> Sent: Server acknowledgement
  Sent --> Delivered: Recipient persists message
  Delivered --> Read: Recipient reads eligible message
```

Attachment jobs validate the staged bytes before resuming. A missing or invalid staged file can require choosing it again. See [offline design](docs/STAGE_6_OFFLINE_RELIABILITY.md), [event retention](docs/EVENT_REPLAY_AND_RETENTION.md), and [receipt semantics](docs/RECEIPT_SEMANTICS.md).

### Technology stack

| Responsibility           | Technology                                                                | Role                                                                      |
| ------------------------ | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Mobile and shared UI     | React Native 0.88.1, Expo SDK 58, Expo Router, TypeScript 5.9             | Shared screens, typed contracts, native navigation                        |
| Desktop                  | Electron 45.5, React Native Web, electron-builder 26                      | Shared renderer, native capabilities, architecture-specific DMGs          |
| Backend                  | Node.js 24, NestJS 11, Zod                                                | Modular HTTP and socket services with shared schemas                      |
| Data                     | MongoDB 7 replica set locally, Prisma 6.19                                | Transactions, durable events, uniqueness constraints                      |
| Real-time                | Socket.IO 4.8 and REST                                                    | Live signals and authorized replay                                        |
| Client persistence       | Expo SQLite, SQLite WASM and OPFS on desktop, AsyncStorage                | Account cache, outbox, replay cursors, and mobile preferences             |
| Credentials              | Argon2, JWT, SecureStore, Electron safeStorage                            | Password hashing, access authorization, and protected refresh credentials |
| Files and notifications  | AWS S3 SDK, VersityGW locally, Expo Notifications, Electron notifications | Private file transfers and platform alerts                                |
| Testing and distribution | Node test runner, GitHub Actions, Gitleaks, Expo export, electron-builder | Automated checks, bundle exports, and evaluation packages                 |

## Platform support

| Capability                     | Android                                                  | iOS                                                      | Desktop                                                                                         |
| ------------------------------ | -------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Messaging and restart recovery | Implemented. Shared logic and API tested.                | Implemented. Shared logic and API tested.                | Verified with real Electron and MongoDB on Linux CI.                                            |
| Attachments                    | Implemented. Native flow pending.                        | Implemented. Native flow pending.                        | Implemented. Manual file-dialog acceptance pending.                                             |
| Notifications                  | Push integration implemented. Physical delivery pending. | Push integration implemented. Physical delivery pending. | Local alerts implemented. Interactive OS acceptance pending.                                    |
| Installation                   | JS bundle verified. Native installation pending.         | JS bundle verified. Native installation pending.         | Apple Silicon and Intel DMGs built and launch-checked in CI. Downloaded-app acceptance pending. |

## Quick start

Install Git, nvm, OpenSSL, and Docker with Compose v2. The repository pins **Node 24.22.3** and **npm 11.19.1**.

```bash
git clone https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application.git
cd Reliable-Real-Time-Messaging-Application
nvm install
npm install --global npm@11.19.1
npm ci
cp .env.example .env
printf '\nAUTH_SIGNING_KEY=%s\n' "$(openssl rand -hex 32)" >> .env
cp apps/mobile/.env.example apps/mobile/.env.local
docker compose -f infrastructure/mongodb/compose.yml up -d mongo
docker compose -f infrastructure/mongodb/compose.yml run --rm mongo-init
npm run prisma:generate
npm run db:push
npm run db:messaging
```

**Private attachments.** In the ignored root `.env` set `S3_ENDPOINT=http://127.0.0.1:9000` and `S3_BUCKET=chatapp-local`. Generate separate `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` values with `openssl rand -hex 12` and `openssl rand -hex 24`. If clients use a different storage address, set `S3_PUBLIC_ENDPOINT` to their reachable origin. See [private bucket setup](docs/STAGE_5_IMPLEMENTATION.md) and [desktop bucket CORS](docs/USER_GUIDE.md#connect-a-backend).

```bash
# Run these two commands if you configured attachment storage:
docker compose -f infrastructure/mongodb/compose.yml --profile attachments up -d objects
npm run storage:local
```

```bash
npm run dev:api
# In a second terminal:
curl -fsS http://127.0.0.1:3000/v1/health/ready
```

**Mobile.** Set `EXPO_PUBLIC_API_BASE_URL` in `apps/mobile/.env.local`. For local HTTP development, set `EXPO_PUBLIC_ALLOW_LOCAL_HTTP=true` before building. Use Android Studio for Android and macOS with Xcode for iOS. See [device-specific API addresses](docs/LOCAL_DEVELOPMENT.md#mobile-development).

```bash
npm run build:contracts
cd apps/mobile
# Choose the command for your platform:
npx --no-install expo run:android
npx --no-install expo run:ios
# For an already installed development build:
npx --no-install expo start --dev-client
```

**Electron.** Set `CORS_ORIGINS=https://chatapp.invalid` in the API environment and restart the API. From the repository root:

```bash
export EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:3000
export CHATAPP_DESKTOP_ALLOW_LOOPBACK=1
export CHATAPP_DESKTOP_SERVICE_ORIGINS=http://127.0.0.1:9000
npm run build -w @chatapp/desktop
npm run start -w @chatapp/desktop
```

[Local development](docs/LOCAL_DEVELOPMENT.md) · [Environment variables](docs/ENVIRONMENT.md) · [Replica-set setup](docs/DATABASE_SETUP.md)

## Downloads and builds

GitHub Actions built **ChatApp 0.2.0** evaluation installers on [`666ac99`](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/commit/666ac9906b03198509e355c7d4bcdf8a7a9ad7d6). Both target the hosted capstone demo. GitHub sign-in is required for downloading Actions artifacts. The workflow retains them for 14 days. If a link has expired, check the [latest successful desktop workflow run](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/workflows/stage-10-desktop.yml?query=branch%3Amain+is%3Asuccess) or rebuild locally.

| Target              | Evaluation artifact                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| macOS Apple Silicon | [arm64 DMG and verification files](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/runs/46226449779/artifacts/15295728153) |
| macOS Intel         | [x64 DMG and verification files](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/runs/46226449779/artifacts/15296372098)   |

Extract the archive and run `shasum -a 256 -c SHA256SUMS.txt` beside the DMG. Mount it and copy **Reliable Real-Time Messaging.app** to Applications. These evaluation builds use ad hoc signing and are unnotarized. There are no published [GitHub Releases](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/releases), universal DMGs, or mobile installers. See the [release guide](docs/RELEASE_GUIDE.md) for local rebuilding and signing.

## Repository layout

```text
apps/
  mobile/                Expo screens, renderer, offline storage, platform adapters
  desktop/               Electron main, preload, IPC tests, packaging
  api/                   NestJS services, Prisma schema, integration tests
packages/contracts/      Shared request, response, and event schemas
infrastructure/mongodb/  Local replica set and private object storage
docs/                    Architecture, verification, and screenshots
.github/workflows/       Foundation and desktop CI
```

## Verification

The [foundation run](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/runs/46226449760) and [desktop run](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/runs/46226449779) passed for `666ac99`. Desktop CI drove a real Electron window through MongoDB-backed messaging and offline restart on Linux, inspected and launched both macOS packages, and scanned the renderer for secrets. A separate [hosted macOS acceptance run](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/actions/runs/46226078343) passed on the demo acceptance branch.

```bash
npm run lint
npm run typecheck
npm test
npm run test:api
npm run test -w @chatapp/desktop
EXPO_PUBLIC_API_BASE_URL=https://api.example.com npm run export:android -w @chatapp/mobile
EXPO_PUBLIC_API_BASE_URL=https://api.example.com npm run export:ios -w @chatapp/mobile
npm run check:security
# With isolated integration services configured:
npm run test:db
```

The [test evidence](docs/TEST_EVIDENCE.md) covers HTTP, MongoDB and Socket.IO integration, duplicate prevention, offline recovery, and desktop IPC checks. See [integration setup](docs/DATABASE_SETUP.md#isolated-integration-tests) and [quality gates](docs/QUALITY_GATES.md).

### Known verification gaps

- Android and iOS installation, native interaction, and physical push delivery still need [device evidence](docs/NATIVE_DEVICE_TEST_MATRIX.md).
- macOS packaging and automated launch checks have passed. Manual Gatekeeper, file dialog and OS alert acceptance, Developer ID signing, and notarization remain open.
- [Performance evidence](docs/PERFORMANCE_REPORT.md) covers controlled test environments. Production load and latency are unmeasured.

## Development roadmap

All ten implementation stages are merged into `main`.

| Stage | Implementation evidence                                           | Merge                                                                                    |
| ----- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1     | [Architecture and planning](docs/ADR/0001-system-architecture.md) | [#1](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/1)   |
| 2     | [Project foundation](docs/STAGE_2_IMPLEMENTATION.md)              | [#2](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/2)   |
| 3     | [UI and design system](docs/STAGE_3_IMPLEMENTATION.md)            | [#3](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/3)   |
| 4     | [Authentication and security](docs/STAGE_4_IMPLEMENTATION.md)     | [#4](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/4)   |
| 5     | [Core messaging](docs/STAGE_5_IMPLEMENTATION.md)                  | [#5](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/5)   |
| 6     | [Offline reliability](docs/STAGE_6_OFFLINE_RELIABILITY.md)        | [#6](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/6)   |
| 7     | [Real-time communication](docs/STAGE_7_IMPLEMENTATION.md)         | [#7](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/7)   |
| 8     | [Native mobile capabilities](docs/STAGE_8_NATIVE_MOBILE.md)       | [#8](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/8)   |
| 9     | [Final mobile hardening](docs/STAGE_9_FINAL_AUDIT.md)             | [#9](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/9)   |
| 10    | [Electron and release readiness](docs/STAGE_10_IMPLEMENTATION.md) | [#10](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pull/10) |

## Documentation

| Topic         | Where to look                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| System design | [Architecture](docs/ARCHITECTURE.md) for service boundaries, [real-time architecture](docs/REALTIME_ARCHITECTURE.md) for socket and replay paths             |
| Design system | [Tokens and patterns](docs/DESIGN_SYSTEM.md) and the [component catalog](docs/UI_COMPONENT_CATALOG.md)                                                       |
| Desktop       | [Process architecture](docs/DESKTOP_ARCHITECTURE.md) and [IPC contracts](docs/IPC_CONTRACTS.md)                                                              |
| Security      | [Auth review](docs/AUTH_SECURITY_REVIEW.md), [socket controls](docs/SOCKET_SECURITY.md), and [desktop security](docs/DESKTOP_SECURITY.md)                    |
| Quality       | [Test plan](docs/TEST_PLAN.md), [test results](docs/TEST_EVIDENCE.md), [performance](docs/PERFORMANCE_REPORT.md), and [bug-fix history](docs/BUG_FIX_LOG.md) |
| Operation     | [Desktop user guide](docs/USER_GUIDE.md), [staging deployment](docs/STAGING_DEPLOYMENT.md), and [release guide](docs/RELEASE_GUIDE.md)                       |

### Evaluation and demonstration

Start with [assessment traceability](docs/ASSESSMENT_TRACEABILITY.md) to map rubric items to source and tests. Follow the [demonstration guide](docs/DEMONSTRATION_GUIDE.md) for recovery and desktop scenarios. See the [architecture diagrams](#architecture), [test evidence](docs/TEST_EVIDENCE.md), [engineering reflection](docs/AI_USAGE_AND_REFLECTION.md), and [known verification gaps](#known-verification-gaps).

---

[MIT license](LICENSE) · [Issues](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/issues) · [Pull requests](https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application/pulls)

ChatApp was built as a capstone to demonstrate recoverable messaging across mobile and desktop.
