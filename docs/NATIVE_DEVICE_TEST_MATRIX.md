# Native device test matrix

| Platform/scenario                           | Device/build required                              | Result                                          |
| ------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- |
| iOS permission grant and denial             | iPhone or iOS Simulator, development build         | Pending: no Xcode/iOS runtime in workspace      |
| Android permission grant and denial         | Physical Android or emulator, development build    | Pending: no Android SDK/emulator in workspace   |
| APNs/FCM remote delivery                    | Physical device, EAS project, provider credentials | Pending: project ID and credentials unavailable |
| Foreground active-thread suppression        | Physical device with two accounts                  | Pending                                         |
| Background and terminated tap navigation    | Physical device, notification service configured   | Pending                                         |
| Signed-out and expired-session tap          | Physical device plus API test accounts             | Pending                                         |
| Photo/document picker and limited selection | iOS and Android devices                            | Pending                                         |
| Persistent attachment after force-close     | Device with real S3-backed test API                | Pending                                         |
| App-state reconnect and session restoration | Two devices and running API                        | Pending                                         |
| VoiceOver/TalkBack, large text and focus    | iOS and Android                                    | Pending                                         |

No screenshot evidence is currently present under `docs/screenshots/stage-8/`. Bundle export, if successful, is build evidence only and does not verify installed native behavior.
