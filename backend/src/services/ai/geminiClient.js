import { trackGeneration } from './chefUsage.js';
import { GoogleGenAI } from '@google/genai';
import { getEnv } from '../../config/env.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AppError } from '../../utils/AppError.js';
import { INGREDIENT_RECOGNITION_PROMPT } from './ingredientPrompt.js';
import { GEMINI_RESPONSE_SCHEMA } from './ingredientResponseSchema.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export function getGeminiConfig() {
  const env = getEnv();
  return {
    apiKey: env.GEMINI_API_KEY || '',
    model: env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    timeoutMs: env.AI_SCAN_TIMEOUT_MS,
  };
}

function mapProviderError(error) {
  if (error instanceof AppError) {
    return error;
  }

  const status = error?.status || error?.statusCode;
  const message = String(error?.message || '').toLowerCase();

  if (error?.name === 'AbortError' || message.includes('timeout')) {
    return new AppError(
      'AI ingredient recognition timed out. Please try again or enter ingredients manually.',
      HTTP_STATUS.GATEWAY_TIMEOUT,
      ERROR_CODES.SCAN_TIMEOUT
    );
  }

  if (status === 429 || message.includes('quota') || message.includes('rate limit')) {
    return new AppError(
      'AI recognition is temporarily rate limited. Please wait a moment or use manual entry.',
      HTTP_STATUS.TOO_MANY_REQUESTS,
      ERROR_CODES.AI_PROVIDER_RATE_LIMITED
    );
  }

  if (status === 401 || status === 403 || message.includes('api key')) {
    return new AppError(
      'AI recognition service credentials are invalid or unauthorized.',
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_CODES.AI_SERVICE_UNAVAILABLE
    );
  }

  if (status === 404 || message.includes('not found') || message.includes('unsupported')) {
    return new AppError(
      'Configured AI model is currently unavailable.',
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_CODES.AI_SERVICE_UNAVAILABLE
    );
  }

  return new AppError(
    'AI ingredient recognition is temporarily unavailable. You can retry or enter ingredients manually.',
    HTTP_STATUS.SERVICE_UNAVAILABLE,
    ERROR_CODES.AI_SERVICE_UNAVAILABLE
  );
}

function isTransientError(error) {
  const status = error?.status || error?.statusCode;
  return status >= 500 && status < 600;
}

/**
 * Calls Google Gen AI SDK with an image buffer and requests structured JSON output.
 * Enforces configured timeout and bounds retries to at most 1 transient retry.
 * @param {{ buffer: Buffer, mimeType: string }} input
 * @returns {Promise<{ rawText: string, model: string }>}
 */
export async function analyzeIngredientImageWithGemini({ buffer, mimeType }) {
  const { apiKey, model, timeoutMs } = getGeminiConfig();

  if (!apiKey) {
    throw new AppError(
      'AI ingredient recognition is not configured on the server. Please use manual ingredient entry.',
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_CODES.AI_SERVICE_NOT_CONFIGURED
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const base64Image = buffer.toString('base64');

  const executeCall = async () => {
    const controller = new globalThis.AbortController();
    let timerId;
    let metadata;
    const started = Date.now();
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(() => {
        const timeoutErr = new Error('Gemini request timed out');
        timeoutErr.name = 'AbortError';
        reject(timeoutErr);
        controller.abort();
      }, timeoutMs);
      timerId.unref?.();
    });

    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                { text: INGREDIENT_RECOGNITION_PROMPT },
                {
                  inlineData: {
                    mimeType,
                    data: base64Image,
                  },
                },
              ],
            },
          ],
          config: {
            abortSignal: controller.signal,
            httpOptions: { timeout: timeoutMs, retryOptions: { attempts: 1 } },
            responseMimeType: 'application/json',
            responseSchema: GEMINI_RESPONSE_SCHEMA,
            temperature: 0.1,
          },
        }),
        timeoutPromise,
      ]);

      metadata = response?.usageMetadata;
      const reason = response?.candidates?.[0]?.finishReason;
      const text = response?.text;
      if (response?.promptFeedback?.blockReason || (reason && reason !== 'STOP') ||
          typeof text !== 'string' || !text.trim()) {
        throw new AppError(
          'AI provider returned an empty or blocked response.',
          HTTP_STATUS.BAD_GATEWAY,
          ERROR_CODES.AI_RESPONSE_INVALID
        );
      }

      // The recognition service records this attempt after schema validation.
      return { rawText: text, model, started, metadata };
    } catch (error) {
      trackGeneration('scan', false, metadata, started, error);
      throw error;
    } finally {
      clearTimeout(timerId);
    }
  };

  try {
    return await executeCall();
  } catch (firstError) {
    if (isTransientError(firstError)) {
      try {
        return await executeCall();
      } catch (retryError) {
        throw mapProviderError(retryError);
      }
    }
    throw mapProviderError(firstError);
  }
}
