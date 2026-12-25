# Phase 17.9 · User acceptance testing

**Status — awaiting real tester sessions.** Browser fixtures only verify the reporting workflow.

## Run a session

1. Record the candidate commit, environment, date and coordinator in a private test log. Use an isolated staging database with sample recipes. Use a fresh test account per participant per round. Each account can report once per task and retest fixes.
2. Invite volunteers who use phones and desktops. Include a first-time cook and someone who plans meals regularly. Explain what is recorded and get consent. Avoid personal data, real health information and identifiable photos.
3. Ask participants to register, finish onboarding, then open **Settings → Tester feedback**. If registration or login blocks them, have the facilitator record the issue privately against a participant code. Do not publish reports on GitHub.
4. Have testers choose a task and read its goal. Let them try it without coaching. Return through Settings, select the same task, choose device, browser and result, and describe the expected and observed behavior. Include any help needed. Mark tasks that needed help as difficult.
5. Cover Account, Pantry, Scanner, Recipes, Planning, Shopping, Cooking, Nutrition and Chef. Record skipped tasks separately. For unavailable AI features, record fallback behavior separately from successful live use.
6. Ask what was confusing, what felt slow and what would stop them using the app again. Include feedback with the relevant result before submitting.

## Resolve and confirm

Open **Administration → Tester feedback**. Review blocked tasks first. Reproduce the steps on the reported browser and device. Record each issue in the private log using the table below. Keep the tester reply free of internal details.

| Participant code | Build | Task and device | Observed vs expected | Impact | Owner | Fix commit and regression test | Retest result |
| --- | --- | --- | --- | --- | --- | --- | --- |

Use high priority for blockers or incorrect saved data, normal for tasks needing workarounds and low for polish. Save a reply in review. After deploying the fix to staging, select **Ask tester to retest** with instructions. Ask participants to return to the same task using the original account and device. A failed retest reopens the report. A successful retest confirms the fix. The app retains the original report and latest reply and retest. Keep historical results in the private log.

## Decision before 17.10

Record participant count, coverage by task and device, blockers, fixes, unresolved risks, decision, reviewer and date. Require actual successful attempts for critical journeys and confirmation of blocking fixes. Record reasons and an owner for deferred issues. Missing evidence stays pending.

Run `npm run verify:uat` from the project root with local MongoDB and Chrome available to check the workflow against a disposable database. This does not provide human acceptance.
