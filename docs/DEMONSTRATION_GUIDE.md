# Stage 5 demonstration guide

1. Start MongoDB, object storage, the API and a rebuilt Expo development client. Confirm `GET /v1/health/ready` returns a successful readiness response.
2. On two devices or independent clients, create development accounts. Add a third account for testing history visibility. Use short public names with distinct prefixes.
3. From both accounts, discover and start a direct conversation. Send a text from one and refresh the other. Restart the API and reload history to show MongoDB persistence.
4. Create a group. Send a message, invite the third account, and confirm it can see messages sent after joining. Promote another account to admin, remove an ordinary member and verify the removed account loses access after refresh.
5. In a test build, cut off a response immediately after a send commits. Reconnect and tap Send again without editing. Show one canonical message through REST and in the thread. The test suite simulates repeated and concurrent sends with the same operation UUID.
6. Search for a word that exists in another conversation. Confirm results stay in scope. Then delete a sent message using its own sender account and verify it disappears from history and search.
7. Pick a photo and a plain-text attachment on a native device. Show upload progress and the confirmed attachment card. Open the photo or file from the second account. Remove that account or delete the message and verify new downloads fail.
8. Explain the boundary for rejected or uncertain sends. The current draft survives a failure while the conversation remains mounted. Refreshing or reopening another client fetches server state through REST.

Record device, OS version, build type, commit, test accounts by role and observed results. Capture evidence only after the action. Keep access tokens and signed object URLs out of screenshots.

## Stage 7 demonstration

1. Sign in with two distinct accounts in development builds. Open the same conversation. Send a message and observe the second device show it without manual refresh.
2. Watch delivered advance after the recipient persists it. Bring the recipient’s conversation into view to move to read. Use a group to show eligible counts.
3. Connect a second device to the recipient account. Disconnect one device, verify the account stays online, then disconnect the last one.
4. Send another message while the recipient is disconnected. Reconnect and confirm replay. Delete a message and remove a member. Observe the tombstone and revoked cache respectively.
5. Repeat with a queued offline send, an account switch, an app background or foreground transition, and a force-close. Track cursors and the original operation UUID without capturing credentials.

## Stage 8 native notification demonstration (pending device setup)

1. Configure EAS project, APNs/FCM credentials, private API and two test accounts. Install iOS and Android development builds.
2. Open notification settings. Show the rationale, grant on one device and deny on another. Verify both still exchange realtime messages.
3. Enable push, send a direct and group message from a second account, inspect a generic alert with no body text, tap and verify the authenticated conversation opens.
4. Repeat in foreground on the same visible thread, background, terminated, signed-out, expired-session, revoked-membership and changed-backend states. Verify no private data leaks and duplicate taps do not navigate twice.
5. Disable notifications, sign out, switch accounts, rotate a test token, and verify old device associations are removed. Revoke OS permission and confirm status updates after resume.
6. Pick/cancel a photo and document, send a real staged attachment, force-close/relaunch during a controlled upload and verify recovery from the existing SQLite outbox.

Record all device and provider evidence using [the Stage 8 matrix](NATIVE_DEVICE_TEST_MATRIX.md). These steps are not claimed completed from bundle exports.

## Stage 9 evaluation sequence

**Setup.** Start the local replica set, private object store and API using [local development](LOCAL_DEVELOPMENT.md). Install a native development build and configure its reachable API origin. Use two test accounts and a second native build for live sending. The workflow through step 5 needs no push credentials.

1. **Native UI and navigation.** Open Inbox, start a direct chat, create a group and open Conversation details. Use the native back control and hardware/gesture back. Type a long draft, minimize the app, reopen it and show the same thread and composer.
2. **Data and persistence.** Change appearance, save a draft, then force-close after the saving indicator clears. Reopen and show both. Scroll to **Older messages** in a prepared chat with more than 50 messages and demonstrate pagination.
3. **Message lifecycle.** Disconnect the sender, queue a text and a photo, then reconnect. Show queue and confirmation states and a single copy on the receiver. With two live accounts, show typing and presence, delivered/read, and sender deletion. Mention that socket hints lead to durable replay and REST reconciliation after gaps.
4. **Permissions and media.** Open the photo rationale, cancel once, then choose a photo and show its preview before sending. Repeat with a PDF or text file. On the other account, open or share the attachment.
5. **Failure and notifications settings.** Show global opt-in status and mute/unmute the chat under Conversation details. Demonstrate outbox recovery and explain active-thread suppression. The provider integration test verifies generic payload and dispatch eligibility with a controlled response.
6. **Actual alert and deep link if staging is configured.** With a physical registered device, background the app, send a message from the other account, then tap the generic alert. Verify the correct authorized thread, active-thread suppression and OS denial/re-enablement. Use [staging setup](STAGING_DEPLOYMENT.md) and the [device matrix](TEST_PLAN.md#stage-9-native-device-matrix).

Record the demo on the running app with the evaluator’s device and build visible. If push credentials or hardware are unavailable, mark the real alert and tap demonstration as pending.

## Desktop evaluation

Use two synthetic accounts and a backend that both the installed desktop application and native phone can reach. Follow the [setup](USER_GUIDE.md), verify the intended commit, and prepare a small image and text file. Use the existing mobile demonstration for rubric-specific device evidence.

| Time        | Action and evidence                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–2:00   | Show the architecture and IPC files. Explain the packaged renderer, SQLite worker, private storage and shared API.                                                                                       |
| 2:00–4:30   | Sign in, create direct and group conversations, use search, send two attachment types, observe typing, presence and receipts.                                                                            |
| 4:30–6:00   | Use the menu and accelerators, restore from the tray, choose/save an attachment, and tap a generic alert into an authorized thread. Show mute and suppression in the active thread.                      |
| 6:00–8:45   | Go offline, persist a draft or queue a message, close and reopen, then reconnect. Compare both clients and verify exactly one canonical message. Explain the original UUID, lease and replay cursor.     |
| 8:45–10:15  | Send in each direction from a native phone and desktop. Check attachments and permissions. If the phone is unavailable, use the real-service integration evidence and identify the clients as automated. |
| 10:15–12:00 | Show tests, the defect log and measured loopback evidence. Explain signature trust, packaging and remaining device and staging checks.                                                                   |
| 12:00–14:00 | With a verified artifact, show the checksum, mount the DMG and launch the copied application. Otherwise show the actual workflow status and inspection instructions.                                     |

Use a recording from the same revision or a live Actions run when networking, hardware or credentials are unavailable. Identify the OS, revision and whether the capture is from a development, evaluation or production build.
