import { Buffer } from 'node:buffer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { askChef } from '../src/services/ai/chefChat.js';
import { recognizeIngredientsFromImage } from '../src/services/ai/ingredientRecognitionService.js';
import { selectRecipes } from '../src/services/ai/mealPlanner.js';

const generate = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', async original => ({
  ...await original(),
  GoogleGenAI: class { models = { generateContent: generate }; },
}));
vi.mock('../src/config/env.js', () => ({
  getEnv: () => ({
    isTest: true, GEMINI_API_KEY: 'fixture', GEMINI_MODEL: 'test',
    AI_SCAN_TIMEOUT_MS: 3000, MAX_SCAN_INGREDIENTS: 3,
  }),
}));

beforeEach(() => { generate.mockReset(); });
afterEach(() => vi.useRealTimers());

const row = { name: 'Carrot', quantity: 2, unit: 'piece' };
const recipe = {
  title: 'Carrot soup', minutes: 20, servings: 2, ingredients: [row],
  steps: ['Chop carrots.', 'Simmer in water.'], notes: 'Serve warm.',
  perServing: { caloriesKcal: 45, proteinG: 1, carbsG: 10, fatG: 0 },
};
const profile = { dietaryPreference: 'vegan', allergies: ['Peanut', 'Sesame'], excludedIngredients: ['Onion'] };
const cook = () => askChef({ message: 'Make soup', generateRecipe: true, preferences: { profile } });
const scan = () => recognizeIngredientsFromImage({ buffer: Buffer.from('fixture'), mimeType: 'image/png' });
const select = () => selectRecipes([{ title: 'Soup', cuisine: 'Indian', totalMinutes: 20 }], [{ meal: 'lunch' }]);
const invalid = { code: 'AI_RESPONSE_INVALID', statusCode: 502 };
const reply = data => generate.mockResolvedValueOnce({ text: JSON.stringify(data) });

it('validates recipe measures and sends structured output instructions', async () => {
  reply(recipe);
  expect(await cook()).toMatchObject({ ...recipe, ingredients: [{ ...row, amount: '2 piece' }] });
  const { config, contents } = generate.mock.calls[0][0];
  expect(config.responseMimeType).toBe('application/json');
  expect(JSON.parse(contents[0].parts[0].text).preferences.profile).toEqual(profile);
});

it.each(['Roasted groundnuts', 'Tahini', 'Onion', 'Paneer', 'Chicken', 'Eggs', 'Honey'])(
  'rejects a generated ingredient conflicting with the profile (%s)', async name => {
    reply({ ...recipe, ingredients: [row, { ...row, name }] });
    await expect(cook()).rejects.toMatchObject({ code: 'RECIPE_CONFLICT', statusCode: 422 });
  });

it.each(['Eggplant', 'Coconut milk'])('allows compatible ingredient names (%s)', async name => {
  reply({ ...recipe, ingredients: [{ ...row, name }] });
  expect((await cook()).ingredients[0].name).toBe(name);
});

it.each([
  { servings: 0 }, { servings: 2.5 }, { minutes: -1 }, { steps: [] }, { notes: ' ' },
  { ingredients: [] }, { ingredients: [{ ...row, quantity: 0 }] },
  { ingredients: [{ ...row, unit: 'handful' }] },
  { perServing: { ...recipe.perServing, fatG: -2 } }, { unexpected: true },
])('rejects incomplete or unusable recipes %o', async changes => {
  reply({ ...recipe, ...changes });
  await expect(cook()).rejects.toMatchObject(invalid);
});

it.each([
  { promptFeedback: { blockReason: 'SAFETY' } },
  { candidates: [{ finishReason: 'MAX_TOKENS' }] },
  { candidates: [{ finishReason: 'SAFETY' }] },
])('rejects blocked or partial results even when returned text parses %o', async flags => {
  for (const [operation, payload] of [[cook, recipe], [scan, { ingredients: [] }], [select, [0]]]) {
    generate.mockResolvedValueOnce({ text: JSON.stringify(payload), ...flags });
    if (operation === select) expect(await operation()).toBeNull();
    else await expect(operation()).rejects.toMatchObject(invalid);
  }
});

it('keeps confident aliases, removes duplicates and leaves unknown amounts unset', async () => {
  reply({ ingredients: [
    { name: 'Tamatar', certainty: 'uncertain', category: 'vegetable', quantity: 3, unit: 'piece' },
    { name: 'Tomato', certainty: 'likely', category: 'vegetable' },
    { name: 'Pyaz', category: 'vegetable' },
  ] });
  expect((await scan()).detectedIngredients).toMatchObject([
    { normalizedName: 'Tomato', quantity: null, certainty: 'likely' },
    { normalizedName: 'Onion', quantity: null },
  ]);
});

it.each([{}, { ingredients: [null] }, { ingredients: Array(4).fill(row) }, { warnings: 1, ingredients: [] }])(
  'rejects malformed or excessive detections %o', async payload => {
    reply(payload);
    await expect(scan()).rejects.toMatchObject(invalid);
    expect(generate).toHaveBeenCalledOnce();
  });

it.each([[401, 'AI_SERVICE_UNAVAILABLE', 1], [429, 'AI_PROVIDER_RATE_LIMITED', 1],
  [503, 'AI_SERVICE_UNAVAILABLE', 2]])('bounds retries for provider status %i', async (status, code, attempts) => {
  generate.mockRejectedValue({ status, message: 'private upstream detail' });
  await expect(scan()).rejects.toMatchObject({ code, message: expect.not.stringContaining('private upstream') });
  expect(generate).toHaveBeenCalledTimes(attempts);
  expect(generate.mock.calls[0][0].config.httpOptions.retryOptions.attempts).toBe(1);
});

it('aborts the pending image request at its deadline and allows a subsequent scan', async () => {
  vi.useFakeTimers();
  generate.mockImplementationOnce(() => new Promise(() => {}));
  const timeout = expect(scan()).rejects.toMatchObject({ code: 'SCAN_TIMEOUT', statusCode: 504 });
  await vi.advanceTimersByTimeAsync(3000);
  await timeout;
  expect(generate.mock.calls[0][0].config.abortSignal.aborted).toBe(true);
  reply({ ingredients: [] });
  expect((await scan()).warnings).toHaveLength(1);
});
