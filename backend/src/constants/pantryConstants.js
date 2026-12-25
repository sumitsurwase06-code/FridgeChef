export const PANTRY_STORAGE_LOCATIONS = Object.freeze([
  'refrigerator', 'freezer', 'pantry', 'countertop', 'other',
]);
export const PANTRY_SOURCES = Object.freeze(['manual', 'scan', 'shopping']);
export const WASTE_REASONS = Object.freeze(['expired', 'spoiled', 'surplus', 'damaged', 'other']);
export const PANTRY_LIMITS = Object.freeze({
  MAX_NAME_LENGTH: 80,
  MAX_NOTES_LENGTH: 500,
  MAX_QUANTITY: 1000000,
  EXPIRING_SOON_DAYS: 3,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
});
