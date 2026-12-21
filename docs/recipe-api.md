# Recipe catalog API

Use a bearer access token for every request. The server reads the current account role from MongoDB. Signed-in users can read published recipes. Admins can also read drafts and manage the shared catalog. The API never grants admin privileges during registration.

Recipes created by the API have source `admin`. The [seed command](recipe-catalog.md) creates records with source `catalog`. Both use the same read and editing routes. The server controls provenance and normalized ingredient names.

| Method | Path | Result |
| --- | --- | --- |
| GET | /api/v1/recipes | Published summaries and pagination |
| GET | /api/v1/recipes/:recipeId | Complete recipe by MongoDB ID |
| GET | /api/v1/recipes/slug/:slug | Complete recipe by slug |
| POST | /api/v1/recipes | Create a recipe, admin only (201) |
| PATCH | /api/v1/recipes/:recipeId | Update fields, admin only (200) |
| DELETE | /api/v1/recipes/:recipeId | Permanently remove a recipe, admin only (204) |

## Create a draft

Send this JSON to POST /api/v1/recipes using an admin account.

```json
{
  "title": "Tomato and Onion Salad",
  "summary": "A quick side dish with fresh tomatoes and sliced onion.",
  "cuisine": "Indian",
  "difficulty": "beginner",
  "diet": "vegan",
  "servings": 2,
  "prepMinutes": 10,
  "cookMinutes": 0,
  "ingredients": [
    { "name": "Tomato", "category": "vegetable", "quantity": 2, "unit": "piece" },
    { "name": "Onion", "category": "vegetable", "quantity": 1, "unit": "piece", "optional": true, "notes": "Thinly sliced" }
  ],
  "steps": ["Dice the tomatoes.", "Mix in the sliced onion if using."],
  "allergens": []
}
```

The response contains `data.recipe`. Keep its `id` and `version`. The server generates a unique-indexed slug from the title, computes total minutes and normalizes ingredient aliases with the scanner helper. Provide a distinct lowercase ASCII slug if the title produces a conflict or has no usable slug. Changing the title preserves the current slug unless an explicit replacement is supplied.

Use the cuisine, difficulty and diet values from [user preferences](../backend/src/models/UserPreference.js) and the [scanner categories and units](../backend/src/constants/ingredientCategories.js). Supply at least one required ingredient and one step. Prep and cook times are nonnegative integer minutes with a positive combined duration. Allergen labels are manually supplied metadata. An empty array gives no assurance about allergens.

## Publish and update

Recipes default to draft. To publish, PATCH the recipe ID with `{"status":"published","version":0}`, using the actual version from the previous response. Send the latest version with subsequent edits to detect stale changes. Arrays replace the entire previous array. Set status back to draft to unpublish without deleting.

Invalid parameters return 400, invalid bodies 422, missing authentication 401, unauthorized writes 403 and duplicate slugs or stale versions 409. A draft requested by ID or slug from a regular account returns 404.

## Browse

Example request path

```text
/api/v1/recipes?search=tomato&cuisine=Indian&diet=vegan&difficulty=beginner&maxMinutes=30&sort=quickest&page=1&limit=12
```

Search matches literal text in titles, ingredient names and normalized names. Diet is an exact catalog filter. Sort options are newest (default), quickest and title. Page numbers start at 1. The default limit is 20 and the maximum is 100. Admins can request `status=draft`. Lists return `data.recipes` and `data.pagination`. Fetch a detail route for ingredients and ordered steps.

## Pantry matching

Both routes require authentication and only return published recipes. They read the caller's current pantry without changing it.

- `GET /api/v1/recipes/matches?servings=2&minMatch=50&limit=10` returns `data.matches` and `data.pagination`. Each entry contains a recipe summary and a match.
- `GET /api/v1/recipes/:recipeId/match?servings=2` returns one `data.recipe` and `data.match`. Omit servings on either route to use each recipe's original yield.

The list supports search, cuisine, difficulty, diet, maxMinutes, page and limit. Set `readyOnly=true` to require full quantities or `minMatch` to a percentage from 0 to 100. Results rank by percentage of required ingredients fully supplied, then average percentage supplied per ingredient (capped at 100% each), fewer shortages, shorter cooking and prep time, then slug. Ranking precedes pagination.

For example, having all the milk and half the oil in a two-ingredient recipe gives `matchPercentage` 50 and `quantityCoverage` 75. The `matched`, `missing` and `optional` arrays show required, available and shortfall quantities in recipe units. Shortages distinguish `missing`, `insufficient` and `incompatible_unit`. Required staples count. Optional ingredients use remaining stock and never reduce the score. Readiness only measures ingredient availability and does not check personal allergies.

Matching combines aliases and compatible batches, including undated items and items expiring today in India. It excludes expired, archived and empty batches. Repeated requirements use the first compatible recipe unit. Mass uses grams and kilograms. Volume uses millilitres and litres with 240 ml per cup, 15 ml per tablespoon and 5 ml per teaspoon. Pieces, mass and volume stay separate.

## Personalized recommendations

`GET /api/v1/recipes/recommendations?limit=10&minMatch=50` accepts the pantry matching filters. The authenticated user's default servings apply unless the request supplies servings. The response includes `data.personalized`, `data.pagination` and `data.recommendations`. Each result adds a recommendation score and reasons to the usual recipe and match. Without a saved profile, personalized is false and pantry ordering applies.

The saved time limit applies even if the request allows more time. Vegetarian profiles accept vegan and vegetarian recipes. Vegan profiles require vegan recipes. Other diets have no automatic diet restriction. Exclusions and allergies check normalized ingredient names (including optional ingredients), recipe allergen labels and known catalog labels. Free text, incomplete labels and cross-contact can cause missed conflicts. This filter cannot certify allergy safety.

Ready recipes come first. Within each group, complete ingredient matches contribute up to 70 points and quantity coverage up to 10. Preferred cuisine adds 10 and difficulty within the user's experience adds 5. When requested, a required pulse, egg, meat, seafood or paneer adds 5 as a protein-source heuristic. The score does not measure protein content. Pantry ranking breaks ties.

## Dietary and allergy compatibility

Call `GET /api/v1/recipes/:recipeId/compatibility` with the signed-in user's bearer token. Only published recipes are available. The response uses the same restriction checks as recommendations, without applying cooking time, skill or pantry availability.

```json
{
  "status": "conflict",
  "conflicts": [
    { "type": "allergy", "term": "dairy", "source": "ingredient", "name": "Paneer", "optional": true }
  ]
}
```

The example shows fields inside `data`. A recipe can produce multiple findings across its diet, declared allergens and ingredients. Optional ingredients count. The other statuses are `no_profile` when preferences are absent and `no_known_conflict` when the saved rules find no matches. Neither guarantees safety. Check product labels and preparation separately.

The rules recognize common aliases, whole words and selected families including dairy, tree nuts, peanuts, soy, wheat and seafood. Commas, slashes, semicolons and vertical bars separate saved terms. The checker does not interpret recipe instructions, hidden ingredients or cross-contact. Plain pantry matches and catalog browsing remain unfiltered by personal restrictions.

## Saved recipes

All three routes use the authenticated account. Bookmarking is independent of pantry quantities and preferences.

- `PUT /api/v1/recipes/:recipeId/saved` saves a published recipe. Drafts and missing recipes return 404.
- `DELETE /api/v1/recipes/:recipeId/saved` removes the caller's bookmark. Repeat either operation without duplicating entries. Both return `data.recipeId` and `data.saved`. Undo uses PUT.
- `GET /api/v1/recipes/saved` returns `data.saved` and `data.pagination` with the pantry matching filters and ranking. Only published recipes appear. Unpublishing hides a recipe until republished. Deletion clears its bookmarks.

Items in saved, matches and recommendations include a boolean `saved`. The saved list applies personal restrictions only through the separate compatibility check in recipe details.

## History and reviews

All endpoints require authentication. History belongs to the caller. Reviews are visible to other signed-in users. Only published recipes appear.

| Method and path under /api/v1/recipes | Behavior |
| --- | --- |
| PUT /:recipeId/history | Send `{"event":"viewed"}` or `{"event":"cooked"}` to record the latest time. Returns 204. |
| GET /history?event=viewed | Use viewed or cooked. Supports match filters and pagination. Returns history entries with activityAt, newest first. |
| DELETE /history | Clears both history lists for the caller and returns 204. |
| GET /:recipeId/reviews?page=1 | Returns rating, mine, reviews, page and totalPages. Five per page, most recently updated first. |
| PUT /:recipeId/reviews/me | Create or replace the caller's rating with an integer from 1 to 5 and an optional comment of up to 1000 characters. |
| DELETE /:recipeId/reviews/me | Remove the caller's rating and comment. |

Review writes return the first page and updated aggregate. The rating object contains count and average (null when unrated). Each community entry includes rating, comment, updatedAt and own. No account identifiers are returned. History, recommendations, saved recipes and pantry matches also include rating summaries.

## Verification

For the full workflow run `npm run verify:recipes` as described in [Recipe verification](recipe-verification.md). The narrower backend checks below also work independently.

With local MongoDB running on port 27017, execute from the project root in PowerShell.

```powershell
$env:RECIPE_MONGO_TEST = '1'
try {
  npm.cmd --prefix backend test -- recipe.test.js recipeVerification.test.js matching.test.js preferences.test.js restrictions.test.js
} finally {
  Remove-Item Env:RECIPE_MONGO_TEST
}
```

The integration suite creates admin and reader fixtures in a uniquely named database, then removes that database. It does not seed the development catalog.
