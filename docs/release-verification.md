# Phase 17.10 · Release verification

Run from the directory containing the root package.json. Use a clean checkout of the intended commit on a test machine. Install dependencies with `npm ci`, `npm ci --prefix backend` and `npm ci --prefix frontend`. Use Node 22 as in CI, Git, local MongoDB on 127.0.0.1 port 27017, a separate available `mongod` executable on PATH for the recovery drill, Chrome, Edge and the Playwright Firefox and WebKit engines.

```powershell
node node_modules/playwright-core/cli.js install firefox webkit
npm run verify:release
```

Run one copy at a time. Use test configuration only. Do not point this environment at production services. The suite uses simulated AI. It never publishes or deploys.

## Read the evidence

Open `release-results/latest.json`. It contains the Git commit, workspace state, UTC timestamps, runtime, individual exit codes and elapsed seconds. The file is overwritten on each run. Save a copy privately with the candidate record before rerunning.

- **Incomplete** means the run did not finish. Pending rows have no passing evidence.
- **Failed** means a check failed or was blocked. A build failure blocks checks that would otherwise use stale assets. Independent checks continue.
- **Hold** also applies if Git cannot identify the commit, the checkout is dirty or the commit changed during verification. The credential scan covers the Git index only. Review untracked changes before staging. Never stage secrets.
- **Awaiting manual review** means the automated suite passed on a clean, unchanged commit. Exit code zero allows review. It never authorizes deployment.

Inspect `frontend/ui-audit/` for screenshots, accessibility findings and browser results. Compare `backend/performance-results/latest.json` against the [performance baseline](performance-testing.md). Record the comparison separately. The [recovery drill](recovery-testing.md) exercises a disposable local snapshot. Confirm the deployed environment's own restore procedure separately.

## Local verification · 25 December 2026

**Hold.** The Windows working tree based on `e7bc0fb` contained uncommitted changes. This run cannot certify that commit. Sixteen of eighteen stages passed.

- [x] Git index scan, nutrition checks, lint, 393 backend tests, six integration tests, 133 frontend tests, production build and bundle checks passed.
- [x] Chrome pantry and administration workflows, feedback handling, landing page, offline fallback and frontend performance passed. The audit captured 160 screenshots and passed 80 automated accessibility scans.
- [x] All 800 load-test requests succeeded. At ten users the p95 was 74.34 ms versus 113.25 ms in the earlier local run. Peak RSS was 231.35 MiB versus 216.16 MiB. These short runs do not establish production capacity.
- [x] Interrupted writes, outage handling, reconnection, restart and isolated cold backup restoration passed.
- [ ] Public checks and signed-in journeys passed on Chrome, Edge and Firefox at desktop and mobile sizes. Both stages failed to launch WebKit due to Windows Code Integrity restrictions. Obtain results on a compatible host using the existing Linux CI browser jobs.
- [ ] Review small-control hints in 40 captures across 16 views. Inspect spacing and touch usability using the audit gallery.
- [ ] Obtain a clean candidate run, native Safari and live AI evidence, real tester feedback, staging and rollback evidence and release owner approval.

## Release record

Copy this checklist for each candidate. Attach evidence or a reason and reviewer for each nonapplicable item. Keep private reports, credentials and customer information out of Git.

| Evidence | Result or reference |
| --- | --- |
| Candidate commit and build identifier | Pending |
| Staging environment and test date | Pending |
| Automated report and CI run for this commit | Pending |
| Tester count, task coverage and unresolved issues | Pending |
| Rollback version, recovery owner and backup reference | Pending |
| Decision, reviewer and UTC timestamp | Hold |

### Before approval

- [ ] Confirm all automated checks passed for the same commit as the proposed artifact. Review the credential scan, dependencies, environment configuration, allowed origins and administrator access.
- [ ] Review mobile layouts, keyboard navigation, focus, accessibility findings, offline fallback, bundle sizes and response times. Document any regressions and their disposition.
- [ ] Run `npm run verify:safari` on macOS with a local SafariDriver on port 4444. Record native Safari separately from Playwright WebKit.
- [ ] For AI-enabled releases, obtain permission for provider usage and run `npm run verify:ai:live` and `npm run verify:chef:live` with authorized test credentials. Record model and result without secrets.
- [ ] Complete [real tester acceptance](user-acceptance.md). Confirm blocking fixes with testers. Record owners for deferred issues and keep the release on hold for unresolved blockers.
- [ ] Verify staging health and readiness at `/api/v1/health` and `/api/v1/ready`. Exercise sign-in, pantry changes, saved recipes, cooking and sign-out with a test account.
- [ ] Confirm the previous build is available, data changes are compatible with rollback and an isolated restore of a recent backup succeeded.
- [ ] Record the release owner's decision and date. Rerun verification for any code change.

### After an authorized deployment

- [ ] Recheck health, readiness and a test account journey. Monitor errors and latency against the reviewed baseline.
- [ ] If readiness fails persistently or a critical journey breaks, stop rollout and follow the approved rollback plan. Verify recovery before resuming. Record the incident and final outcome.
