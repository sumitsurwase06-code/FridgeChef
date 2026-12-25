import { trackGeneration } from './chefUsage.js';
import crypto from 'node:crypto';
import { getEnv } from '../../config/env.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AppError } from '../../utils/AppError.js';
import { normalizeIngredientList } from '../scan/ingredientNormalizationService.js';
import { analyzeIngredientImageWithGemini } from './geminiClient.js';
import { INGREDIENT_PROMPT_VERSION } from './ingredientPrompt.js';
import { createAiResponseSchema } from './ingredientResponseSchema.js';

/**
 * Provider-agnostic ingredient recognition adapter.
 * Currently backed by Google Gemini; structured so a future YOLO detector can plug in cleanly.
 */
export async function recognizeIngredientsFromImage({
  buffer,
  mimeType,
  scanId = 'pending',
}) {
  const startedAt = Date.now();
  const { MAX_SCAN_INGREDIENTS } = getEnv();

  let model = null;
  let aiResult;
  try {
    aiResult = await analyzeIngredientImageWithGemini({ buffer, mimeType });
    model = aiResult.model;

    let parsedJson;
    try {
      parsedJson = JSON.parse(aiResult.rawText);
    } catch {
      throw new AppError(
        'AI provider returned malformed JSON.',
        HTTP_STATUS.BAD_GATEWAY,
        ERROR_CODES.AI_RESPONSE_INVALID
      );
    }

    const schema = createAiResponseSchema(MAX_SCAN_INGREDIENTS);
    const validation = schema.safeParse(parsedJson);
    if (!validation.success) {
      throw new AppError(
        'AI provider response failed structural validation.',
        HTTP_STATUS.BAD_GATEWAY,
        ERROR_CODES.AI_RESPONSE_INVALID
      );
    }

    const normalized = normalizeIngredientList(validation.data.ingredients);
    const detectedIngredients = normalized.map((item) => ({
      itemId: crypto.randomUUID(),
      name: item.name,
      normalizedName: item.normalizedName,
      category: item.category,
      quantity: item.quantity ?? null,
      unit: item.unit ?? null,
      certainty: item.certainty || 'uncertain',
    }));

    const warnings = [...validation.data.warnings];
    if (detectedIngredients.length === 0 && warnings.length === 0) {
      warnings.push(
        'No recognizable edible ingredients were detected. Try a clearer photo or add ingredients manually.'
      );
    }

    const durationMs = Date.now() - startedAt;
    if (process.env.NODE_ENV !== 'test') {
      console.info(
        `[AI_SCAN] scanId=${scanId} provider=gemini model=${model} durationMs=${durationMs} items=${detectedIngredients.length} status=success`
      );
    }

    trackGeneration('scan', true, aiResult.metadata, aiResult.started);
    return {
      provider: 'gemini',
      model,
      promptVersion: INGREDIENT_PROMPT_VERSION,
      detectedIngredients,
      warnings,
      processingDurationMs: durationMs,
    };
  } catch (error) {
    if (aiResult) trackGeneration('scan', false, aiResult.metadata, aiResult.started, error);
    const durationMs = Date.now() - startedAt;
    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        `[AI_SCAN] scanId=${scanId} provider=gemini model=${model || 'unconfigured'} durationMs=${durationMs} status=failed code=${error?.code || 'UNKNOWN'}`
      );
    }
    throw error;
  }
}
