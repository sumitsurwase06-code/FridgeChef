# Guided cooking

## Phase 10.9 completion and food diary

After **Finish**, use **Log your portion** to choose a meal date, meal type and servings eaten. The form starts with one serving, dinner and the local completion date. Enter fractional servings down to 0.01 and up to the cooked amount. Optional ingredients start excluded. Review the estimate and choose **Log to food diary** only if you want to record the meal.

The estimate uses the session's original ingredients and base serving count. Substitutions and pantry deductions are independent. Missing nutrient data appears as unavailable. **View food diary** opens the recorded date for edits or deletion. Each cooking session supports one linked entry. Deleting it allows another entry from that session. Meals logged separately from a recipe are independent.

Use authenticated `GET /api/v1/cooking-sessions/:id/nutrition?includeOptional=false` for a per-serving preview or the existing diary entry. Send `{"date":"2031-04-01","meal":"lunch","servings":1.25,"includeOptional":false}` to `POST /api/v1/cooking-sessions/:id/nutrition` to save. Retries return the existing entry. The server calculates nutrient values and requires an owned, completed session.

## Phase 10.8 confirmed pantry consumption

Finish cooking to see **Review pantry usage**. The review uses the session's scaled ingredients and your current stock. It allocates required ingredients first, uses the earliest expiry dates first, and uses undated batches last. Expired, archived and incompatible stock is excluded. Unavailable quantities are shown and never deducted.

Optional ingredients start unchecked. Uncheck anything skipped or substituted. Suggested substitutes are not automatically consumed. **Skip for now** hides the review without changing stock. Reopen the completed session URL to review it again.

**Confirm deduction** applies the selected allocations once. This does not log nutrition or waste. If stock changed before confirmation, reload the review. Each batch has a version check and retry key. During a multi-batch update, another edit can cause an individual batch to be skipped. Check the summary for skipped rows. If interrupted, reload and use **Resume pantry update** to finish the original selection.

Use authenticated `GET /api/v1/cooking-sessions/:id/consumption` for the preview, pending selection or receipt. Send the returned `revision` and unique zero-based row `indices` to `POST` on the same path. A pending update needs only its revision. Session ownership and completion are required. All quantities are calculated on the server.

## Phase 10.7 session recovery

Use **Pause & exit** to save the paused session and return to the dashboard. If you already paused, use **Return to dashboard**. The dashboard shows your open recipe, serving count and step. Choose **Return to cooking** to reopen the saved session, then **Resume** when ready. Simply leaving an active recipe keeps its cooking clock running.

Session progress belongs to your account. After a reload or a new sign-in, the app reads your saved progress from the server. Countdown timers run independently of recipe pause. Keep Guided Cooking open for alerts. Sound, narration and microphone access must be enabled again after leaving.

If connectivity drops while cooking, the open page keeps the last confirmed step visible and disables changes. Reconnecting or returning to a visible guide checks the saved session. If a save response was lost, the guide reads the session again without repeating the action. Review the displayed step before retrying. An offline reload requires a connection to load the session.

## Phase 10.6 ingredient substitutions

Open **Find substitutes** under Ingredients in an active or paused cooking session. Select the ingredient you want to replace. The number beside each name shows how many alternatives remain after filtering. **Refresh suggestions** checks current stock and saved preferences again.

Suggestions use a curated set of equal-measure swaps for specific cooking uses. Review each preparation note. If the original ingredient is short, the suggested quantity covers only the shortage. Otherwise it covers the full scaled amount. The pantry comparison reserves the recipe's own ingredients first and ranks options with enough compatible stock first. Each suggestion is evaluated independently.

Check the product label for allergens and cross-contact. Saved preferences and catalog data may be incomplete. The preview does not change recipe steps, nutrition, stock or cooking progress.

Authenticated `GET /api/v1/cooking-sessions/:id/substitutions` returns `data.suggestions` keyed by zero-based ingredient index. Each row includes the original shortfall and options with quantity, available amount toward that quantity, remaining shortage, listed allergens and preparation guidance. Amounts use the original ingredient's unit. Closed sessions return 409.

## Phase 10.5 hands-free navigation

Select **Voice commands** on the cooking screen and allow microphone access. Wait for **Listening** before speaking. Use a supported browser on localhost or HTTPS. Your browser may process audio through its speech recognition service. FridgeChef sends session actions to the backend without audio or transcripts.

| English command | Action |
|---|---|
| Next step, Next | Advance one step |
| Previous step, Previous | Go back one step |
| Repeat, Repeat step | Enable Voice guide and read the current step again when speech playback is available |
| Pause | Pause the recipe while keeping independent timers running |
| Resume | Continue a paused recipe |
| Stop listening | Turn off voice commands |

Listening pauses during narration. While cooking is paused, say **Resume** or **Stop listening**. Use the on-screen buttons to finish or cancel. Hiding or leaving the page disables the microphone. Re-enable commands after returning. If speech recognition is unavailable or permission is denied, the buttons remain available.

Automated tests simulate English recognition results. For a device check, try the commands above, verify each step changes only once, and check that the microphone indicator clears when you stop listening.

## Phase 10.4 voice guidance

In Guided Cooking, select **Voice guide** to hear the current step number and instruction in English. Each successful step change replaces the previous narration. **Repeat step** reads the current instruction from the beginning. Changing **Speed** restarts it at 0.75×, 1×, 1.25× or 1.5×.

Pausing cooking stops narration. Resuming reads the step again. Timer changes do not repeat instructions, and timer sound has its own switch. Select **Voice guide** again to turn it off. Leaving the guide or reloading stops speech and resets voice settings.

This feature uses the browser's speech synthesis engine. It does not request microphone access. Voice availability and sound output depend on the browser and device. If narration is unavailable, continue with the written steps.

Automated tests use simulated speech output. To verify audio on a device, enable the guide, change speed, interrupt a sentence with Next step, then pause and resume. Confirm that only the selected step plays and that leaving the page stops playback.

## Phase 10.3 cooking timers

Choose **Add timer**, enter a name and duration, then select **Start timer**. Up to eight timers can run independently. Each accepts one second through 24 hours. **Pause** on a timer freezes its remaining time. **Restart** begins its original duration again. Remove finished timers to free slots.

Pausing the recipe does not pause its timers. Running deadlines and paused durations are saved with the session. Returning to the session shows the remaining time or a ready message. Finishing or cancelling clears all timers.

Sound starts off. Select **Sound off** to enable it and hear a sample. Keep Guided Cooking open and visible for timely alerts. Browser background throttling can delay alerts, and a closed page cannot play them. Sound must be enabled again after reopening.

Use the same versioned session PATCH endpoint for timers. Send `{"action":"timer-start","version":0,"label":"Sauce","seconds":300}` with the current version. For `timer-pause`, `timer-resume`, `timer-restart` and `timer-remove`, send the current version and `timerId`. The session returns each timer's ID, label, original seconds, paused flag and remaining milliseconds at response time.

## Phase 10.2 cooking screen

Open a recipe, adjust servings and choose **Start cooking**. The **Method** tab previews all steps without starting a session. The guided screen shows scaled ingredients, listed allergens, elapsed time, the current instruction and a preview of the next step.

Use **Previous** and **Next step** to navigate. Each successful change saves progress. **Pause** stops elapsed time. Leaving the page alone keeps the clock running. Open **Current cooking session** from Explore Recipes or Saved Recipes to return. If a different recipe is already in progress, the app opens that session for you to finish or cancel.

Choose **Finish** on the final step to update Cooked history. **Cancel session** asks for confirmation and leaves history unchanged.

## Phase 10.1 session API

Use authenticated requests under `/api/v1/cooking-sessions`. Responses contain `data.session` and are private and uncached. Each account can have one unfinished session, including a paused session.

| Method | Path | Purpose |
|---|---|---|
| POST | `/` | Start with a published `recipeId` and optional integer `servings` from 1 to 50. Returns 201. |
| GET | `/current` | Load active or paused progress. Returns a null session when none is open. |
| GET | `/:id` | Read an owned session, including a finished one. |
| PATCH | `/:id` | Submit an action and the version from the latest session response. |

For example, start with `{"recipeId":"665000000000000000000001","servings":3}` using a real published recipe ID. The session includes scaled ingredients, allergens, steps, elapsed seconds, timestamps, status and version. The one-based `step` starts at 1. Render `steps[step - 1]`. Ingredients are already scaled.

Submit `{"action":"next","version":0}` to advance from the initial step. Replace local state with the returned session after each action.

- Active sessions accept **next**, **previous**, **pause**, **cancel** and, at the final step, **complete**.
- Paused sessions accept **resume** or **cancel**. Elapsed time excludes paused intervals.
- Completion updates Cooked history using the original completion time. Retry the identical completion request after an interrupted response. Cancellation leaves history unchanged.
- Both terminal states release the account for a new session. Neither changes pantry stock or the food diary.

Invalid input returns 400, missing or inaccessible resources return 404, and a saved dietary conflict at start returns 422. On 409, reload progress before another action. Recipe content and dietary checks reflect the time of starting. Cancel and start again to pick up later changes.

## Phase 10.10 verification

From the project root, install the project dependencies and ensure Google Chrome and MongoDB at `127.0.0.1:27017` are available. Run the same check as CI.

```powershell
npm.cmd run verify:cooking
```

The command validates nutrition reference data, runs lint and both test suites, builds the frontend and exercises the app in headless Chrome. It enables the MongoDB integration tests automatically. The cooking tests and browser workflow use temporary databases. The command stops on failure and prints `PASS Phase 10 guided cooking verification` after all checks pass.

| Phase | Automated coverage |
|---|---|
| 10.1 | Account isolation, concurrent starts, recipe snapshots and stale writes |
| 10.2 | Scaled ingredients, step boundaries, completion and cancellation |
| 10.3 | Timer limits, independent controls, expiry and restoration |
| 10.4 | Speech opt-in, speed, repeat, cancellation and error handling |
| 10.5 | Command matching, permission errors and microphone shutdown when hidden |
| 10.6 | Available alternatives, compatible measures and preference conflicts |
| 10.7 | Sign-in, dashboard recovery, lost responses and reconnection |
| 10.8 | Confirmed deductions, batch order, skipped stock and retries |
| 10.9 | Fractional portions, duplicate prevention and interrupted Cooked history recovery |

If completion saved but the history write failed, reopening that session retries the pending history write with the original completion time. Successfully recorded sessions do not recreate history after it is cleared.

Chrome uses simulated speech and mobile viewport sizes. On a physical device, check audible narration and timer chimes, recognition accuracy, permission prompts and the microphone indicator after leaving the screen.
