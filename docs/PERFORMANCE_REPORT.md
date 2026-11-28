# Performance report

No native performance measurements are reported for Stage 8. The workspace has no iOS simulator/Xcode, Android emulator/SDK, staging service, or reliable configured target device. No sample count or p50/p95 is fabricated.

| Metric                               | Dataset/device/network                  | Trials | Result  |
| ------------------------------------ | --------------------------------------- | -----: | ------- |
| Cold app start                       | Native build unavailable                |      0 | Pending |
| Session restore                      | Native build unavailable                |      0 | Pending |
| Inbox/history render                 | Device + seeded dataset unavailable     |      0 | Pending |
| Send acknowledgment/live propagation | Staging + two devices unavailable       |      0 | Pending |
| Reconnect/replay                     | Staging + device unavailable            |      0 | Pending |
| Attachment upload/preview            | S3 staging + device unavailable         |      0 | Pending |
| SQLite queries/large-list memory     | Device unavailable                      |      0 | Pending |
| Notification tap-to-thread           | Physical push configuration unavailable |      0 | Pending |

CI bundle exports and Node unit tests do not measure installed-app latency. The next run should record device model/OS/build, API commit, DB tier, dataset size, network profile, trial count, errors, p50 and p95 and compare against `QUALITY_GATES.md`.
