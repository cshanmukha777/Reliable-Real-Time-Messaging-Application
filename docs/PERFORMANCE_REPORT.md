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

## Stage 9 loopback measurements

Measured 29 November 2026 (IST) on Linux x86_64, Node 24.22.3, MongoDB 7.0.40 and VersityGW 1.11.0. Nest, the database, object store and Node HTTP client ran on one host. Two accounts shared one conversation seeded with 52 messages. Calls were serial and used an authenticated warm session. Attachment samples each transferred 256 KiB. Values are elapsed milliseconds and p95 uses nearest rank.

| Operation                                           | Samples | Median (ms) | p95 (ms) |
| --------------------------------------------------- | ------: | ----------: | -------: |
| Inbox API response                                  |      20 |         9.8 |     56.2 |
| History API, 50 messages                            |      20 |         8.7 |     28.5 |
| Send request through canonical persistence response |      20 |        26.4 |    115.3 |
| Authorized REST replay of the next committed event  |      20 |        10.3 |     34.7 |
| Signed upload grant, PUT and server verification    |      10 |        28.0 |     49.1 |
| Signed download grant, GET and byte check           |      10 |        10.2 |     13.2 |

The acknowledged send had the highest p95 of the measured operations. The small sample and shared host do not isolate its bottleneck. Device rendering, time to recipient delivery, complete reconnect latency, and screen-to-screen timings remain unmeasured. The Socket.IO integration exercised correctness and replay but is not a device timing sample.

## Stage 10 desktop

Linux production bundle and unpacked packaging were exercised using Node 24.22.3 and Electron 45.5.0. The running Electron process could not be measured in this workspace because Chromium's single-instance initialization hit an OS socket restriction. Desktop startup, idle CPU, memory, scrolling and cross-client latency have no local sample sizes or percentile results. Use the production build, a synthetic inbox and the measurements listed in the [desktop test plan](TEST_PLAN.md#stage-10). The existing Stage 9 loopback timings above are evidence of the shared services. The macOS workflow records architecture-specific package size and SHA-256 when it produces an artifact.
