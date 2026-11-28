# App lifecycle

Stage 7 `OfflineProvider` and `SessionManager` remain the lifecycle authorities. Backgrounding suspends realtime/outbox work and foregrounding rechecks/restores the session and replay connection. Stage 8 adds a notification runtime that listens for app-state changes and re-registers the Expo token only when an authenticated user has explicitly enabled notifications and OS permission is still granted. Token refresh notifications trigger a fresh Expo token lookup. Listener subscriptions are removed on unmount.

Sign-out attempts to unregister the installation token against the current backend before revoking the session. Backend change continues to sign out the old origin before saving the new origin. A transient delete failure is best-effort; server authorization, membership and per-account token association remain required at dispatch time. Force-close, terminated startup, account switch and backend switch need native-device regression evidence.
