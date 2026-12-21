# FridgeChef AI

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
- **Framer Motion** (accessible, reduced-motion-aware animations)
- **Lucide React** (icons)
- **Recharts** (ready for future nutrition/analytics)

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
| GET | /api/v1/pantry | List batches, newest first |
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

## Recipe images

The 102 built-in recipes use locally bundled, AI-generated serving illustrations. Garnishes and portions may differ from the ingredient list. The images do not establish allergen or dietary compatibility.

For a new recipe, add a landscape JPEG at `frontend/src/assets/recipes/<slug>.jpg` and rebuild the frontend. Catalog recipes use their original catalog key even after a slug change. Discovery, bookmarks and recipe dialogs share the same image. Unavailable images fall back to a cooking pot icon.

## Saved Recipes

Select the bookmark on a recipe card or in its detail dialog. Open **Saved Recipes** at `/app/saved` to search and filter your collection. Removing a bookmark offers **Undo** until you dismiss the message, change another bookmark or leave the page. Bookmarks belong to your account and persist across sessions.

## Ingredient nutrition

Run `npm run check:nutrition` to validate the local reference, then `npm run seed:nutrition` to insert missing entries into the configured MongoDB database. See [Nutrition data and API](docs/nutrition.md) for sources, units and lookup examples.

## Planned work

Nutrition, meal planning, shopping lists, guided cooking, chef chat and administration remain planned.
