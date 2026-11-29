# Desktop architecture

Electron hosts the existing Expo Router screens under the secure, reserved `https://chatapp.invalid` origin. The per-session HTTPS handler serves packaged assets and an allowlist of SPA routes from ASAR. Requests to configured services use Chromium fetch or WebSocket. The desktop export activates desktop UI and adapter paths only when Metro targets web and the desktop build flag is present. The ordinary web preview retains its previous role.

Electron was selected for native menus, file dialogs, tray controls and packaging while keeping React Native Web and the native mobile UI from one source. A separate desktop frontend would have needed a second copy of messaging and synchronization logic. Expo FileSystem, SecureStore, push enrollment, and system pickers are replaced through desktop web adapters. No native SQLite addon or privileged SQL bridge is required.

```mermaid
flowchart LR
  Main["Electron main"] -->|"contextBridge"| Preload["Sandboxed preload"]
  Preload --> Renderer["Expo Router renderer"]
  Renderer --> Worker["Expo SQLite worker"]
  Renderer --> API["NestJS API"]
```

```mermaid
sequenceDiagram
  participant R as Renderer
  participant P as Preload
  participant M as Main
  R->>P: Named capability with typed arguments
  P->>M: Fixed invoke channel
  M->>M: Verify owner, top frame, origin and payload
  M-->>P: Safe result or error
  P-->>R: Typed value or safe error
```

```mermaid
sequenceDiagram
  participant R as Session manager
  participant A as NestJS authentication
  participant M as Credential vault
  R->>A: Sign in or rotate refresh token
  A-->>R: Access and refresh credentials
  R->>M: Replace validated refresh record
  M->>M: Encrypt with OS storage and atomically replace
  M-->>R: Completion
```

If the OS secure store is unavailable, Electron holds the refresh record in process memory. The renderer uses the existing session manager. Sign-out clears the desktop credential. On logout or account/backend switching, the account layout unmounts and its workers stop. The existing profile snapshot enables offline restoration for the account associated with a valid stored record.

```mermaid
flowchart TD
  Draft["Draft or staged attachment"] --> DB["Account-scoped SQLite"]
  DB --> Queue["Transactional enqueue and stable UUID"]
  Queue --> Lease["Worker lease and send"]
  Lease -->|Interrupted| Queue
  Lease -->|REST acknowledgement| Reconcile["Canonical message reconciliation"]
```

Expo SQLite compiles to WebAssembly and stores persistent files in Chromium origin-private storage within Electron's user data directory. The secure origin and cross-origin isolation headers allow the worker to load there. The desktop filename encodes the same SHA-256 account hash in base64url to fit the web VFS filename limit. The existing schema migrations, transactions, durable cursor, lease timeout, and idempotency model remain in use. Draft attachments use the same staging contract over a separate account-scoped OPFS directory. Each file is copied, hashed, and later verified before upload. SQLite journal behavior comes from the web VFS and can differ from native SQLite.

```mermaid
sequenceDiagram
  participant C as Desktop or mobile
  participant A as REST and Socket.IO
  participant D as MongoDB replica set
  A-->>C: Socket.IO availability hint
  C->>A: Authenticated REST replay after cursor
  A->>D: Check membership and read events
  D-->>A: Canonical event page
  A-->>C: Page or snapshot request
  C->>C: Commit events and SQLite cursor together
```

```mermaid
flowchart TD
  Replay["Committed incoming event"] --> Gate["Preference, visibility, recency and server mute check"]
  Gate --> Main["Generic OS notification"]
  Main --> Click["Focus window and send conversation ID"]
  Click --> API["Revalidate authenticated membership"]
  API -->|Allowed| Thread["Open conversation"]
```

```mermaid
flowchart TD
  Pick["Native picker returns validated bytes"] --> Stage["Account OPFS staging"]
  Stage --> Upload["Private signed PUT and server seal"]
  Upload --> Message["Canonical attachment reference"]
  Message --> Read["Authenticated download grant"]
  Read --> Save["Bounded download, preview or native Save As"]
```

```mermaid
flowchart LR
  Metro["Expo web export"] --> ASAR["Renderer and Electron code in ASAR"]
  Main["Compiled main and preload"] --> ASAR
  ASAR --> Bundle["Architecture-specific .app"]
  Bundle --> DMG["DMG and SHA-256"]
```

Closing the last window quits. Minimizing leaves synchronization active. The tray restores an existing window and shows live connection status and session-local unread indications. Resume and browser online events wake the worker and trigger live retry. The main process enforces one instance and clears the account scope on reload or renderer crash. Authentication, receipt visibility, and file operations are fenced by the current renderer/account lifecycle.
