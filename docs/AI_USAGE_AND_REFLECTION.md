# AI usage and reflection

OpenAI Codex assisted with reading the repository, drafting Stage 5 code and documentation, comparing the implementation with the specification, and executing automated checks. The test evidence identifies checks actually executed and leaves device checks pending when there is no device evidence. The implementation and discussion should be independently reviewed before assessment.

## Student reflection template

- **What did I use AI for?** Describe specific architecture, code, debugging or documentation tasks and identify one relevant change.
- **What did I change or reject?** Describe a suggested approach, what you changed and why.
- **What did I learn?** Explain one design decision such as membership visibility, duplicate-send handling or private signed transfers in your own words.
- **What did I verify independently?** List the commands or device steps you personally ran, the result and any remaining limits.

## Stage 7

Codex helped implement and test the Stage 7 event log, gateway, replay, receipts and app integration. Automated results, capture method and device limitations are recorded in [test evidence](TEST_EVIDENCE.md#stage-7-verification). Complete this personal reflection with your own observations.

- What Stage 7 design trade-off did I understand or change?
- Which real device or automated scenario did I personally verify?
- What remains to be measured, and how would I test it in Stage 8?

## Stage 8

Codex assisted with code and test changes for the push dispatch path, notification permission/settings, token lifecycle, notification routing, photo-picker rationale, and Stage 8 engineering documentation. The author must independently review the implementation and fill in this reflection; no personal learning or device actions are asserted here.

- What did I ask AI to help implement or review in Stage 8?
- Which AI-proposed changes did I modify or reject, and why?
- What did I learn about push delivery guarantees, account-scoped tokens, or native permissions?
- Which iOS/Android/device/provider tests did I personally run, with device/build/commit details?
- Which automated result did I reproduce independently?

## Stage 9

Codex inspected the merged implementation and the course rubric, traced notification payloads across API and mobile, changed app and server code, added regression tests, ran verification commands, and prepared the evidence and pull request. The version-field fix was prompted by comparing the real dispatch payload with the strict mobile parser. Receipt and session regressions were checked with real MongoDB and controlled provider responses. Student-authored observations, independent verification and personal learning should be recorded by the student after repeating the device demonstration.

## Stage 10 desktop

Codex checked the Stage 9 merge and course rubric, inspected the web placeholder and platform APIs, implemented and reviewed the desktop shell and adapters, and exercised the shared messaging regression tests. The Electron renderer is isolated from privileged OS functions. Platform-specific storage avoids copying business logic into IPC handlers. The original Expo SQLite migration and outbox code are shared because losing an acknowledgment must still retry the exact same message identity. Socket hints reduce latency, and the durable replay endpoint supplies the ordered records needed after a gap.

The original TypeScript projection callback used a parameter property. The repository runs its shared tests with Node’s type-stripping mode, which cannot transform that syntax. An explicit field fixed the test failure. Electron execution could not clear the workspace’s Unix socket restriction, so release and GUI tests were positioned on target runners and local build evidence was recorded on its own terms. For the prior notification payload mismatch and how it was verified, see the Stage 9 account above. Final visual and physical-device acceptance requires observed behavior on the target systems.
