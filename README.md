# ChatApp

ChatApp is a university capstone for reliable messaging on iOS, Android, and desktop. The workspace contains an Expo Router messaging design and developer preview, persistent native settings, real native authentication and direct and group messaging, a NestJS API, shared TypeScript contracts, and a local MongoDB replica set.

ChatApp addresses messages and attachments that can hang or fail on unreliable networks. The app shows the current send state, persists drafts and queued work, and retries with a stable message identity. Live updates coexist with durable replay after disconnects.

```mermaid
flowchart LR
  Mobile["Expo on iOS and Android"] -->|"REST and Socket.IO"| API["NestJS"]
  Desktop["Expo renderer in Electron"] -->|"REST and Socket.IO"| API
  API --> DB["MongoDB replica set"]
  API --> Files["Private object storage"]
```

## Quick start

Use Node **24.22.3**, npm **11.19.1**, and Docker with Compose v2. Follow the [device setup](docs/LOCAL_DEVELOPMENT.md#mobile-development) to choose an API address your simulator or phone can reach.

```bash
nvm use
npm install --global npm@11.19.1
npm ci
cp .env.example .env
printf "\nAUTH_SIGNING_KEY=%s\n" "$(openssl rand -hex 32)" >> .env
cp apps/mobile/.env.example apps/mobile/.env.local
docker compose -f infrastructure/mongodb/compose.yml up -d mongo
docker compose -f infrastructure/mongodb/compose.yml run --rm mongo-init
npm run prisma:generate
npm run db:push
npm run db:messaging
npm run dev:api
```

In another terminal, after setting the mobile API address, run `npm run dev:mobile`. The API responds at `/v1/health`, `/v1/health/live`, and `/v1/health/ready`.

## Documentation

- [Local development, device setup and testing](docs/LOCAL_DEVELOPMENT.md)
- [Environment configuration](docs/ENVIRONMENT.md)
- [MongoDB replica-set setup](docs/DATABASE_SETUP.md)
- [Stage 2 implementation and verification](docs/STAGE_2_IMPLEMENTATION.md)
- [Stage 3 design preview and screenshots](docs/STAGE_3_IMPLEMENTATION.md)
- [Stage 4 authentication and verification](docs/STAGE_4_IMPLEMENTATION.md)
- [Stage 5 messaging and private attachment setup](docs/STAGE_5_IMPLEMENTATION.md)
- [Stage 6 offline cache, outbox and recovery](docs/STAGE_6_OFFLINE_RELIABILITY.md)
- [Final mobile audit](docs/STAGE_9_FINAL_AUDIT.md), [rubric traceability](docs/ASSESSMENT_TRACEABILITY.md#stage-9-final-mobile-rubric), and [evaluation demo](docs/DEMONSTRATION_GUIDE.md#stage-9-evaluation-sequence)
- [Architecture](docs/ARCHITECTURE.md), [ADR](docs/ADR/0001-system-architecture.md), and [implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Baseline audit](docs/PROJECT_AUDIT.md), [feature matrix](docs/FEATURE_MATRIX.md), and [quality gates](docs/QUALITY_GATES.md)

The [legacy Supabase SQL](supabase/schema.sql) remains available for migration review.

## Desktop application

The Electron application uses the same API and message lifecycle as the mobile clients. It adds a conversation sidebar, native menu and tray, keyboard commands, system file dialogs, and optional local notifications.

```bash
export EXPO_PUBLIC_API_BASE_URL=https://api.example.com
npm run build -w @chatapp/desktop
npm run start -w @chatapp/desktop
```

Set the API origin to your deployed endpoint. The example origin loads the UI for inspection. For an actual loopback deployment, follow the [desktop setup](docs/USER_GUIDE.md). Configure the API and private bucket first.

| Area                                                             | Location             |
| ---------------------------------------------------------------- | -------------------- |
| Expo Router screens, mobile adapters and desktop renderer        | `apps/mobile`        |
| NestJS REST and Socket.IO API, Prisma, private object storage    | `apps/api`           |
| Electron main process, preload, desktop CI and packaging scripts | `apps/desktop`       |
| Shared API schemas and TypeScript contracts                      | `packages/contracts` |

```bash
npm run lint
npm run typecheck
npm test
npm run test:api
npm run test:db
npm run test -w @chatapp/desktop
```

Run real-service tests with the [replica-set and private storage setup](docs/LOCAL_DEVELOPMENT.md). See the [desktop architecture diagrams](docs/DESKTOP_ARCHITECTURE.md), [IPC contracts](docs/IPC_CONTRACTS.md), [security review](docs/DESKTOP_SECURITY.md), [test evidence](docs/TEST_EVIDENCE.md#stage-10), [desktop demo](docs/DEMONSTRATION_GUIDE.md#desktop-evaluation), and [final project report](docs/FINAL_PROJECT_REPORT.md). The [release guide](docs/RELEASE_GUIDE.md) covers the architecture-specific DMG, checksum, installation and signing checks. See the [desktop screenshot and capture notes](docs/screenshots/stage-10). The Linux Electron CI job also captures its SQLite settings probe. Existing mobile design screenshots are linked above.

MIT. See [LICENSE](LICENSE).
