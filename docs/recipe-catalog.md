# Built-in recipe catalog

Phase 6.2 ships 102 original recipes with 133 canonical ingredient names. The catalog includes the six dishes from the public preview. Preview pages still use their own copy and timings.

## Load or verify

From the repository root, validate the dataset offline with `npm --prefix backend run seed:recipes -- --check`. This checks the API payloads and Mongoose documents without connecting to a database.

Run `npm run seed:recipes` to insert missing recipes as published records. The script uses the backend MongoDB connection and the application's fridgechef_db database. Check the target environment before seeding. No admin account or Gemini key is required.

The seed checks both the original catalog key and the current slug. An existing record with a matching slug wins, including drafts. A built-in recipe renamed or unpublished by an admin retains its original key and is skipped on reruns. Reruns do not update existing recipes. A permanently deleted recipe can be recreated on the next seed. No user accounts, pantry records or scan history are rewritten.

For API verification, sign in and request `GET /api/v1/recipes?limit=20`. Check `data.pagination.total`, then request `GET /api/v1/recipes/slug/paneer-bhurji` for full instructions. The initial seed exceeds the maximum single-page limit of 100.

## Recipe composition

| Cuisine | Recipes |
| --- | ---: |
| Indian | 17 |
| South Indian | 13 |
| Punjabi | 8 |
| Maharashtrian | 8 |
| Gujarati | 4 |
| Italian | 9 |
| Chinese | 11 |
| Mexican | 9 |
| Continental | 13 |
| Other | 10 |

The existing diet vocabulary assigns 56 vegan, 30 vegetarian and 16 omnivore recipes. Egg, meat and seafood dishes fall under omnivore. Dairy or honey makes an otherwise plant-based recipe vegetarian. These are exact catalog tags, not personalized dietary recommendations.

## Maintaining the dataset

The [catalog builder](../backend/src/data/recipes/catalog.js) reads six collections. Each ingredient tuple holds a canonical name, quantity and unit for the stated servings. Add new foods to the [ingredient dictionary](../backend/src/data/recipes/ingredients.js) with a pantry category and any diet, allergen and preparation metadata. Keep the [shared normalizer](../backend/src/services/scan/ingredientNormalizationService.js) consistent with those names.

Quantities refer to the named form. Cooked Rice and Rice are different ingredients. Cooked Chickpea and Chickpea are also separate. Times assume prepared ingredients are ready. Ingredient counts use pieces, mass uses grams and volume uses ml, cup, tbsp or tsp. No density or piece-weight conversions are inferred.

The builder combines ingredient-level allergen labels for the specified products. Brands, substitutions and cross-contact can change the result. Empty labels do not establish allergy safety. Review diet and allergen fields when editing a recipe through the API. Recipes and time estimates have not been kitchen-tested.

Run the integration checks described in the [recipe API guide](recipe-api.md) to verify insert-only behavior on a disposable database. Run `npm --prefix backend test -- catalog.test.js` for the offline content and alias tests.
