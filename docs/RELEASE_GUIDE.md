# Desktop release guide

## Evaluation build

Use a macOS machine of the target architecture and the Node/npm versions in the repository. Set the API and private-object origins as described in the [desktop guide](USER_GUIDE.md). For an evaluation artifact, run from the repository root.

```bash
npm ci
npm run build -w @chatapp/desktop
CSC_IDENTITY_AUTO_DISCOVERY=false npm run package:mac -w @chatapp/desktop -- --arm64 --config.mac.identity=-
(cd apps/desktop && bash scripts/inspect-mac.sh arm64)
```

On Intel, use `--x64` for the builder and `x86_64` for inspection. The desktop Actions workflow uses a separate target runner for each architecture. The expected filename format is `ChatApp-0.2.0-mac-<arch>.dmg`. The workflow uploads the DMG, checksum, signature and inspection logs only after the target's checks have passed. It does not publish a release. With no staging origin configured, the evaluation DMG uses a local API at `http://127.0.0.1:3000` and local private storage at `http://127.0.0.1:9000`. Start those services using the [desktop guide](USER_GUIDE.md) before signing in.

Download the artifact matching your Mac from the desktop workflow run. Verify it with `shasum -a 256 -c SHA256SUMS.txt` from the directory containing the DMG and manifest, or use `shasum -a 256 <file.dmg>` and compare the value in the manifest. Mount the DMG and copy **Reliable Real-Time Messaging.app** to Applications. Open the installed app, check sign-in and Settings, then repeat the authenticated demo with the configured backend. The workflow launches a copied app bundle and checks the process. Manual acceptance still covers Launch Services and Gatekeeper, sign-in, files, alerts, restart and quit.

The CI evaluation job requests an ad hoc signature. A passing local signature check does not establish Developer ID trust. Gatekeeper can block a downloaded artifact until it is distributed with an accepted Developer ID signature and notarization. Use [Apple's signing guidance](https://developer.apple.com/developer-id/) and [notarization documentation](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution/).

## Authorized distribution

1. Use an authorized Developer ID Application identity and securely injected signing credentials on macOS. Build without the ad hoc identity override. Keep hardened runtime enabled.
2. With a configured notarytool credential profile, submit the generated DMG using `xcrun notarytool submit <file.dmg> --keychain-profile <profile> --wait`.
3. Run `xcrun stapler staple <file.dmg>`, `xcrun stapler validate <file.dmg>` and `spctl -a -vv -t open --context context:primary-signature <file.dmg>`. Verify the app signature, architecture and actual launch as well.
4. Generate the SHA-256 checksum after stapling. Publish the matching architecture artifact only after authorized release review.
