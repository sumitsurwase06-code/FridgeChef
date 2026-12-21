import { Type } from '@google/genai';
import { z } from 'zod';
import {
  CERTAINTY_LEVELS,
  INGREDIENT_CATEGORIES,
  INGREDIENT_UNITS,
} from '../../constants/ingredientCategories.js';

export const GEMINI_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: [...INGREDIENT_CATEGORIES],
          },
          quantity: {
            type: Type.NUMBER,
            nullable: true,
          },
          unit: {
            type: Type.STRING,
            enum: [...INGREDIENT_UNITS],
            nullable: true,
          },
          certainty: {
            type: Type.STRING,
            enum: [...CERTAINTY_LEVELS],
          },
        },
        required: ['name', 'category', 'quantity', 'unit', 'certainty'],
      },
    },
    warnings: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['ingredients', 'warnings'],
};

const detectedIngredientItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Ingredient name cannot be empty.')
    .max(80, 'Ingredient name is too long.'),
  category: z.enum(INGREDIENT_CATEGORIES).catch('other'),
  quantity: z
    .number()
    .finite()
    .positive()
    .max(10000)
    .nullable()
    .optional()
    .transform((val) => (val === undefined ? null : val)),
  unit: z
    .enum(INGREDIENT_UNITS)
    .nullable()
    .optional()
    .transform((val) => (val === undefined ? null : val)),
  certainty: z.enum(CERTAINTY_LEVELS).default('uncertain'),
});

export function createAiResponseSchema(maxIngredients = 50) {
  return z.object({
    ingredients: z.array(detectedIngredientItemSchema).max(maxIngredients),
    warnings: z
      .array(z.string().trim().max(240))
      .max(10)
      .default([]),
  });
}
