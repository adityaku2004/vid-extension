# Support & Community

If you encounter a playback bug, extension packaging warning, or documentation gap, use the verified support channels below.

## Self-Service Diagnostics First

Before opening an issue, check these built-in resources:
1. **MKV & Codec Issues**: Open the in-player **MKV Stream & Codec Diagnostic** modal (`TopInfoBar` Wrench button) to inspect exact video/audio track CodecIDs.
2. **Troubleshooting Guides**: Review [Troubleshooting](/troubleshooting/) and [Known Issues](/known-issues/) for solutions to Firefox `.xpi` signing, codec fallbacks, and Web Audio CORS behavior.
3. **Browser Console Logs**:
   - **Firefox**: Open `about:debugging#/runtime/this-firefox` → click **Inspect** next to Cine Media Player.
   - **Chromium**: Open `chrome://extensions` → click **Service Worker** / **Inspect views**.

## Reporting a Bug on GitHub

Open an issue on the project's GitHub repository and include:
- Browser name & version (e.g., Firefox 133.0, Chrome 131) and operating system
- Extension install mode (`about:debugging`, `.xpi` in Developer Edition, or unpacked `dist-chrome/`)
- Container format & codec details (from the in-player **Codec Diagnostic** modal if media-related)
- Console errors from Extension DevTools (`F12` or `about:debugging` → **Inspect**)

## Security & Responsible Disclosure

Cine Media Player executes 100% client-side (`data_collection_permissions: ["none"]`). If you spot any XSS vector, manifest permission issue, or `addons-linter` failure, please report it via GitHub Issues or Pull Requests following the [Contributing Guide](/contributing/).
