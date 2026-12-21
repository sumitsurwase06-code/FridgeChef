export const DIETARY_OPTIONS = [
  {
    value: 'vegetarian',
    label: 'Vegetarian',
    description: 'Includes dairy and excludes eggs, meat and seafood.',
  },
  {
    value: 'vegan',
    label: 'Vegan',
    description: '100% plant-based ingredients with no animal products.',
  },
  {
    value: 'omnivore',
    label: 'Omnivore',
    description: 'Balanced variety across plant and animal proteins.',
  },
  {
    value: 'other',
    label: 'Other',
    description: 'Custom dietary pattern tailored by your exclusions.',
  },
];

export const CUISINE_CHOICES = [
  'Maharashtrian',
  'Punjabi',
  'Gujarati',
  'South Indian',
  'Indian',
  'Italian',
  'Chinese',
  'Mexican',
  'Continental',
  'Other',
];

export const COMMON_ALLERGIES = [
  'Peanuts',
  'Tree Nuts',
  'Dairy',
  'Gluten',
  'Soy',
  'Eggs',
  'Shellfish',
  'Fish',
  'Sesame',
];

export const COMMON_EXCLUSIONS = [
  'Mushrooms',
  'Cilantro',
  'Olives',
  'Eggplant',
  'Bell Peppers',
  'Raw Onion',
  'Pork',
  'Beef',
];

export const COOKING_EXPERIENCE_OPTIONS = [
  {
    value: 'beginner',
    label: 'Beginner',
    description: 'Simple steps, minimal prep, everyday tools.',
  },
  {
    value: 'intermediate',
    label: 'Intermediate',
    description: 'Comfortable with multi-step cooking and spices.',
  },
  {
    value: 'advanced',
    label: 'Advanced',
    description: 'Enjoys complex techniques and precision timing.',
  },
];

export function getUtf8ByteLength(value) {
  return new globalThis.TextEncoder().encode(value).length;
}

export const DEFAULT_PREFERENCES = {
  dietaryPreference: 'omnivore',
  preferredCuisines: [],
  allergies: [],
  excludedIngredients: [],
  defaultServings: 2,
  maximumCookingTime: 45,
  cookingExperience: 'beginner',
  preferHighProtein: false,
};
