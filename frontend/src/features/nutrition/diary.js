export const meals = ['breakfast', 'lunch', 'dinner', 'snack'];
export const metrics = [
  ['caloriesKcal', 'Energy', 'kcal', 50000], ['proteinG', 'Protein', 'g', 10000],
  ['carbsG', 'Carbs', 'g', 10000], ['fatG', 'Fat', 'g', 10000],
  ['fiberG', 'Fiber', 'g', 10000], ['sodiumMg', 'Sodium', 'mg', 100000],
];
export function localDay(now = new Date()) {
  return [String(now.getFullYear()).padStart(4, '0'), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

