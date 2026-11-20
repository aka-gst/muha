# v39.1 UI Boot Hotfix

- Restored `isError()` and `matches()` accidentally removed in v39 cleanup.
- This fixed the startup crash triggered by missing/legacy mode warnings before workspace handlers were attached.
- Added always-available emergency diagnostics download link.
- Added minimal fallback workspace switching and visible boot-error banner if `ui.js` fails.
- Build: `39.1.0-ui-boot-hotfix`.
