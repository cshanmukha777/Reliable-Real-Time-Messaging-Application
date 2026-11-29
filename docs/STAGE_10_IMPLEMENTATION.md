# Stage 10 implementation

The starting base was `main` at `ebc85e487c841ace744c2f281e6529743998cbdd`, the merge of PR #9. GitHub reported all nine prerequisites merged. There were no tags in the checkout. The mobile rubric has six equally weighted criteria. A separate official desktop rubric was unavailable, so the desktop assessment uses the six engineering categories specified for Stage 10.

The desktop project pins Electron 45.5.0 and electron-builder 26.18.0. It reuses the protected Expo routes and client-side messaging implementation with an Electron shell, OS credential vault and account-scoped OPFS file adapter. The API model and MongoDB schema require no desktop-specific migration. Configure explicit API and private bucket origins when deploying.

| Implementation                                                                      | Evidence                                                                                                                        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Desktop window, app menu, tray, file dialogs and contextual keyboard accelerators   | `apps/desktop/src/main.ts`, `apps/mobile/src/messaging/desktop-layout.tsx`, `apps/mobile/src/notifications/desktop-runtime.tsx` |
| Renderer isolation, open/save validation, secure credential fallback and deep links | `apps/desktop/src/{main,preload,policy,vault}.ts`, `apps/desktop/test/security.test.cjs`                                        |
| Durable history, drafts, staging, outbox and replay                                 | `apps/mobile/src/{sqlite.ts,offline,realtime}`, shared migration and restart tests, CI desktop SQLite probe                     |
| macOS build and inspection                                                          | `.github/workflows/stage-10-desktop.yml`, `apps/desktop/scripts/inspect-mac.sh`                                                 |

The local workspace allowed CLI builds, Node tests, MongoDB and TCP loopback. Its Unix socket policy prevented Electron’s single-instance transport and GUI startup. No physical mobile devices, simulator/emulator, public staging service, APNs/FCM setup or Apple distribution credentials were available in this workspace. Desktop native GUI scenarios and packaged Mac install acceptance require the environments identified in the [test plan](TEST_PLAN.md#stage-10). See [test evidence](TEST_EVIDENCE.md#stage-10) for outcomes.
