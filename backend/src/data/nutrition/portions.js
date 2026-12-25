// USDA SR Legacy food_portion.csv, joined by the FDC IDs in reference.js.
// Pick one edible portion for ambiguous measures. See docs/nutrition.md.
export const portions = {
  onion: { piece: 110, cup: 160 }, tomato: { piece: 123, cup: 180 },
  potato: { piece: 213, cup: 150 }, capsicum: { piece: 119, cup: 149 },
  carrot: { piece: 61, cup: 128 }, cucumber: { piece: 301, cup: 104 },
  'spring onion': { piece: 15, cup: 100 }, zucchini: { piece: 196, cup: 124 },
  celery: { piece: 40, cup: 101 }, lemon: { piece: 58 }, lime: { piece: 67 },
  banana: { piece: 118 }, apple: { piece: 182 }, avocado: { piece: 201 },
  egg: { piece: 50 }, 'hard boiled egg': { piece: 50 }, garlic: { piece: 3 },
  bread: { piece: 29 }, pav: { piece: 28 }, 'pita bread': { piece: 60 },
  'corn tortilla': { piece: 24 }, 'flour tortilla': { piece: 48 },
  rice: { cup: 185 }, 'basmati rice': { cup: 185 }, 'cooked rice': { cup: 158 },
  'whole wheat flour': { cup: 120 }, 'chickpea flour': { cup: 92 }, oats: { cup: 156 },
  'cooked quinoa': { cup: 185 }, semolina: { cup: 167 }, sugar: { cup: 200 },
  'red lentil': { cup: 192 }, 'cooked lentil': { cup: 198 }, peanut: { cup: 146 },
  butter: { cup: 227 }, 'cooked chickpea': { cup: 164 },
  cornstarch: { cup: 128 }, 'urad dal': { cup: 207 }, 'chana dal': { tbsp: 12.5, cup: 200 },
  milk: { cup: 244 }, yogurt: { cup: 245 }, ghee: { tbsp: 12.8, cup: 205 },
  cream: { cup: 238 }, 'vegetable stock': { cup: 221 }, 'coconut milk': { cup: 240 },
  water: { l: 1000 }, turmeric: { tsp: 3, tbsp: 9.4 }, cumin: { tsp: 2.1, tbsp: 6 },
  'mustard seed': { tsp: 2, tbsp: 6.3 }, 'black pepper': { tsp: 2.3, tbsp: 6.9 },
  'coriander powder': { tsp: 1.8, tbsp: 5 }, 'chili powder': { tsp: 2.7, tbsp: 8 },
  cinnamon: { tsp: 2.6, tbsp: 7.8 }, cardamom: { tsp: 2, tbsp: 5.8 },
  paprika: { tsp: 2.3, tbsp: 6.8 }, 'chili flakes': { tsp: 1.8, tbsp: 5.3 },
  coriander: { cup: 16 }, mint: { tbsp: 1.6 }, parsley: { tbsp: 3.8, cup: 60 },
  oregano: { tsp: 1 }, dill: { cup: 8.9 }, rosemary: { tsp: 0.7, tbsp: 1.7 },
  oil: { tbsp: 13.6, tsp: 4.5, cup: 218 }, 'olive oil': { tbsp: 13.5, tsp: 4.5, cup: 216 },
  'sesame oil': { tbsp: 13.6, tsp: 4.5, cup: 218 }, salt: { tsp: 6, tbsp: 18, cup: 292 },
  'soy sauce': { tbsp: 16, tsp: 5.3, cup: 255 }, vinegar: { tbsp: 14.9, tsp: 5, cup: 238 },
  'tamarind paste': { cup: 120 }, honey: { tbsp: 21, cup: 339 },
  'peanut butter': { tbsp: 16, cup: 258 }, tahini: { tbsp: 15 },
  'tomato paste': { tbsp: 16, cup: 262 }, mustard: { tsp: 5 },
  'maple syrup': { tbsp: 20, cup: 315 }, 'baking powder': { tsp: 4.6 },
  'sesame seed': { tbsp: 9, cup: 144 },
};

// Approximate kitchen portions, separate from USDA reference measures.
export const estimates = {
  'green chili': { piece: 5 }, eggplant: { piece: 50 }, idli: { piece: 25 },
  'curry leaves': { piece: 0.2 }, 'bay leaf': { piece: 0.2 },
  'garam masala': { tsp: 2 }, jaggery: { tbsp: 12 },
};
