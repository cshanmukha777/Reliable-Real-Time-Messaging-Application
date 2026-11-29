# Desktop IPC contracts

`apps/desktop/src/bridge.ts` is the typed interface, `preload.ts` owns the fixed channel mapping, and `main.ts` registers the corresponding handlers. Requests return `{ ok: true, value }` or `{ ok: false, error }` internally. Preload converts safe error results to rejected promises.

| Call              | Accepted arguments                                                            | Result and scope                                                                |
| ----------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `info`            | None                                                                          | Version, platform, secure-store and notification availability                   |
| `readCredential`  | None                                                                          | Current validated refresh record or null for the desktop profile                |
| `writeCredential` | Serialized refresh record under 4 KiB, valid ID, token and allowed API origin | OS encryption or process memory                                                 |
| `clearCredential` | None                                                                          | Clears profile credential and resets active account controls                    |
| `setScope`        | SHA-256 account/backend digest or null                                        | Fences dialogs, alerts and notification navigation                              |
| `pick`            | Boolean limiting dialog to images                                             | User-selected bounded bytes and validated MIME/name, or null                    |
| `save`            | Bounded bytes and validated MIME/name                                         | User-approved save with same-directory temporary file, or false on cancellation |
| `setPresence`     | Known connection state, unread boolean                                        | Updates tray during active account scope                                        |
| `notify`          | Current account digest, conversation and message object IDs                   | Generic, deduplicated OS alert if supported                                     |
| `onAction`        | Listener                                                                      | Fixed menu or lifecycle event, plus unsubscribe                                 |
| `onDestination`   | Listener                                                                      | Validated conversation ID with optional alert scope, plus unsubscribe           |

Every request is checked against the owned window's main frame, reserved renderer origin and expected argument count. The account digest fences operations crossing async UI interactions. The authenticated API separately enforces membership, message deletion ownership and attachment access. IPC exposes narrow capabilities and uses no raw channel names, SQL, filesystem paths or Node interfaces in page context.
