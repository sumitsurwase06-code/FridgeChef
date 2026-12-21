export const SAMPLE_RECIPES = [
  {
    slug: 'paneer-bhurji',
    title: 'Paneer Bhurji',
    prepTime: '20 mins',
    category: 'Indian • Vegetarian',
    accentColor: '#FFD600',
    summary:
      'Spiced scrambled cottage cheese sautéed with caramelized onions, ripe tomatoes, green chilies, and fresh coriander.',
    ingredients: [
      '250g fresh paneer, crumbled',
      '1 medium red onion, finely chopped',
      '2 ripe tomatoes, finely diced',
      '1 green chili, slit',
      '1 tsp cumin seeds',
      '1/2 tsp turmeric powder',
      '1 tsp Kashmiri red chili powder',
      '2 tbsp fresh coriander leaves, chopped',
    ],
    steps: [
      'Warm oil in a heavy skillet over medium heat and temper cumin seeds until fragrant.',
      'Sauté chopped onions and green chili until translucent and lightly golden.',
      'Add diced tomatoes, turmeric, and chili powder; cook until softened.',
      'Fold in crumbled paneer, season with salt, and toss gently for 3–4 minutes.',
      'Finish with fresh coriander leaves and serve warm.',
    ],
  },
  {
    slug: 'masala-omelette',
    title: 'Masala Omelette',
    prepTime: '10 mins',
    category: 'Breakfast • High Protein',
    accentColor: '#F59E0B',
    summary:
      'Fluffy golden omelette folded with crisp onions, vine tomatoes, fresh herbs, and a warm touch of roasted cumin.',
    ingredients: [
      '3 large eggs',
      '2 tbsp onion, finely minced',
      '2 tbsp tomato, deseeded and diced',
      '1 tbsp fresh cilantro, chopped',
      '1/4 tsp ground black pepper',
      '1/4 tsp turmeric powder',
      '1 tbsp butter or olive oil',
    ],
    steps: [
      'Whisk eggs with minced onion, tomato, cilantro, turmeric, black pepper, and salt.',
      'Heat butter in a non-stick skillet over medium-low heat.',
      'Pour in the egg mixture and swirl gently so it sets evenly.',
      'Fold into a half-moon once the edges lift cleanly and serve immediately.',
    ],
  },
  {
    slug: 'vegetable-sandwich',
    title: 'Vegetable Sandwich',
    prepTime: '15 mins',
    category: 'Quick Meal • Vegetarian',
    accentColor: '#22C55E',
    summary:
      'Crisp toasted sourdough layered with herb chutney, sliced cucumber, heirloom tomato, bell pepper, and melted cheese.',
    ingredients: [
      '4 slices sourdough or whole-grain bread',
      '1/2 cucumber, thinly sliced',
      '1 ripe tomato, sliced',
      '1/2 yellow bell pepper, sliced',
      '2 tbsp mint-coriander spread',
      '2 slices cheddar or mozzarella',
      '1 tbsp butter for toasting',
    ],
    steps: [
      'Spread mint-coriander chutney evenly across the inner faces of the bread.',
      'Layer cucumber, tomato, bell pepper, and cheese slices with a pinch of black pepper.',
      'Toast in a skillet with butter over medium heat until crisp and golden on both sides.',
      'Slice diagonally and serve hot.',
    ],
  },
  {
    slug: 'vegetable-pulao',
    title: 'Vegetable Pulao',
    prepTime: '30 mins',
    category: 'One-Pot • Vegan',
    accentColor: '#FFD600',
    summary:
      'Fragrant long-grain basmati rice simmered with whole warming spices, sweet peas, carrots, and toasted cashews.',
    ingredients: [
      '1 cup basmati rice, rinsed and soaked',
      '1 cup mixed carrots, beans, and green peas',
      '1 bay leaf & 2 green cardamom pods',
      '1-inch cinnamon stick',
      '1 tsp cumin seeds',
      '2 cups vegetable broth or water',
      'Fresh mint leaves for garnish',
    ],
    steps: [
      'Temper whole spices in a deep pot until aromatic.',
      'Add mixed vegetables and sauté for 3 minutes over medium heat.',
      'Stir in drained basmati rice gently, then pour in broth and salt.',
      'Cover and simmer on low heat for 12–15 minutes until fluffy; rest 5 minutes before serving.',
    ],
  },
  {
    slug: 'creamy-pasta',
    title: 'Creamy Pasta',
    prepTime: '25 mins',
    category: 'Comfort • Vegetarian',
    accentColor: '#F59E0B',
    summary:
      'Al dente penne tossed in a silky roasted-garlic cream reduction with wilted spinach, cracked pepper, and parmesan.',
    ingredients: [
      '200g penne or rigatoni pasta',
      '4 cloves garlic, thinly sliced',
      '1 cup light cooking cream',
      '1 cup baby spinach leaves',
      '1/3 cup grated parmesan',
      '1/2 tsp crushed red chili flakes',
      '1 tbsp olive oil',
    ],
    steps: [
      'Boil pasta in salted water until al dente; reserve 1/4 cup pasta water.',
      'Sauté sliced garlic and chili flakes gently in olive oil without browning.',
      'Pour in cream and simmer briefly, then fold in spinach until wilted.',
      'Toss pasta with parmesan and reserved pasta water until glossy.',
    ],
  },
  {
    slug: 'garlic-butter-rice',
    title: 'Garlic Butter Rice',
    prepTime: '15 mins',
    category: 'Side Dish • Quick',
    accentColor: '#FFD600',
    summary:
      'Steamed jasmine rice wok-tossed with browned garlic butter, scallions, toasted sesame, and cracked black pepper.',
    ingredients: [
      '2 cups cooked day-old jasmine rice',
      '5 cloves garlic, finely minced',
      '2 tbsp unsalted butter',
      '2 scallions, thinly sliced',
      '1 tsp soy sauce',
      '1/2 tsp freshly cracked black pepper',
    ],
    steps: [
      'Melt butter in a wide skillet over medium heat and sauté garlic until golden and crisp.',
      'Add cooked rice, breaking up any clumps, and toss for 3–4 minutes.',
      'Drizzle soy sauce and season with black pepper.',
      'Garnish with sliced scallions and serve hot.',
    ],
  },
];

export function getRecipeBySlug(slug) {
  return SAMPLE_RECIPES.find((recipe) => recipe.slug === slug) || null;
}
