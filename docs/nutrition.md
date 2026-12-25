# Ingredient nutrition reference

Phase 7.1 supplies per-100-gram values for all 133 ingredients. Phase 7.2 estimates totals for whole recipes and custom ingredient lists. Phase 7.3 adds per-serving estimates and macro energy shares. All endpoints require a signed-in account.

## Setup

Run from the project root with the backend environment configured.

```powershell
npm.cmd run check:nutrition
npm.cmd run seed:nutrition
```

The check validates the bundled reference without connecting to MongoDB. The seed uses the configured database and inserts only missing normalized names. Repeat runs preserve existing records, including manual corrections. To change an existing value, review the source and apply an explicit database update. No external API or API key is needed at runtime.

## API

### Weekly and monthly reports (Phase 7.9)

Open **Nutrition → Nutrition reports** and choose **Weekly** or **Monthly**. Pick any date inside the period. Weeks run Monday through Sunday and months include every calendar day, even when the period is still in progress. The report date picker leaves the dashboard date unchanged.

Authenticated `GET /api/v1/nutrition/intake/report?date=2028-02-29&period=month` accepts `week` or `month`. The private response includes the inclusive start and end, logged day count, nutrient summaries and daily series. Each summary counts only days with a known value. Recorded zeros count. Missing entries and incomplete nutrient totals are excluded. Partially logged days can affect comparisons. Target counts use the current saved values, counting days at or above each goal and at or below the sodium limit.

Expand **Daily breakdown** to open a day in the diary. **Download CSV** saves a local copy containing the summary and daily values. Blank nutrient cells represent missing data. The Logged column distinguishes empty days from incomplete entries. The export contains personal nutrition data and excludes account identifiers and food names.

### Personalized insights (Phase 7.8)

Expand **Personalized insights** on the nutrition dashboard. The selected date ends a seven-day window. Each tracked nutrient has its own count of known days, average and number of days below the current goal (above the limit for sodium). Recorded zeros and partially logged days count. Unlogged days and unknown values are skipped. These comparisons reflect diary entries and user-defined targets only.

Authenticated `GET /api/v1/nutrition/intake/insights?date=2029-01-01` returns the signed-in user's comparisons and up to three recipe suggestions. The service checks the first 30 published one-serving matches from the existing pantry and preference ranking. Set preferences to enable dietary, exclusion and cooking time filters.

Suggestions require a logged meal and known totals for all saved targets. A serving must contribute to a remaining non-sodium target and fit within each remaining allowance. A goal already at or above target permits only a zero contribution. Nutrition estimates include optional ingredients. Pantry coverage considers required ingredients. The ranking adds the share of each non-sodium goal supplied by a serving to the normalized recipe recommendation score. Open a suggestion to search the recipe catalog. Check ingredients and allergen information before cooking.

### Nutrition trends (Phase 7.7)

Expand **Nutrition trends** below the daily overview. Choose a nutrient and a 7-day or 30-day range ending on the dashboard date. Select a bar to inspect its value or open that day's food diary. Scroll horizontally on narrow screens.

Authenticated `GET /api/v1/nutrition/intake/trends?end=2028-03-01&days=7` returns current targets and an ascending series of calendar dates with daily totals for the signed-in account. No entry names or IDs are included. A null totals object means no entries. A null nutrient means a logged food lacks that value.

The daily average and count above the current goal or sodium limit use only dates with a known value for the selected nutrient, including recorded zeros. A partially logged day can still count. These charts describe logged intake.

### Daily dashboard (Phase 7.6)

Open **Nutrition** to compare six daily totals with current saved goals. Use the arrows to review another date and **Food diary** to edit that day's entries. **Today** follows the device calendar. Progress bars stop at the goal while the amount over remains visible. Sodium is a limit. Missing food data suppresses progress for the affected nutrient.

### Food diary (Phase 7.5)

Open `/app/nutrition/diary` to view the current local calendar day. A selected date stays fixed across time zones. All routes below require authentication and operate on the signed-in user's entries. Responses are private and uncached.

- `GET /api/v1/nutrition/intake?date=2028-02-29` returns entries, totals, current targets and remaining amounts. Negative amounts indicate an excess. Changing goals updates comparisons for past days.
- `POST /api/v1/nutrition/intake` accepts a calendar date, meal (breakfast, lunch, dinner or snack), and servings from 0.01 to 50 in hundredths. Supply a published recipe ID or label values as shown below.
- `PATCH /api/v1/nutrition/intake/:entryId` updates date, meal or servings. To correct a label, delete and re-enter the food.
- `DELETE /api/v1/nutrition/intake/:entryId` removes an entry. Missing entries and entries owned by other accounts return 404.

```json
{"date":"2028-02-29","meal":"lunch","servings":1.5,"recipeId":"64ef12345678901234567890","includeOptional":false}
```

```json
{"date":"2028-02-29","meal":"snack","servings":0.5,"name":"Granola","perServing":{"caloriesKcal":250,"proteinG":5,"sodiumMg":0}}
```

Recipe entries retain the estimated nutrition per serving at logging time. Optional ingredients are included by default. Manual entries require energy and may also include proteinG, carbsG, fatG, fiberG and sodiumMg. A missing value makes that nutrient's daily total and remaining amount unknown. A recorded zero counts as zero. Empty days start at zero and unset goals have no remaining amount.

### Daily nutrition goals (Phase 7.4)

Use **Nutrition** at `/app/nutrition` to manage daily goals. Leaving a field blank removes that goal on save. Reset changes restores the last saved values. Delete goals clears the account's targets. Opening a recipe shows the share of each target for the selected portion, including values above 100%. Sodium is shown as a share of a limit. These comparisons do not log food intake.

The optional maintenance energy estimate uses [Health Canada's adult equations](https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/equations-estimate-energy-requirement.html) for adults 19 and older. Inputs are age in years, height in cm, weight in kg, sex equation and physical activity level. The estimate is rounded to the nearest kcal/day. It is not intended for pregnancy, breastfeeding or clinical diet planning. Calculator inputs stay in browser memory. Applying the result fills the energy field. Saving is a separate action.

- `GET /api/v1/nutrition/goals` returns `data.targets` or null.
- `PUT /api/v1/nutrition/goals` replaces the caller's goals. Send one or more positive numbers with at most one decimal place, using the same field names as the nutrient totals. For example, `{"proteinG":75.5,"fiberG":25}` saves only those two fields.
- `DELETE /api/v1/nutrition/goals` removes the caller's goals and returns 204.
- `GET /api/v1/recipes/:recipeId/nutrition` includes the caller's `data.dailyTargets` or null. Both the goal and recipe nutrition responses disable caching.

### Ingredient reference

- `GET /api/v1/nutrition/ingredients?search=tomato&category=vegetable&page=1&limit=20` returns `data.ingredients` sorted by normalized name and `data.pagination`. Filters are optional. The maximum page size is 100.
- `POST /api/v1/nutrition/lookup` accepts 1–100 names. The response contains one `{ requested, ingredient }` entry per input in `data.results`. It preserves input order and duplicates. Unknown names return a null ingredient.

Example lookup body

```json
{"names":["Tamatar","Rice","Cooked Rice","Paneer","Water"]}
```

Every ingredient exposes name, normalizedName, category, per100g and source. Calories use kcal, protein, carbohydrates, fat and fiber use grams, and sodium uses milligrams. Missing fiber and sodium are null. Preserve nulls through downstream calculations. A zero is an actual reported value. Use edible weight in the preparation state named in the reference. Never assume a cup or a piece has a fixed weight across foods.

## Whole recipes and individual servings

Open **Explore Recipes** or **Saved Recipes**, open a recipe and expand **Nutrition** in Ingredients. **Per serving** shows one equal portion by default. **Whole recipe** shows all portions together. The switch also changes the ingredient weights and calories. The optional ingredient switch affects nutrition only. An ingredient checklist records preparation progress and has no effect on the calculation.

- `GET /api/v1/recipes/:recipeId/nutrition?servings=4&includeOptional=false` reads a published recipe. The default is the original recipe yield with optional ingredients included. Servings must be an integer from 1 to 50.
- `POST /api/v1/nutrition/calculate` totals every row in a supplied list of 1–50 ingredients. The optional integer `servings` (1–50, default 1) divides the supplied quantities into equal portions. Use positive quantities and the recipe units. Example request body follows.

```json
{
  "servings": 2,
  "ingredients": [
    {"name": "Cooked Rice", "quantity": 200, "unit": "g"},
    {"name": "Oil", "quantity": 1, "unit": "tbsp"}
  ]
}
```

With the bundled reference this gives 380.224 kcal for the entire batch and 190.112 kcal per serving. Both endpoints return `data.servings`, `data.totals`, `data.perServing`, `data.macroPercentages`, `data.unavailable` and `data.ingredients`. Rows include nutrients, reference match type, gram weight, measurement basis and per-serving grams and kcal. The recipe route also returns the optional ingredient inclusion flag.

For a published recipe the serving count scales all quantities proportionally, keeping each portion the same size. For a custom ingredient list the quantities stay fixed, so doubling the number of servings halves each portion. All per-serving calculations use unrounded amounts.

Macro percentages estimate the energy split using [USDA general factors](https://www.nal.usda.gov/programs/fnic) of 4 kcal/g for protein and carbohydrates and 9 kcal/g for fat. The split is relative to their combined estimated energy and may differ from the reference calorie total. Shares are rounded to tenths and sum to 100%. The split is null when a macro is unknown or their combined energy is zero.

Each nutrient contribution equals grams multiplied by the per-100-g value divided by 100. Calories use the reference energy value. The calculator sums unrounded contributions, then rounds to three decimal places. If a nutrient is absent on any included ingredient, that total is null. A missing food or unsupported conversion sets the row issue to `missing_reference` or `unknown_weight` and prevents misleading partial totals. Other rows remain visible. When every row lacks a reference, check the database seed.

### Portion assumptions

The table in `backend/src/data/nutrition/portions.js` uses [USDA SR Legacy](https://fdc.nal.usda.gov/download-datasets/) food portion weights matched by FoodData Central ID. Gram and kilogram inputs use mass directly. For volumes, prefer an ingredient's recorded measure, then scale another available measure using 5 ml per teaspoon, 15 ml per tablespoon and 240 ml per cup. Recorded weights may differ slightly between measures. A piece requires a separate weight. Examples include one clove of garlic, one slice of bread, a large egg and a medium onion.

Seven kitchen assumptions carry the `estimate` label. These use a [5 g green chili](https://decentespresso.com/cookbooks/indian/ingredients/fresh%20green%20chilli), [50 g small eggplant](https://www.youtube.com/watch?v=F2YwQ-P0vZ8), [25 g idli](https://www.mealstack.io/foods/idli-indb), [2 g teaspoon of garam masala](https://www.nirmalaskitchen.com/product-page/guyanese-garam-masala), 0.2 g per curry leaf or bay leaf and 12 g per tablespoon of jaggery. The leaf and jaggery weights are rough defaults. Weighed edible ingredients are preferable when precision matters. The calculation assumes all listed amounts are consumed and does not model discarded solids, leftover oil or cooking losses.

## Data provenance

The bundled snapshot is in `backend/src/data/nutrition/reference.js`. Each row includes a source food description and a FoodData Central ID or a supplementary source URL. The API exposes the link and match type. Reference means a representative food. Proxy indicates a substitution such as dry long-grain rice for basmati or dry pasta for wheat noodles. Product indicates a specific commercial food. Brands, moisture, recipes and processing can change nutrient values. Ingredient and allergy rules are independent of nutritional proxies.

124 entries use [USDA FoodData Central SR Legacy, April 2018](https://fdc.nal.usda.gov/download-datasets/). The source CSV tables join on fdc_id. Nutrient identifiers are 1008 for energy, 1003 for protein, 1005 for carbohydrates by difference, 1004 for fat, 1079 for fiber and 1093 for sodium.

The other nine entries use [Tesco baby corn](https://www.tesco.com/shop/en-GB/products/293953790), [bb Royal garam masala](https://bbnow.bigbasket.com/pd/40183511/bb-royal-garam-masala-50-g/), [Vijay Gold poha](https://www.bigbasket.com/pd/40216184/vijay-medium-poha-1-kg/), [Rosier ragi flour](https://www.bigbasket.com/pd/40378900/rosier-ragi-flour-500-g/), [Mr Bakewell dosa batter](https://bbnow.bigbasket.com/pd/40358836/mr-bakewell-idly-dosa-batter-1-kg/) and MealStack entries for [paneer](https://www.mealstack.io/foods/paneer), [jaggery](https://www.mealstack.io/foods/jaggery), [curry leaves](https://www.mealstack.io/foods/curry-leaves) and [idli](https://www.mealstack.io/foods/idli-indb). Values retain the source's carbohydrate and fiber reporting conventions. Do not infer net carbohydrates by subtracting fiber across mixed sources.

## Verification

With localhost MongoDB running, the following command uses a temporary database and checks coverage, aliases, authorization, search, pagination, duplicate lookups, missing values and repeat imports.

```powershell
$env:NUTRITION_MONGO_TEST = '1'
try {
  npm.cmd --prefix backend test -- nutrition.test.js
} finally {
  Remove-Item Env:NUTRITION_MONGO_TEST
}
```
