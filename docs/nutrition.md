# Ingredient nutrition reference

Phase 7.1 supplies per-100-gram ingredient values for all 133 definitions in the recipe catalog. The read endpoints require a signed-in account. This phase does not calculate recipe totals, serving sizes, or conversions from volume or pieces.

## Setup

Run from the project root with the backend environment configured.

```powershell
npm.cmd run check:nutrition
npm.cmd run seed:nutrition
```

The check validates the bundled reference without connecting to MongoDB. The seed uses the configured database and inserts only missing normalized names. Repeat runs preserve existing records, including manual corrections. To change an existing value, review the source and apply an explicit database update. No external API or API key is needed at runtime.

## API

- `GET /api/v1/nutrition/ingredients?search=tomato&category=vegetable&page=1&limit=20` returns `data.ingredients` sorted by normalized name and `data.pagination`. Filters are optional. The maximum page size is 100.
- `POST /api/v1/nutrition/lookup` accepts 1–100 names. The response contains one `{ requested, ingredient }` entry per input in `data.results`. It preserves input order and duplicates. Unknown names return a null ingredient.

Example lookup body

```json
{"names":["Tamatar","Rice","Cooked Rice","Paneer","Water"]}
```

Every ingredient exposes name, normalizedName, category, per100g and source. Calories use kcal, protein, carbohydrates, fat and fiber use grams, and sodium uses milligrams. Missing fiber and sodium are null. Preserve nulls through downstream calculations. A zero is an actual reported value. Use edible weight in the preparation state named in the reference. Never assume a cup or a piece has a fixed weight across foods.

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
