# FridgeChef AI

[Run a user acceptance session](docs/user-acceptance.md)

[Release verification and sign-off checklist](docs/release-verification.md) · Run `npm run verify:release` from a clean checkout.

> **Scan. Discover. Cook.** — *Cook Beyond Limits.*

FridgeChef AI is a production-oriented, modular AI-powered smart kitchen web application designed to help users scan kitchen ingredients using photographs, manage their digital pantry, and receive personalized recipe recommendations.

---

## Current features

Register, sign in, complete onboarding and edit your profile and dietary preferences. Open /app/scan to enter ingredients manually or capture a photo. Review and confirm detected ingredients and manage scan history at /app/scans. Recipe pages show sample data.

## Technology Stack

### Frontend
- **React 19** + **Vite** (JavaScript)
- **Tailwind CSS** (custom design tokens)
- **React Router** (`react-router-dom`)
- **Axios** (centralized API client with interceptors)
- **Zustand** (global state management)
- **CSS animations** with reduced-motion support
- **Lucide React** (icons)
- **Sharp** for build-time recipe image optimization

See [frontend performance](docs/frontend-performance.md) for build measurements, cache configuration and browser recovery checks.

### Backend
- **Node.js** (LTS / ES Modules) + **Express.js**
- **MongoDB** + **Mongoose** (`fridgechef_db`)
- **Zod** (environment & request validation)
- **Helmet**, **CORS**, **Morgan** (security & structured request logging with credential redaction)

---

## Repository Structure

```text
FridgeChef-AI/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/{images,icons,fonts}/
│   │   ├── components/{common,ui,forms,navigation}/
│   │   ├── layouts/
│   │   ├── pages/{public,auth,user,admin}/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── store/
│   │   ├── routes/
│   │   ├── constants/
│   │   ├── utils/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── services/{ai,recommendation,nutrition}/
│   │   ├── constants/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   ├── scripts/
│   ├── .env.example
│   └── package.json
├── docs/
├── .github/workflows/
├── .gitignore
├── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 20.0.0`
- **npm** `>= 10.0.0`
- **MongoDB** (local MongoDB instance or MongoDB Atlas connection string)

---

## Setup & Installation

1. **Install all dependencies** (root, backend, and frontend):
   ```bash
   npm run install:all
   ```

2. **Configure environment variables**:
   - Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` (local `mongodb://127.0.0.1:27017/fridgechef_db` or Atlas URI).
   - Start MongoDB before running the backend. Check /api/v1/ready for HTTP 200.
   - Set JWT_ACCESS_SECRET in backend/.env to a random secret of at least 32 characters.
   - For photo recognition set GEMINI_API_KEY in backend/.env. GEMINI_MODEL is optional. Restart the backend after changes. Keep credentials out of frontend files. Camera access requires localhost or HTTPS and browser permission.
   - Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`).

3. **Start development servers** (runs both backend & frontend concurrently):
   ```bash
   npm run dev
   ```

---

## Local URLs

- **Frontend:** `http://localhost:5173`
- **Backend Server:** `http://localhost:5000`
- **API Base URL:** `http://localhost:5000/api/v1`

---

## System API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1` | Application metadata (`FridgeChef AI`, version, running status) |
| `GET` | `/api/v1/health` | Server health, uptime, and ISO timestamp |
| `GET` | `/api/v1/ready` | Live MongoDB readiness check (`200` connected / `503` unavailable) |

---

## Scripts

- `npm run dev` — Run backend and frontend concurrently
- `npm test` — Run backend and frontend Vitest test suites
- `npm run lint` — Run ESLint across backend and frontend
- `npm run build` — Build production frontend bundle (`frontend/dist`)

---

## UI/UX Design System

- **Backgrounds:** `#0D0D12` (primary), `#131319` (secondary), `#18181F` (surface), `#202027` (elevated)
- **Accent:** `#FFD600` (Electric Yellow), `#EBC400` (hover)
- **Typography:** `Manrope` (ExtraBold/Bold headings & SemiBold buttons) + `Inter` (body)

---

## Application APIs

All paths below use /api/v1.

- Accounts use POST /auth/register, /auth/login, /auth/refresh, /auth/logout, /auth/logout-all and /auth/change-password.
- Profiles use GET and PATCH /me. Preferences use GET and PUT /preferences and POST /onboarding/complete.
- Scans use POST /scans or /scans/manual, GET /scans, GET and DELETE /scans/:scanId and POST /scans/:scanId/confirm.
- Use GET /scans?view=summary for compact history. See [backend performance](docs/backend-performance.md) for pagination, caching and index rollout.

## Kitchen dashboard

Open /app after onboarding. Add an ingredient directly, start a scan or open a stock, expiry, category or storage card to see those batches in My Pantry. The overview refreshes after a quick add, on return to the tab, every minute while visible and when you select the refresh control.

Counts include empty batches. Expiry alerts show up to five batches with stock remaining that are expired or due within three days. Recent activity includes the five newest batches and four most recent camera or upload scans. The waste chart counts discard entries by day over the last seven Indian calendar days, including today. Quantities stay grouped by unit and include records for deleted batches.

## My Pantry

After onboarding, open **My Pantry** in the sidebar or visit `/app/pantry`. Add each batch separately, even when another batch has the same name. Use the pencil to change quantities, dates and notes. The trash icon opens a confirmation before deleting a batch.

Search, category and storage filters apply to the grid and list. Summary counts cover the whole pantry. Adding a batch clears filters so the newest batch is visible.

### Stock, dates and waste

- Use + or − to adjust by one displayed unit, capped at zero and the maximum batch quantity. Use **Consume** for a specific amount or leave the full quantity selected to finish a batch. Empty batches remain available for restocking.
- Use **Move** to change storage. Use **Log waste** to deduct an amount and record why it was discarded. Editing, consuming or deleting a batch does not count as waste.
- **Waste history** shows dated records and all-time totals grouped by the original unit. A deleted batch with waste records is archived outside active inventory so the history survives.
- Combine stock, expiry, location and category filters with search. Expiry sorting places undated batches last. Quantity sorting compares the numbers in their displayed units without conversion. Dates use India Standard Time.

## Pantry API

All routes require a bearer access token. Each record represents a separate batch owned by the signed-in user. An unknown item and another user's item both return 404.

| Method | Path | Result |
| --- | --- | --- |
| POST | /api/v1/pantry | Create a manual batch (201) |
| GET | /api/v1/pantry | List batches, newest first. Add `includeSummary=true` for account totals |
| GET | /api/v1/pantry/summary | Count totalItems, expiringSoon, expired, lowStock and outOfStock |
| GET | /api/v1/pantry/dashboard | Kitchen overview, expiry alerts, distributions, recent activity and weekly waste |
| GET | /api/v1/pantry/waste | Paginated waste entries and totals by unit |
| POST | /api/v1/pantry/:itemId/stock | Adjust stock using the current batch version |
| GET | /api/v1/pantry/expiring | List batches expiring today through three days ahead, earliest first |
| GET | /api/v1/pantry/:itemId | Read one batch |
| PATCH | /api/v1/pantry/:itemId | Change one or more editable fields |
| DELETE | /api/v1/pantry/:itemId | Remove one batch (204) |

Stock requests require `version` from the batch, positive `quantity` and `action` (increase, decrease, consume or waste). Waste requires a reason (expired, spoiled, surplus, damaged or other). If the version is stale, refresh the batch before retrying. PATCH also accepts a version.

List filters include `stock` (in_stock, low_stock, out_of_stock) and `expiry` (expired, expiring_soon, fresh, unknown). The `sort` options are newest, oldest, expiry, name, storage, quantity_asc and quantity_desc.

Example batch creation body

```json
{
  "name": "Milk",
  "quantity": 500,
  "unit": "ml",
  "category": "dairy",
  "storageLocation": "refrigerator",
  "lowStockThreshold": 200
}
```

Only name, quantity and unit are required. Use the scanner's categories and units. Storage locations are refrigerator, freezer, pantry (default), countertop and other. Optional notes accept up to 500 characters. Set purchaseDate and expiryDate to YYYY-MM-DD or null. Expiry uses the Asia/Kolkata calendar. A missing date gives unknown expiry. Quantity must start positive. A PATCH can set it to zero for out_of_stock. Positive quantities at or below the configured threshold count as low_stock. Expiry counts include all batches regardless of stock.

Single-record responses use `data.item`. Both lists return `data.items` and `data.pagination`. Query parameters include search (literal substring), category, storageLocation, page (default 1) and limit (default 20, maximum 100).

To include the live pantry tests in PowerShell, start local MongoDB on port 27017 and run these commands from the project root. The tests create and remove a uniquely named test database.

```powershell
$env:PANTRY_MONGO_TEST = '1'
npm.cmd run test:backend
Remove-Item Env:PANTRY_MONGO_TEST
```

## Import a confirmed scan

Open a confirmed camera, upload or manual record in Scan History and choose **Add to Pantry**. Select ingredients, check the quantities and units, and choose storage and optional expiry dates. Each ingredient defaults to a new batch. Choose an existing batch to merge when its normalized name, category, storage location and expiry date match. The importer accepts identical units and converts g/kg or ml/l. Unchecked ingredients remain available later.

- GET /api/v1/pantry/import-scan/:scanId returns matching batches and imported row indexes.
- POST /api/v1/pantry/import-scan accepts a scanId and an items array. Each item contains the zero-based confirmed row index, quantity, unit, storageLocation and optionally expiryDate and mergeInto (existing batch ID).

The server validates the selection before applying it. Standalone MongoDB saves each ingredient separately. If interrupted, reopen the import and retry. The server records completed rows and skips them on repeat requests. Deleting an imported batch does not reset the scan. Deleting the scan leaves the pantry intact.

## Phase 5.6 verification

Run `npm run test:pantry` from the project root for the production-bundle Chrome workflow. See [Pantry verification](docs/pantry-verification.md) for prerequisites, coverage, and device checks.

## Recipe catalog API

The [recipe API guide](docs/recipe-api.md) covers the authenticated catalog, admin publishing workflow, example payload and local MongoDB checks. Run `npm run seed:recipes` to load the [built-in catalog](docs/recipe-catalog.md) into the configured database. Public recipe previews still use the sample data.

Signed-in users can request ranked pantry matches at `GET /api/v1/recipes/matches`. See the [matching rules and filters](docs/recipe-api.md#pantry-matching).

Use `GET /api/v1/recipes/recommendations` for [personalized recommendations](docs/recipe-api.md#personalized-recommendations) based on saved preferences and pantry availability.

## Explore Recipes

Run `npm run verify:recipes` for [Phase 6.10 verification](docs/recipe-verification.md), including local database and browser checks.

After onboarding, open **Explore Recipes** at `/app/recipes`. **For you** uses your preferences and pantry. **All recipes** ranks the published catalog by pantry match without applying personal restrictions. Choose filters and press **Search**. Open a recipe for quantities, shortages, compatibility findings and directions. A complete pantry match only indicates ingredient availability. Review allergen labels separately.

Run `npm run test:pantry` for the signed-in Chrome workflow, including recipe discovery and mobile detail checks with an isolated seeded catalog.

## History and reviews

In **Explore Recipes**, select **Recently viewed** for recipes opened while signed in or **Cooked** for recipes completed with **Finish**. Each view keeps the latest date per recipe. **Clear history** removes both lists after confirmation and preserves bookmarks and reviews. Finishing a recipe leaves pantry quantities unchanged.

Open **Reviews** in a recipe to give it one to five stars. A comment is optional. Signed-in cooks can read reviews without seeing account names. You can update or delete your own rating and comment. Recipe cards show the average and number of ratings.

## Backend verification

Start MongoDB on `127.0.0.1:27017` and run `npm run verify:backend` from the repository root. This runs backend lint and enables the account, pantry, recipe and nutrition database tests in addition to the default suite. The command supplies a temporary signing secret and an empty Gemini key to the test process. No running frontend or API server is required.

The account suite creates a uniquely named local database, waits for the unique email index and drops its own database during teardown. It checks simultaneous registrations, profile persistence, validation, account isolation, password changes and global logout. The HTTP contract suite checks protected routes, request IDs, CORS, parser limits and unexpected database errors.

Changing a password invalidates prior access and refresh tokens and issues a new session. Signing out everywhere invalidates both token types for that account. Ordinary logout continues to revoke the current refresh session.

## Frontend verification

Run `npm run verify:frontend` from the repository root for frontend lint, Vitest, the production build and bundle budgets. These checks run without a live API. Use `npm run test:pantry` for the separate Chrome workflow with local MongoDB and synthetic accounts.

For a focused account regression check, run `npm --prefix frontend test -- src/test/AccountRoutes.test.jsx src/test/SessionState.test.js`. The route tests exercise the sign-in and registration forms, pending sessions, onboarding, administrator access and return URLs. The state tests control response order to verify that delayed requests cannot repopulate cleared auth state or retry a request under a different login.

## Integration verification

Run `npm run verify:integration` from the repository root with dependencies installed in all three packages, Chrome available and local MongoDB listening on `127.0.0.1:27017`. No running app, provider key or live account is needed.

The suite in `backend/integration` bundles the frontend authentication store and API services in memory. Chrome and Express communicate over two ephemeral loopback ports to exercise credentialed CORS, cookies, token renewal, file uploads and the normal HTTP error path. Each test uses its own browser context and synthetic account. Teardown drops only the uniquely named integration database and closes both servers.

The tests cover session restoration and global logout, interrupted and stale stock changes, reviewed scan imports, duplicate prevention, account isolation, manual recovery and AI Chef history. Only the external Gemini SDK calls use scripted responses. Image processing, provider response validation, retries, database writes and frontend request handling run locally. Live model quality and rendered UI journeys are separate checks.

## End-to-end verification

Run `npm run verify:e2e` from the project root with dependencies installed, Chrome available and MongoDB running on `127.0.0.1:27017`. The runner builds the app in memory and starts a local Express server. It seeds the shared recipe and nutrition catalogs in a temporary database. Each journey creates its own account and personal records through the rendered application. The runner closes Chrome and drops its test database on teardown.

Both desktop Chrome and a touch-enabled 375 × 812 viewport follow the same sequence.

1. Register from the homepage, finish onboarding and verify the empty dashboard.
2. Enter 500 g of paneer manually in the scanner and import the confirmed batch.
3. Find and save Paneer Bhurji, schedule two servings from saved recipes and reload the planner.
4. Start cooking, pause on step two, sign out and verify that opening the dashboard requires authentication. Sign back in, resume and finish the dish.
5. Log 1.25 servings, confirm the pantry deduction and reload. Verify one diary entry and one batch with 300 g remaining. Stock reflects the two servings cooked, while the diary reflects the portion eaten.

The journey fails on uncaught page exceptions, server errors, horizontal overflow at checkpoints or missing expected results. The separate `npm run test:pantry` regression suite includes camera simulation, unavailable AI recovery, shopping, nutrition, reviews and administration. Run `npm run verify:integration` for simulated provider replies and `npm --prefix frontend run test:pwa` after a build for service worker behavior.

## Browser verification

Run `npm run verify:browsers` for signed-in desktop and touch journeys across Chrome, Edge, Firefox and WebKit. See [browser verification](docs/ui-verification.md#phase-176-browser-verification) for prerequisites, selecting a subset and native Safari checks.

## Local performance testing

Run `npm run verify:performance` with MongoDB running locally. The benchmark exercises the local API with up to ten synthetic users. See [workload, results and limitations](docs/performance-testing.md).

## Recovery testing

Run `npm run verify:recovery` from the repository root with backend dependencies installed and `mongod` available on PATH. The drill creates its own local MongoDB and API processes, simulates a lost write response, stops and restarts the test database, restarts the API and verifies a restored cold backup. See [recovery testing](docs/recovery-testing.md) for coverage and limitations.

## AI verification

Run `npm run verify:ai` from the repository root with local MongoDB running. This suite uses synthetic inputs and simulated provider responses. It clears the Gemini key in the test process and enables the temporary conversation database. These tests also run as part of `npm run verify:backend`.

For an optional live check, configure `GEMINI_API_KEY` in the untracked `backend/.env` and run `npm run verify:ai:live`. This sends fixed prompts and a generated illustration to the configured Gemini model and can incur charges. It runs separately from CI. It loads no account records or user photos. The first check stops the run if the chat response fails. The remaining checks cover the following cases.

- A two-serving recipe must have three steps, include carrots and pass the recipe schema and saved ingredient restriction checks for a synthetic vegan profile.
- The illustration should yield tomato and carrot without extra labels. This single sample does not establish recognition accuracy on real photographs.
- The planner should select breakfast oats and tomato rice for the two supplied slots.

Live checks report timings and outcomes. Model responses may vary. Ingredient checks cannot certify allergen safety or the accuracy of generated nutrition estimates. The simulated tests cover malformed JSON, invalid measurements, incomplete responses, blocked content, duplicate detections, quota errors, bounded retries and cancellation at timeout.

## Public site

See [UI and performance verification](docs/ui-verification.md) for browser coverage, local performance measurements and the remaining device checks.

The landing page uses six responsive screenshots from a synthetic test kitchen. Use only reviewed demo data when replacing the tour images. Run `npm run build` and `npm run test:landing` inside `frontend` to verify the tour and footer routes in Chrome.

Set `VITE_SUPPORT_EMAIL` to a monitored public contact address before building to enable the email link on `/support`. The page also links to the project's public GitHub issues. Confirm reporting is enabled before launch. Review `/privacy` and `/terms` against your deployment, provider arrangements and operator details before publishing.

## Recipe images

The 102 built-in recipes use locally bundled, AI-generated serving illustrations. Garnishes and portions may differ from the ingredient list. The images do not establish allergen or dietary compatibility.

For a new recipe, add a landscape JPEG at `frontend/src/assets/recipes/<slug>.jpg` and rebuild the frontend. Catalog recipes use their original catalog key even after a slug change. Discovery, bookmarks and recipe dialogs share the same image. Unavailable images fall back to a cooking pot icon.

## Saved Recipes

Select the bookmark on a recipe card or in its detail dialog. Open **Saved Recipes** at `/app/saved` to search and filter your collection. Removing a bookmark offers **Undo** until you dismiss the message, change another bookmark or leave the page. Bookmarks belong to your account and persist across sessions.

## Ingredient nutrition

Run `npm run verify:nutrition` from the project root for [Phase 7 verification](docs/nutrition-verification.md).

Open **Nutrition → Food diary** to record food from a label or check daily totals against your saved goals. For recipes, use **Nutrition → Log meal** and enter how many servings you ate. Logging food leaves pantry stock and cooking history unchanged.

Open **Nutrition** at `/app/nutrition` to save daily goals. Set any combination of energy, protein, carbohydrates, fat, fiber and a sodium limit. The optional adult maintenance energy calculator runs in the browser. Only targets you save are sent to the backend. Recipe nutrition shows each available value as a percentage of the corresponding saved goal.

In **Explore Recipes** or **Saved Recipes**, open a recipe and expand **Nutrition** under Ingredients. Switch between **Per serving** and **Whole recipe** to compare energy, macros, fiber, sodium and ingredient contributions. Adjust servings to scale the batch. Missing values appear as unavailable.

Run `npm run check:nutrition` to validate the local reference, then `npm run seed:nutrition` to insert missing entries into the configured MongoDB database. See [Nutrition data and API](docs/nutrition.md) for sources, units and lookup examples.

## Planned work

Open **Nutrition reports** to review a calendar week or month, inspect daily values and download the report as a CSV file.

Open **Personalized insights** for seven-day comparisons, alerts against your saved sodium limit and recipe ideas based on your remaining goals, pantry and preferences.

Expand **Nutrition trends** to explore 7 or 30 days of intake, compare daily totals with current goals and open a selected date in the diary.

Use **Plan history** in the meal planner to review changes, filter by scheduled date and copy a dish into a new slot.

Run **npm run verify:chef** for [Phase 11.10 verification](docs/chef-chat.md#phase-1110-verification-and-usage). CI uses simulated Gemini responses. The optional **npm run verify:chef:live** sends up to two synthetic requests to the configured Gemini model and may consume paid quota.

Run `npm run verify:cooking` for [Phase 10.10 verification](docs/guided-cooking.md#phase-1010-verification), including cooking session recovery, timers, simulated voice controls and confirmed pantry and diary updates.

Run `npm run verify:shopping` for [Phase 9.10 verification](docs/shopping-lists.md#phase-910-verification), including interrupted transfer recovery and shopping list export checks.

Run `npm run verify:planner` for [Phase 8.10 verification](docs/meal-planner.md#phase-810-verification), including a full seven-day plan across New Year.

Open **Meal Planner** at `/app/meal-planner` to [schedule recipes or generate a personalized plan](docs/meal-planner.md). Choose Gemini or local generation, review the suggestions and save selected meals.

Use **Export, print or share** on a shopping list to download a CSV, print a checklist or share a text snapshot. Review the selected rows and optional notes before sharing.

After shopping, check purchased items and choose **Transfer to pantry**. Review the groceries and storage location before adding them as separate pantry batches.

New groceries are grouped by category automatically. Select **List order** for the original sequence or edit an item to change its category.

Shopping lists combine duplicate ingredients with compatible units. Open **Combined quantities** to review the totals before importing. Checked purchases stay separate.

Recipe and meal plan shopping previews automatically subtract usable pantry stock. Turn off **Subtract pantry stock** for full quantities. Shopping leaves your inventory unchanged.

In **Meal Planner**, choose **Shop this day** or **Shop this week** to review ingredients scaled to your scheduled servings and save them to a shopping list.

Use **Add to shopping list** in a recipe’s Ingredients tab to send selected ingredients to a new or existing list. Open **Shopping List** at `/app/shopping-list` to [manage grocery lists and track purchases](docs/shopping-lists.md).

On the cooking completion screen, use **Log your portion** to preview nutrients for the servings you ate and save them to your food diary. This is separate from pantry confirmation.

After finishing a recipe, review the listed batches and choose **Confirm deduction** to [update your pantry](docs/guided-cooking.md#phase-108-confirmed-pantry-consumption). Uncheck ingredients you skipped or substituted.

Choose **Pause & exit** to save cooking progress and return to the dashboard. Use **Return to cooking** to reopen the session after signing back in. See [session recovery](docs/guided-cooking.md#phase-107-session-recovery).

In Guided Cooking, open **Find substitutes** to review ingredient alternatives, serving-adjusted quantities, pantry availability and listed allergens.

Enable **Voice commands** in Guided Cooking for hands-free step navigation, pause, resume and repeat. Say **Stop listening** to turn off microphone access. Browser support varies.

Select **Voice guide** in Guided Cooking to hear each instruction, repeat a step or adjust narration speed. Speech starts off and requires a supported browser.

Guided Cooking supports up to eight named countdowns. Timers continue when you pause the recipe. Keep the screen open for alerts and enable sound for a chime.

Open **AI Chef** at `/app/ai-chef` for [saved cooking conversations](docs/chef-chat.md). The chat sends your question and up to four recent exchanges to Gemini. Select **Cook from pantry** to include available stock in one question. Check **Use my preferences** to share dietary settings and daily targets for one message. Select **Generate recipe** and then **Save recipe** to keep a private copy in **Saved Recipes > AI Chef recipes**. Review quantities to shop for missing ingredients and confirm pantry and diary updates after cooking. Completed sessions appear in **Explore Recipes > AI Chef history**. Choose **Start cooking** on either card for step guidance and timers. Resume from the dashboard. Open History to search, pin, resume, rename or delete a saved chat. Edit and resend questions, regenerate replies or dictate a draft in supported browsers. Recipe cards support serving adjustments, and saved favourites appear first.

Choose **Start cooking** in a recipe to [follow the guided steps](docs/guided-cooking.md). Return through **Current cooking session** on Explore Recipes or Saved Recipes. Administrators can open **Administration** to review recent access events.

## Phase 12.1 administrator setup

From the project root run `npm run admin:setup` in an interactive terminal. The command uses the backend MongoDB connection and the same fridgechef_db database as the API. Enter a name, an unused email address and a new password twice. Password input is hidden. The normal password policy applies (at least 12 characters and at most 72 UTF-8 bytes). There is no default administrator password, public setup endpoint or conversion of existing accounts. Setup refuses a second initial account or an existing administrator, including a disabled one.

Open [Administration](http://localhost:5173/admin) and sign in. The sidebar entry appears for administrators. The API checks the current database role and account status on each request. Confirm your password to view the 25 latest events. The activity panel hides after two minutes or when you select **Hide activity**. Confirmation applies to that request only. Five failed attempts within 15 minutes trigger a per-account limit on that server process.

**GET /api/v1/admin/access** returns the administrator's permissions. **POST /api/v1/admin/activity** requires the current password in the JSON body. The audit collection records actor ID, time, action and outcome for setup, authenticated access decisions and activity confirmations. Never put passwords in URLs or command arguments.

Run `npm run verify:admin` to verify role isolation, setup concurrency, password confirmation, throttling, account changes and the browser flow against temporary MongoDB databases. This command also runs the existing AI Chef and application regression suite.

## Phase 12.2 administrator overview

Open **Administration** at /admin. **Refresh overview** fetches a new snapshot. Only administrators can read GET /api/v1/admin/overview. Each successful access check for the overview is recorded. The existing password confirmation still protects individual activity records.

- Registered accounts include administrators. Active is the enabled account status. The seven-day sign-in count uses the last login timestamp, including registration. Choose 7 or 30 UTC calendar days to chart creation dates of accounts still in the database. Select a bar to read its exact count.
- Catalog recipes, saved AI copies, nutrition reference records, stocked pantry batches, scans and cooking sessions count current database records. Stocked batches have positive quantity and are not archived.
- API and MongoDB indicators describe the last successful snapshot. The Gemini indicator checks for a configured key without sending a billable request.
- Process counters reset at restart and cover one server instance. Server error rate is completed HTTP 5xx responses divided by all completed API responses. The dashboard request in progress is counted after it finishes.
- Gemini counts cover AI Chef, scan attempts and meal planning. Provider token totals and costs only include available metadata. Estimated costs use the configured CHEF_INPUT_USD_PER_MILLION and CHEF_OUTPUT_USD_PER_MILLION rates for the shared model. See the pricing coverage before comparing estimates with your invoice.

Run **npm run verify:admin** to check role restrictions, aggregate data, chart ranges, refresh and responsive layouts.

## Phase 12.3 user management

Open **Administration > User management** to search by name or email, filter by role, account status or pending deletion, and review a user's account and session count. Actions require the acting administrator's current password. Reload details after an account changes. The initial administrator can manage roles and other administrators. Administrators cannot change themselves or the initial administrator.

Suspension, reactivation, role changes and forced sign-out invalidate existing access and refresh sessions. A suspended user cannot sign in until reactivated.

Members can use **Settings > Account deletion** to submit or withdraw a password-confirmed request. Administrators can decline a pending request or permanently remove the account by confirming the target email and their own password. Removal disables the account first, removes associated sessions and application records, and retains audit events with account IDs. If cleanup is interrupted, reopen the disabled account and retry deletion. This workflow does not erase backups or external provider records.

Use **npm run verify:admin** for temporary database integration tests and browser checks.

## Phase 12.4 recipe management

Open **Administration > Recipe management**. Choose published recipes or drafts, search by title or ingredient, and filter by cuisine and diet. Select a card to edit it or choose **New recipe**. Enter a title, servings, prep and cooking minutes, cuisine, diet, difficulty, ingredients and ordered instructions. At least one ingredient must be required and total time must be positive. Check allergens manually and enter them separated by commas.

Select **Preview recipe** to review the image, ingredients, allergens and method. Choose **Save draft** or **Publish recipe**. Published entries can be updated or unpublished with confirmation. Unpublishing saves the current edits as a draft and removes the recipe from the signed-in catalog. The public landing page uses separate sample content. If another editor saved changes, reopen the recipe before retrying.

Images are optional. JPEG, PNG and WebP uploads must meet MAX_IMAGE_SIZE_MB and the 24 megapixel input limit. The backend converts single images to WebP up to 1200 by 900 and stores them with the recipe. Draft images require administrator access. Removing an uploaded photo restores the bundled image when available.

The editor uses GET /api/v1/recipes/editor-options and the existing recipe creation and update endpoints. To include an image, send multipart fields recipe (JSON) and image (file). GET /api/v1/recipes/{recipeId}/photo serves authenticated image requests. Run **npm run verify:admin** for permission, photo processing, version conflict and browser checks.

## Phase 12.5 ingredient management

Open **Admin > Ingredient management** to search by name or alias, filter by category and create or edit ingredients. Choose a category and an optional default recipe unit. Selecting the exact directory name in the recipe editor applies these defaults. Review quantities when changing units. Existing records are left intact.

Use comma-separated aliases for equivalent names only. Scans and pantry matching use these mappings on subsequent authenticated requests. Canonical names and built-in aliases are locked. For ingredients with curated substitutes, uncheck a suggestion to disable it in that direction. Unit and dietary checks still apply.

GET and POST /api/v1/admin/ingredients require administrator access. Changes use a shared revision. Reload after a conflict and reapply your edit. The directory supports up to 1,000 customized entries with 30 additional aliases per entry. Run **npm run verify:admin** from the project root.

## Phase 12.6 nutrition database management

Sign in as an administrator and open **Admin > Nutrition management**. Search for an ingredient or select **Missing** to add a record. Create new ingredient names in Ingredient management first.

Enter energy (kcal), protein, carbohydrate, fat and fiber (g), and sodium (mg) per 100 g of edible food. Leave unknown fiber or sodium blank. Record the source food and HTTPS link. Choose reference, product label or proxy (a similar food). Check the source manually before saving. The editor validates ranges and permits up to 1 g of combined macro rounding above 100 g.

The preview weight only changes the preview. Optional piece and 240 ml cup weights override the bundled values for future calculations. Clearing either override restores its default. Cup weights scale to other volume units. Mass units retain direct conversion. Saved diary entries retain their recorded values.

GET and POST /api/v1/admin/nutrition use the administrator role. Send a null revision for a new entry and the current revision (zero for legacy entries) for edits. Reload after a conflict. Changes record the actor and nutrition record ID in administrator activity. Run **npm run verify:admin** for regression checks.

## Phase 12.7 AI monitoring

Open **Admin > AI monitoring** and choose All features, AI Chef, Ingredient scans or Meal planner. Refresh metrics updates the snapshot without changing the filter. The hourly chart always covers all features. It includes the current partial hour and up to 23 preceding hours since this backend process started. Running multiple servers produces independent reports. Restarting clears the data.

The admin-only GET /api/v1/admin/ai endpoint returns aggregate metrics. No prompts, images, account identifiers, provider error messages or API keys are stored in the monitor. Key configuration indicates presence only. Calls count completed application attempts, including separate scan retries and failed planner attempts that fall back to local planning. Local actions without a provider call are excluded. Duration includes response handling. Failure categories cover timeouts, quota limits, invalid responses, provider authorization and other errors.

Set CHEF_INPUT_USD_PER_MILLION and CHEF_OUTPUT_USD_PER_MILLION in the backend environment for the shared Gemini model and restart the backend to apply changes. Estimates use reported input tokens at the input rate and answer plus thinking tokens at the output rate. Coverage shows how many attempts supplied totals or could be priced. Missing usage can make totals partial. Check provider billing for actual charges.

Run **npm run verify:admin** to exercise permissions, simulated failures, aggregate timing, hourly retention and mobile dashboard controls.

## Phase 12.8 review and rating moderation

Signed-in cooks can open a published recipe, select **Reviews**, and use **Report review** on another cook's rating. Select spam, abuse or harassment, unsafe advice, personal information or other. A report leaves the rating visible for human review. Each account can submit one active report per review, with up to 100 active reports per review. The review list and moderation queue omit author and reporter identities.

Open **Admin > Review moderation**. The queue starts with reported visible reviews. Filter by status and stars or search the recipe title and comment. Dismiss reports to keep a review visible. Hide removes both the comment and its contribution to rating averages. The author can still see, edit or delete a hidden review. Edits leave it hidden. Restore makes the current review visible and clears reports. Permanent deletion removes the review, rating and reports after confirmation. A stale decision requires refreshing the queue.

Moderation actions appear under **Overview > View activity** after password confirmation. Events retain the actor, review identifier, action, outcome and time. Deleting an account removes its reviews and reports. Run **npm run verify:admin** for permission, rating, reporting, conflict, and mobile browser checks.

## Phase 12.9 system monitoring

Open **Admin > System monitoring**. Refresh manually or enable a refresh 30 seconds after each completed check while the panel is mounted. The administrator-only GET /api/v1/admin/system endpoint checks MongoDB with a ping and reports process uptime, CPU, resident memory and JavaScript heap usage. CPU is averaged between samples of at least one second. One fully used core is 100%, so a multithreaded process can exceed 100%.

The 5, 15 and 60 minute views include the current partial minute. Counters cover API v1 traffic including health checks and monitoring requests. Completed response time runs from entry into the API metrics middleware until the response finishes on the server. Slow means at least 1,000 ms. The server error rate divides 5xx responses by all completed requests. 4xx responses and early disconnects are tracked separately. At most 60 minute buckets are kept per backend process, without paths, identities or request bodies. Restarting clears them.

If detailed metrics fail to refresh, the open panel checks /api/v1/health and /api/v1/ready and labels previous readings as stale. Signing in or opening the admin panel still requires database access. Run **npm run verify:admin** for access checks, timing and retention tests, and simulated outage recovery.

## Phase 12.10 administrator verification

Run `npm run verify:admin` from the directory containing this README with local MongoDB on 127.0.0.1:27017 and Chrome available. This is also the CI verification command. It uses temporary test databases and simulated AI responses. It does not require creating an administrator in your application database.

| Coverage | Checks |
| --- | --- |
| Account setup and authorization | Concurrent setup, anonymous access, current database role after demotion, disabled users, session revocation and initial administrator protections |
| Overview and activity | Statistics, date ranges, password confirmation, throttling, two-minute relock, navigation during confirmation and loss of access |
| User management | Search, suspend, reactivate, promote, demote, sign out and deletion requests |
| Recipe, ingredient and nutrition management | Draft and publish workflow, photos, aliases, conflicts, serving conversions and calculated nutrition |
| Monitoring and moderation | Usage counters, pricing coverage, reported reviews, rating changes, database outage fallback and recovery |
| Browser layout | All eight sections at mobile and desktop widths, selected navigation state and uncaught page errors |

The command stops on a failing check. Look for **PASS Phase 12.10 administrator verification** after the browser tests finish. For targeted frontend checks, run `npm --prefix frontend test -- src/test/AdminPage.test.jsx`.

## Phase 16.1 UI audit

Read the [UI audit and prioritized fixes](docs/ui-audit.md). Run **npm run audit:ui** from the project root using the same Chrome and MongoDB setup as Phase 12.10. Open **frontend/ui-audit/index.html** locally to compare 37 views at phone, tablet and desktop widths. The gallery and results.json are generated from synthetic accounts and ignored by Git. A successful audit run indicates completed captures and workflows. Review the findings separately.
