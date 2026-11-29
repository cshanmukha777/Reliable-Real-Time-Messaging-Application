# ChatApp desktop user guide

## Connect a backend

Start the replica set, API and private object storage from the [local development guide](LOCAL_DEVELOPMENT.md). Configure the API with `CORS_ORIGINS=https://chatapp.invalid` or append it to the existing explicit origin list. This covers the desktop application’s REST and WebSocket origin. For attachments, configure the private bucket with this exact origin, GET and PUT allowed methods, and the signed PUT headers used by the storage provider. Keep the bucket private.

For a local evaluation build, stop any existing desktop instance and use the same loopback addresses as the running services.

```bash
export EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:3000
export CHATAPP_DESKTOP_ALLOW_LOOPBACK=1
export CHATAPP_DESKTOP_SERVICE_ORIGINS=http://127.0.0.1:9000
npm run build -w @chatapp/desktop
npm run start -w @chatapp/desktop
```

For TLS staging, use the staging API and public signed-object origin, omit the loopback flag, and set `CHATAPP_DESKTOP_API_ORIGINS` to any additional comma-separated trusted API origins for switching servers in Settings. The API and storage destinations are fixed at build time. A release built with the default example URL shows the UI but requires a rebuild with a working backend to send messages.

## Working in conversations

Sign in or register, then use the sidebar to search the inbox or start a direct or group conversation. Open a thread to see history, receipts, typing and presence. Use the attachment button to choose and preview a supported file. Open a received image to view or save it. Open a received document to choose a save location. The system save window can be canceled.

Queued messages and drafts are stored locally. When the connection returns, the app retries with the original message identity. If a job needs attention, use its visible retry action. The app retains queued data in the originating account and backend scope.

Open Settings and choose Notifications to opt in to generic desktop alerts. Muting a conversation stops its alerts. Click an alert to restore the app and open its authorized conversation. Close the main window or choose Quit to end the desktop process. Minimize to keep it running.

| Action                                    | macOS           | Linux or Windows desktop shell |
| ----------------------------------------- | --------------- | ------------------------------ |
| New conversation                          | Command+N       | Control+N                      |
| Search conversation or focus inbox search | Command+F       | Control+F                      |
| Preferences                               | Command+,       | Control+,                      |
| Focus message composer                    | Command+Shift+L | Control+Shift+L                |

The initial packaging workflow targets macOS. Linux is used for CI smoke verification. For the DMG setup and signing status, see the [release guide](RELEASE_GUIDE.md).
