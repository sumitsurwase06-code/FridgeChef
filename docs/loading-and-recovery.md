# Phase 16.4 loading and recovery

## What users see

- Routes and data panels show labelled placeholders while loading. Skeleton animation follows the device's reduced motion setting.
- Empty pantry, shopping, scan and recipe views use an illustration with the next action or instructions. An unsuccessful request stays separate from an empty result.
- The connection notice reports browser connectivity. A restored network does not guarantee that the API is reachable. A failed read can still be retried manually.
- Failed page downloads offer a reload. Other rendering failures offer a retry without displaying exception text.
- Profile, cooking preferences, password and nutrition goal edits warn before leaving. Pantry, shopping and meal editors also ask before closing an edited form. A confirmed discard removes the draft. Reload and tab close use the browser's own prompt, which some mobile browsers suppress.

## Implementation notes

Use `LoadingState` and `LoadError` from `frontend/src/components/common/RequestState.jsx` for read requests. Mount the error only while a read has failed. Pass a retry callback that uses the current query and resets the failed state. A mounted error listens for a reconnect event. Disable that behavior with `reconnect={false}` for a permanent failure. Never pass a write operation. Confirm the current server state before repeating a write whose outcome is unclear.

The data router runs one navigation blocker for the signed-in app. Register a dirty boolean with `useUnsavedChanges`, comparing current fields with their last saved values. The guard tracks pending edits in memory without persisting form contents. It handles pathname changes. For local editor dismissal, use `useEditorClose` with a dialog containing a form and pass any changes outside its named controls separately.

## Verification

Run `npm run test:frontend` and `npm run audit:ui` from the project root. The recovery tests cover connection events, retry cleanup, browser Back, unloading, canceling edits, failed saves and successful retries. The Chrome workflow checks the mobile profile navigation prompt and guided cooking reconnection.
