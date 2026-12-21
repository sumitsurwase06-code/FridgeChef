export const INGREDIENT_CATEGORIES = Object.freeze([
  'vegetable',
  'fruit',
  'grain',
  'pulse',
  'dairy',
  'egg',
  'meat',
  'seafood',
  'spice',
  'herb',
  'oil',
  'condiment',
  'beverage',
  'packaged_food',
  'other',
]);

export const INGREDIENT_UNITS = Object.freeze([
  'piece',
  'g',
  'kg',
  'ml',
  'l',
  'cup',
  'tbsp',
  'tsp',
]);

export const CERTAINTY_LEVELS = Object.freeze(['likely', 'uncertain']);

export const SCAN_SOURCES = Object.freeze(['upload', 'camera', 'manual']);

export const SCAN_STATUSES = Object.freeze([
  'processing',
  'review',
  'confirmed',
  'failed',
]);
