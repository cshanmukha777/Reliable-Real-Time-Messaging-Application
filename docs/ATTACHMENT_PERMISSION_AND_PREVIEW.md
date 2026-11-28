# Attachment permission and preview

The existing Stage 5/6 flow uses Expo Image Picker for photos, Expo Document Picker for documents, `files.stage()` to copy a selected file into persistent app storage before queuing, the durable SQLite outbox, private signed upload grants, and the existing attachment preview component. Stage 8 adds a rationale before launching the native photo picker. Only user-selected files are handed to the application. Documents use the OS document picker; neither flow requests camera access. Camera capture is intentionally not exposed.

The accepted server types remain JPEG, PNG, WebP, PDF and plain text under the existing upload size limit and content verification. File URI and signed URL checks remain in `native-files.ts`. Picker cancellation is inert and does not replace a draft. A selected photo/document is copied to Stage 6 persistent staging before send.

Native permission, limited-library presentation, preview, share/open behavior and interrupted upload recovery require device evidence. This workspace has no iOS/Android runtime; no such screenshots are claimed.
