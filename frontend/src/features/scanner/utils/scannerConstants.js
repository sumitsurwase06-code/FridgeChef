export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const INGREDIENT_CATEGORY_OPTIONS = [
  { value: 'vegetable', label: 'Vegetable' },
  { value: 'fruit', label: 'Fruit' },
  { value: 'grain', label: 'Grain' },
  { value: 'pulse', label: 'Pulse / Lentil' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'egg', label: 'Egg' },
  { value: 'meat', label: 'Meat' },
  { value: 'seafood', label: 'Seafood' },
  { value: 'spice', label: 'Spice' },
  { value: 'herb', label: 'Herb' },
  { value: 'oil', label: 'Oil & Fat' },
  { value: 'condiment', label: 'Condiment' },
  { value: 'beverage', label: 'Beverage' },
  { value: 'packaged_food', label: 'Packaged Food' },
  { value: 'other', label: 'Other' },
];

export const INGREDIENT_UNIT_OPTIONS = [
  { value: '', label: 'Unit (optional)' },
  { value: 'piece', label: 'piece' },
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'l', label: 'l' },
  { value: 'cup', label: 'cup' },
  { value: 'tbsp', label: 'tbsp' },
  { value: 'tsp', label: 'tsp' },
];

export function validateImageFile(file) {
  if (!file) {
    return 'Please select an image file.';
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported file format. Please choose a JPEG, PNG, or WebP image.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image exceeds the 5 MB limit. Please choose a smaller photograph.';
  }
  return null;
}

export function createEmptyIngredientRow() {
  return {
    itemId: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: '',
    category: 'vegetable',
    quantity: '',
    unit: '',
    certainty: null,
  };
}
