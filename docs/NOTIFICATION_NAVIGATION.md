# Notification navigation

The client accepts only the shared `pushTargetSchema` shape (`eventId`, MongoDB conversation ID, optional message ID). It never trusts an ID as authorization. When a tap response is received, it is held in memory until the existing `SessionManager` reports an authenticated account; then the app fetches conversation details against the currently configured backend with the current access token. Only a successful, schema-valid response permits a route to `/conversation/:id`. Failure returns to the inbox without showing private notification content. Duplicate event taps are deduplicated in the current process.

| App/account state                  | Expected behavior                                                                    | Status                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------ |
| Foreground, other thread open      | OS foreground banner can show generic message, tap validates and routes              | Automated logic implemented; native test pending |
| Foreground, same thread visible    | Suppress banner; consuming a tap does not navigate again                             | Implemented; device check pending                |
| Background/terminated              | Expo response listener/last response resumes route handling                          | Code implemented; native checks pending          |
| Signed out                         | Hold opaque target until sign-in, then revalidate                                    | Code path implemented; device test pending       |
| Expired session                    | Existing manager restores/refreshes; API authorization decides route                 | Code path implemented; integration test pending  |
| Revoked/deleted/unavailable target | API fetch fails; return to inbox                                                     | Code path implemented; integration test pending  |
| Different backend/account          | Current origin and current token are used; old notification content is never trusted | Code path implemented; switch test pending       |

Exact-message scrolling is not supported yet. The route opens the authorized conversation and retrieves its canonical history through existing messaging code. Adding focus-to-message needs a stable history-page lookup/scroll contract and a native verification pass.
