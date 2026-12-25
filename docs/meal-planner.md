# Meal planner

## Plan history (Phase 8.9)

Choose **Plan history** to review new changes, newest first. Manual scheduling, generated additions, serving edits, moves, replacements and removals are recorded per dish. Previewing does not change history. The scheduled date filter includes both ends of a move. Timestamps use the browser's local time.

Choose **Plan again** on a previous or updated dish to open a copy with its recorded date, meal and servings. Review the current recipe and adjust the destination before saving. The original schedule stays intact. Unpublished recipes and recipes that conflict with current dietary preferences cannot be copied. Select **All dates** to access **Clear plan history**. Confirming permanently removes the signed-in account's history and leaves its planned meals intact.

Authenticated `GET /api/v1/meal-plans/history` takes optional `date=YYYY-MM-DD` and `page=1` parameters. Each page returns up to ten events with before and after values, current recipe availability and a hasMore flag. Authenticated `DELETE /api/v1/meal-plans/history` clears all events for the signed-in account.

History begins when this feature is installed. It stores schedule details and recipe titles, not complete recipe versions. The history write follows the schedule write on standalone MongoDB. If recording fails, the server logs the failure and keeps the successful schedule change.

## Replacement and regeneration (Phase 8.8)

Open a scheduled dish and choose **Change** to pick a recipe manually or **Regenerate saved dish** for a suggestion. Regeneration uses the saved date, meal and servings. Save any schedule edits first. Choose the planning method, pantry matching and nutrition options, then **Preview replacement**. Check the proposed dish and nutrition, choose **Try another** for a different suggestion, or **Confirm replacement** to update the same entry. Closing the preview leaves the original in place.

For an unsaved daily or weekly plan, **Regenerate preview** replaces all proposed dishes and resets checkboxes. Previously shown recipes are excluded for up to 112 distinct IDs. If no alternatives remain, keep the current preview or choose **Back** to start over. Existing scheduled dishes stay unchanged. AI retries count against the hourly preview limit.

The authenticated preview endpoint accepts optional `exclude` recipe IDs and an `original` object containing the entry ID, date, meal, servings and recipe ID. Replacement ranking omits the outgoing dish from pantry and nutrition totals and excludes recipes already in that slot. The authenticated `POST /api/v1/meal-plans/replace` endpoint takes start, days, pantry, original and the proposed recipeId. It checks eligibility again, including pantry-only stock when requested, without another provider call. A conditional update rejects changed originals and preserves other entries in the same slot.

## Moving meals (Phase 8.7)

Drag the grip beside a dish to another day in Week view or another meal in Day view. Hold near the top or bottom of the window to scroll. Release outside a destination or press Escape to cancel. To change both the date and meal together, select the dish to edit it.

You can also tap the grip and select a destination button. With a keyboard, focus the grip, press Enter, use the arrow keys and press Enter again. The planner keeps servings unchanged and updates planned nutrition after the move succeeds. Duplicate recipes in the same slot are rejected. Unavailable or conflicting dishes must be replaced or removed through the editor.

## Nutrition goals (Phase 8.6)

Save daily targets in **Nutrition**, then open **Meal Planner**. Day view shows planned nutrition. In week view expand any populated day's summary. Each dish contributes one personal serving, including optional ingredients. Batch size scales pantry requirements only. Estimates use current recipe data. Missing reference values or unavailable dishes make affected totals unknown. Scheduling never logs food, and diary entries are excluded from projections.

**Generate plan** uses saved goals by default. Clear the goal checkbox to compare values without changing recipe ranking. Existing dishes and earlier suggestions count toward each date separately. Review the projected totals before saving. Unchecking a suggestion updates the projection without regenerating the others.

The local ranking rewards contributions to remaining energy, protein, carbohydrate, fat and fiber goals. It penalizes energy and sodium excess and missing tracked values. Sodium is an upper limit. Preferences, available ingredients, variety and Gemini choices can also affect selection. Fully stocked recipes take priority when pantry matching is enabled. Targets guide ranking and are not guaranteed. No target values or diary entries are sent to Gemini.

Plan reads include current targets and per-serving recipe values. The preview endpoint accepts optional boolean `useGoals` and returns `goalsApplied`, `targets`, `existing` nutrition values and proposed entries. Save only the four scheduling fields for each selection.

## Dietary and allergy filtering (Phase 8.5)

Review **Dietary filters** in the day or week view. Use **Edit preferences** to update your diet, allergies or excluded ingredients in Settings. Without a saved profile, no personal restrictions apply.

The planner checks the recipe diet, declared allergens, ingredient names and categories, including optional ingredients. Manual search and saved recipe search hide known conflicts before pagination. Manual scheduling checks restrictions again on the server. Automatic generation also considers the saved maximum cooking time and rechecks eligibility before saving.

Changes to recipes or preferences can affect existing meals. When you load the plan, flagged dishes remain visible. Select one to review the reason, then choose **Change** to replace it or **Remove** to delete it. Ordinary edits are blocked while a conflict remains.

These checks depend on the available recipe data and matching rules. They can miss ingredients, aliases and cross-contact risks. A dish without a flag is not certified allergen-free.

Plan list responses include `filters` (null without a profile). Published dish previews include `recipe.compatibility` with status and conflict details. Manual create and update return HTTP 422 with `MEAL_RESTRICTION_CONFLICT` for known conflicts. The planner uses `compatibleOnly=true` on both recipe matches and saved recipes. Unfiltered browsing remains available outside the planner.

## Pantry-based generation (Phase 8.4)

Under **Generate plan**, choose **Prefer pantry ingredients** to prioritize fully stocked dishes and see estimated shortages for partial matches. **Pantry only** leaves slots empty when the required ingredients are unavailable. **Ignore pantry** uses the previous preference ranking. These settings work with local and Gemini generation. Raw inventory quantities and batch dates stay on the server. Recipe order can reflect pantry matches.

The planner uses current, positive, unarchived stock. A batch must still be within its expiry date on the meal date. Existing published dishes in the selected period take priority. Remaining quantities are allocated in date and meal order, using earliest expiry first. Optional ingredients are excluded. Coverage averages the available fraction of each required ingredient, capped at 100% per ingredient. Mass, volume and pieces are separate. Preview estimates include all suggested dishes even if you later uncheck some.

The preview endpoint accepts optional `pantry` values `prefer`, `only` or `off`. Existing API clients default to off. The UI defaults to prefer. Pantry previews include per-entry readiness, percentage coverage and missing amounts. For pantry-only saves, send `pantryWindow` with the same start and days as the preview alongside entries. The server rechecks quantities and skips dishes with insufficient stock. These estimates do not reserve or consume stock and cannot guarantee availability across concurrent changes or plans outside the selected window.

## Personalized generation (Phase 8.3)

Choose **Day** or **Week**, then **Generate plan**. Choose meals and optionally override the serving count. A blank count uses the saved default or one serving. Preview the plan, uncheck unwanted dishes and save. Existing slots are skipped. Closing the preview discards it.

The server checks published recipes against saved diet, exclusions, allergies and cooking time. It ranks candidates using cuisine, cooking experience and protein preference and sends up to 60 options to Gemini. Without a profile, no personal restrictions apply. Review ingredients and allergens before cooking.

Gemini uses the backend's existing Gemini configuration. It receives only the ordered meal types and ranked recipe indices, titles, cuisines and durations. The server validates every returned index. If credentials are missing, a call fails or the output is invalid, the preview identifies the local fallback. Local mode skips the provider entirely and rotates through ranked recipes. AI previews are limited to 15 per account per hour per server process.

Both endpoints require authentication under `/api/v1/meal-plans`.

- `POST /preview` accepts the example below and returns entries with a source of gemini or local. Empty previews give a reason of full or no_matches. Previewing makes no database changes.
- `POST /apply` accepts an entries array of 1–28 dishes using the four fields from the create endpoint. Send only selected dishes and omit preview metadata. The server rechecks recipe eligibility and occupied slots, then returns added and skipped counts. Writes are individual. If interrupted, reload and retry remaining slots. Concurrent edits can add different dishes to a slot.

```json
{"start":"2028-02-28","days":7,"meals":["breakfast","lunch","dinner"],"mode":"ai","servings":2}
```

## Daily and weekly views (Phase 8.2)

Open **Meal Planner** in the sidebar. Weeks start on Monday. Select a date, use the arrows to move by a day or week, or choose Today. Select a weekday heading to see its four meal slots. The URL retains your view and selected date across reloads.

Choose **Plan meal** or add a dish directly to a day or meal slot. Search the catalog by recipe or ingredient, optionally restrict results to saved recipes, select a dish and set servings. Check ingredients and allergens before cooking.

Select a planned dish to change its date, meal, servings or recipe. **Remove** asks for confirmation. If a recipe is unavailable, replace or remove it. Planning leaves your diary and pantry unchanged.

## API (Phase 8.1)

All routes use the signed-in account under `/api/v1/meal-plans`. Responses use the standard success envelope and private, no-store caching. Plans are independent of diary entries, pantry stock and cooking history.

| Method | Path relative to base | Result |
| --- | --- | --- |
| GET | `?start=2028-02-28&days=7` | Inclusive start, end and ordered entries. Use 1 for a day or 7 for a week. Default is 7. |
| POST | Base | Create one dish and return the entry with status 201 |
| GET | `/:id` | Read one planned dish |
| PATCH | `/:id` | Change one or more fields, including the date, meal or recipe |
| DELETE | `/:id` | Remove the entry with status 204 |

Example request body for a published recipe (substitute its actual ID)

```json
{
  "date": "2028-02-29",
  "meal": "dinner",
  "recipeId": "64ef12345678901234567890",
  "servings": 2
}
```

Dates are calendar dates without a time zone. A week begins on the requested date. Entries are sorted by date, then breakfast, lunch, dinner and snack. Empty slots have no entries. Each entry includes its ID, the four fields above and a recipe preview with title, imageKey and totalMinutes. A null preview means the recipe is currently unavailable. Users can replace it or delete the entry.

Servings must be whole numbers from 1 to 50. Several recipes can share a slot. A unique MongoDB index on account, date, meal and recipe rejects duplicate dishes with 409. Change servings to adjust an existing dish. Invalid input returns 400. Missing or inaccessible entries and unavailable recipe selections return 404.

## Phase 8.10 verification

Use Node 22 with dependencies installed at the project root and in both application directories. Start MongoDB on 127.0.0.1 port 27017 and install Google Chrome. From the project root run

```powershell
npm.cmd run verify:planner
```

The command validates nutrition references, runs both linters and test suites, builds the frontend and exercises the app in headless Chrome. The shared runner enables the pantry, recipe, planner and nutrition database tests. Tests use temporary databases. The final success line is `PASS Phase 8 meal planner verification`.

| Phase | Automated checks |
| --- | --- |
| 8.1 | Authentication, input validation, account isolation, duplicate prevention and concurrent submissions |
| 8.2 | Day and week navigation, mobile layout, retry, unavailable dishes and persistence |
| 8.3 | Provider response validation, local fallback, selective saves and retrying a batch |
| 8.4 | Expiry, portions, stock allocation, shortages and variety when candidates repeat |
| 8.5 | Profile changes, optional allergens, saved recipe filtering and blocked edits |
| 8.6 | Daily estimates, missing nutrients, sodium limits and diary separation |
| 8.7 | Keyboard cancellation, drag between dates, duplicate handling and nutrition updates |
| 8.8 | Regeneration, replacement, stale previews and persistence |
| 8.9 | Before and after snapshots, pagination, date filters, replanning and clearing history |

The full-week scenario schedules 28 dishes from December 31, 2040 through January 6, 2041. The API test verifies that retries add no duplicate dishes or history records. The browser test reloads the saved week at mobile width and checks the final day's four meals.

Provider tests use simulated responses. The browser workflow uses local generation and an empty provider key. A passing run does not verify live Gemini credentials, physical touch devices or production infrastructure.
