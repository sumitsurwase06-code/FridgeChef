# Phase 17.8 recovery testing

Run `npm run verify:recovery` from the project root. Install the backend dependencies and make the MongoDB server executable `mongod` available on PATH. Allow space for three copies of a small test database. No running FridgeChef server, existing MongoDB service, cloud account or provider key is needed.

The command starts a dedicated standalone database and Express API on temporary loopback ports. It uses a synthetic account, a new signing key and a unique directory under the operating system's temporary directory. It checks the MongoDB process ID before issuing a shutdown. It removes only its generated directory on normal teardown. A forced termination of the test runner may leave temporary files or child processes behind.

## What the drill checks

1. Register an account and add 500 ml of milk. A local proxy cuts the HTTP connection after a 100 ml deduction commits. Retrying the same version returns HTTP 409. The pantry contains 400 ml at version 1.
2. Shut down the test MongoDB process cleanly. Once the driver detects the outage, readiness returns 503, health stays at 200 and another deduction returns 503.
3. Copy the stopped database directory to a separate snapshot. Restart the original database and wait up to 35 seconds for readiness. The same API process must serve the original 400 ml. This checks that the rejected write did not run later.
4. Deduct another 100 ml and restart the API. The existing access token must still work and the batch must contain 300 ml at version 2.
5. Start MongoDB from a new copy of the earlier snapshot. Sign in again, verify ownership and the original 400 ml at version 1, then confirm that a new write reaches 300 ml at version 2.

The snapshot is temporary and contains only test data. This drill does not create a production backup, exercise Atlas point-in-time recovery, recover from an unclean disk failure or validate an existing backup archive.

## Application behavior

After initial connection failure the app retries in the background every 15 seconds. Readiness can request an earlier retry after a five-second cooldown. Once connected, the MongoDB driver manages reconnection. A known outage returns `DATABASE_UNAVAILABLE` on data routes. Sign-out with a valid CSRF header still clears the browser cookie and reports that server-side session revocation could not be confirmed.

After an interrupted write, read the latest state before retrying. An HTTP failure alone cannot establish whether a write committed. The duplicate prevention check covers versioned stock changes.

Run `npm run verify:backend` for deterministic reconnect, timer and API error regressions. Run `npm --prefix frontend test -- src/test/Recovery.test.jsx src/test/SessionState.test.js` for connection notices, read retries, unsaved edits and session recovery.
