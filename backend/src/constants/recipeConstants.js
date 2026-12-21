export const RECIPE_STATUSES = Object.freeze(['draft', 'published']);
export const RECIPE_LIMITS = Object.freeze({
  title: 120, slug: 140, summary: 600, servings: 50, minutes: 1440,
  ingredients: 50, steps: 50, instruction: 1000, ingredientName: 80,
  quantity: 1000000, notes: 200, allergens: 30, allergen: 60,
});
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugFromTitle(title) {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
