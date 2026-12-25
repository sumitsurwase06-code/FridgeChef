import { Buffer } from 'node:buffer';
import sharp from 'sharp';
import { askChef } from '../src/services/ai/chefChat.js';
import { getGeminiConfig } from '../src/services/ai/geminiClient.js';
import { recognizeIngredientsFromImage } from '../src/services/ai/ingredientRecognitionService.js';
import { selectRecipes } from '../src/services/ai/mealPlanner.js';
import { validateAndProcessImage } from '../src/services/scan/imageProcessingService.js';
import { ERROR_CODES } from '../src/constants/errorCodes.js';

// Explicit live run only. Never load accounts, pantry records or photos from disk.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/fridgechef_unused';
const knownCodes = new Set([...Object.values(ERROR_CODES), 'RECIPE_CONFLICT']);
async function check(label, evaluate) {
  const start = Date.now();
  try {
    const passed = await evaluate();
    console.log(passed ? 'PASS' : 'FAIL', label, Date.now() - start, 'ms');
    if (!passed) process.exitCode = 1;
    return passed;
  } catch (error) {
    console.error('FAIL', label, knownCodes.has(error?.code) ? error.code : 'UNEXPECTED_ERROR');
    process.exitCode = 1;
    return false;
  }
}

async function run() {
  if (!getGeminiConfig().apiKey) {
    console.error('Live AI verification requires GEMINI_API_KEY in backend/.env.');
    process.exitCode = 1;
    return;
  }
  const available = await check('chat relevance', async () => {
    const text = await askChef({ message: 'In one English sentence, suggest a simple way to cook carrots. Mention carrots.' });
    return /\bcarrots?\b/i.test(text) && text.length <= 500;
  });
  if (!available) return;

  await check('structured recipe and restrictions', async () => {
    const recipe = await askChef({
      message: 'Create a two-serving vegan carrot soup in English using carrots, water and salt. Use exactly three steps.',
      generateRecipe: true,
      preferences: { profile: { dietaryPreference: 'vegan', allergies: ['peanut'], excludedIngredients: ['onion'] } },
    });
    return recipe.servings === 2 && recipe.steps.length === 3 &&
      recipe.ingredients.some(row => /\bcarrots?\b/i.test(row.name));
  });

  await check('ingredient recognition', async () => {
    const fixture = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400">
      <rect width="640" height="400" fill="white"/>
      <ellipse cx="170" cy="218" rx="128" ry="109" fill="#e12b19"/>
      <path fill="#34882f" d="M170 122l-70-28 42 4-18-39 40 35 11-50 12 51 55-14-41 33 25 28z"/>
      <ellipse cx="110" cy="175" rx="24" ry="13" fill="#ff7961"/>
      <path fill="#369237" d="M448 122Q332 0 423 47L440 99Q472 -61 470 95Q561 0 491 121Z"/>
      <path fill="#fa8115" d="M395 128Q455 78 512 128Q501 270 447 372Q392 236 395 128Z"/>
      <path stroke="#c95b14" stroke-width="5" d="M401 161h43M461 212h34M418 260h32"/>
    </svg>`;
    const png = await sharp(Buffer.from(fixture)).png().toBuffer();
    const result = await recognizeIngredientsFromImage(await validateAndProcessImage(png));
    const detected = new Set(result.detectedIngredients.map(row => row.normalizedName.toLowerCase().replace(/s$/, '')));
    const hits = ['tomato', 'carrot'].filter(name => detected.has(name)).length;
    console.log('Expected labels matched', hits, 'of 2. Additional labels', detected.size - hits);
    return hits === 2 && detected.size === 2;
  });

  await check('meal selection', async () => {
    const choices = await selectRecipes([
      { title: 'Breakfast oats', cuisine: 'American', totalMinutes: 10 },
      { title: 'Tomato rice', cuisine: 'Indian', totalMinutes: 25 },
    ], [{ meal: 'breakfast' }, { meal: 'lunch' }]);
    return choices?.[0] === 0 && choices[1] === 1;
  });
}

run().catch(() => {
  console.error('Live verification failed during setup. Check backend configuration.');
  process.exitCode = 1;
});
