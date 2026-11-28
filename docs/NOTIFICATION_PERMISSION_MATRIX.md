# Notification permission matrix

| State                                  | App behavior                                                      | User action                   | Verification                      |
| -------------------------------------- | ----------------------------------------------------------------- | ----------------------------- | --------------------------------- |
| Not asked                              | Settings explains purpose and privacy before OS request           | Continue to permission        | Automated UI/device test pending  |
| Granted, app opt-out                   | App remains silent; token not registered until explicit enable    | Enable notifications          | Native device pending             |
| Granted and enabled                    | OS may present generic push; token registered to account          | Turn off notifications        | Native device pending             |
| Denied, ask again allowed              | App reports disabled and remains usable; no launch-time prompt    | Retry from settings screen    | Native denial test pending        |
| Denied/restricted, no prompt available | App points to system settings                                     | Open system settings          | Native device pending             |
| Revoked in OS settings                 | Foreground recheck updates status and suppresses registration     | Re-enable at OS level         | Native device pending             |
| Token/project unavailable              | App displays an error/status and preserves messaging              | Configure EAS/device or retry | No EAS ID supplied                |
| API/provider unavailable               | App stays usable; device registration retries on later foreground | Retry or wait                 | Provider outage injection pending |

Permission is optional. iOS permission request options enable alert and sound but not badges. Android creates a `messages` channel at high importance after the explanation and grant. The system photo picker is a separate permission surface and camera permission remains disabled.
