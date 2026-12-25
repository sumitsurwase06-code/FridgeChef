// Health Canada adult estimated energy requirements (19+), kcal/day.
// Each row is [intercept, age in years, height in cm, weight in kg].
export const source = 'https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/equations-estimate-energy-requirement.html';
const equations = {
  male: {
    inactive: [753.07, -10.83, 6.50, 14.10],
    low: [581.47, -10.83, 8.30, 14.94],
    active: [1004.82, -10.83, 6.52, 15.91],
    very: [-517.88, -10.83, 15.61, 19.11],
  },
  female: {
    inactive: [584.90, -7.01, 5.72, 11.71],
    low: [575.77, -7.01, 6.60, 12.14],
    active: [710.25, -7.01, 6.54, 12.34],
    very: [511.83, -7.01, 9.07, 12.56],
  },
};

export function estimateEnergy({ sex, activity, age, height, weight }) {
  const row = equations[sex]?.[activity];
  if (!Array.isArray(row) || !Number.isInteger(age) || age < 19 || age > 120 ||
      !Number.isFinite(height) || height < 100 || height > 250 ||
      !Number.isFinite(weight) || weight < 30 || weight > 400) return null;
  const [base, years, cm, kg] = row;
  const estimate = Math.round(base + years * age + cm * height + kg * weight);
  return estimate > 0 ? estimate : null;
}
