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
