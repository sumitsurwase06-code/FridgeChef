import { askChef } from '../src/services/ai/chefChat.js';
import { getGeminiConfig } from '../src/services/ai/geminiClient.js';
import { AppError } from '../src/utils/AppError.js';

let stage = 'configuration';
try {
  if (!getGeminiConfig().apiKey) throw new AppError('Key missing', 503, 'AI_SERVICE_NOT_CONFIGURED');
  stage = 'chat';
  const message = 'In one sentence, how do I grate a carrot? Mention the word carrot.';
  const reply = await askChef({ message, language: 'English' });
  if (!/carrot/i.test(reply) || !/grat|shred/i.test(reply)) throw new Error();
  console.log('PASS live cooking answer');
  stage = 'recipe';
  const recipe = await askChef({
    message: 'Create a vegan raw carrot and lemon salad for exactly 2 servings in 10 minutes or less. Give at least two distinct steps. Avoid peanuts.',
    generateRecipe: true, language: 'English', history: [{ message, reply }],
    pantry: { partial: false, items: [{ name: 'Carrot', quantity: 250, unit: 'g', expiryDate: null }] },
    preferences: { profile: { dietaryPreference: 'vegan', allergies: ['peanut'], excludedIngredients: [] } },
  });
  const names = recipe.ingredients.map(row => row.name).join(' ');
  const checks = {
    servings: recipe.servings === 2, time: recipe.minutes <= 10,
    carrot: /carrot/i.test(names), lemon: /lemon/i.test(names),
    steps: new Set(recipe.steps).size >= 2,
  };
  const failed = Object.keys(checks).filter(name => !checks[name]);
  if (failed.length) {
    console.error('Unmet recipe constraints: ' + failed.join(', '));
    throw new Error();
  }
  console.log('PASS live structured recipe, ingredient, serving, time and step checks');
} catch (error) {
  const code = error instanceof AppError ? error.code : stage === 'configuration' ? 'INVALID_ENV' : 'QUALITY_CHECK_FAILED';
  console.error('FAIL live AI Chef ' + stage + ' (' + code + ')');
  process.exitCode = 1;
}
