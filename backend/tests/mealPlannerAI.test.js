import { expect, it, vi } from 'vitest';
import { selectRecipes } from '../src/services/ai/mealPlanner.js';

const generate = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({
  Type: { ARRAY: 'ARRAY', INTEGER: 'INTEGER' },
  GoogleGenAI: class { models = { generateContent: generate }; },
}));
vi.mock('../src/services/ai/geminiClient.js', () => ({
  getGeminiConfig: () => ({ apiKey: 'mock', model: 'mock', timeoutMs: 3000 }),
}));

it('sends only recipe display fields and meal types and rejects invalid provider selections', async () => {
  const select = () => selectRecipes([{ title: 'Rice', cuisine: 'Indian', totalMinutes: 20, _id: 'private' }],
    [{ date: '2027-01-01', meal: 'lunch' }]);
  generate.mockResolvedValueOnce({ text: '[0]' });
  expect(await select()).toEqual([0]);
  expect(JSON.parse(generate.mock.calls[0][0].contents)).toEqual({
    slots: ['lunch'], options: [[0, 'Rice', 'Indian', 20]],
  });
  for (const text of ['[1]', '[-1]', '[]', '[0,0]', '["0"]', 'invalid']) {
    generate.mockResolvedValueOnce({ text });
    expect(await select()).toBeNull();
  }
  generate.mockRejectedValueOnce(new Error('offline'));
  expect(await select()).toBeNull();
});
