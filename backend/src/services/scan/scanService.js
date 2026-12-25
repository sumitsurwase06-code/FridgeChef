import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { IngredientScan } from '../../models/IngredientScan.js';
import { AppError } from '../../utils/AppError.js';
import { recognizeIngredientsFromImage } from '../ai/ingredientRecognitionService.js';
import { validateAndProcessImage } from './imageProcessingService.js';
import { normalizeIngredientList } from './ingredientNormalizationService.js';

function sanitizeConfirmedIngredients(ingredients = []) {
  const normalized = normalizeIngredientList(ingredients);
  return normalized.map((item) => ({
    itemId: item.itemId || crypto.randomUUID(),
    name: item.name,
    normalizedName: item.normalizedName,
    category: item.category,
    quantity: item.quantity ?? null,
    unit: item.unit ?? null,
  }));
}

/**
 * Validates an uploaded/captured image, invokes the AI recognition adapter,
 * and stores the editable scan result in MongoDB.
 */
export async function processImageScan({ userId, rawBuffer, source = 'upload' }) {
  const normalizedSource = source === 'camera' ? 'camera' : 'upload';
  const processed = await validateAndProcessImage(rawBuffer);

  let aiResult;
  try {
    aiResult = await recognizeIngredientsFromImage({
      buffer: processed.buffer,
      mimeType: processed.mimeType,
    });
  } catch (error) {
    // Best-effort failure record without blocking error propagation
    try {
      await IngredientScan.create({
        userId,
        source: normalizedSource,
        status: 'failed',
        errorCode: error?.code || ERROR_CODES.AI_SERVICE_UNAVAILABLE,
        warnings: [error?.message || 'AI recognition failed.'],
      });
    } catch {
      // Ignore if DB is unavailable
    }
    throw error;
  }

  const scan = await IngredientScan.create({
    userId,
    source: normalizedSource,
    status: 'review',
    provider: aiResult.provider,
    model: aiResult.model,
    promptVersion: aiResult.promptVersion,
    detectedIngredients: aiResult.detectedIngredients,
    confirmedIngredients: [],
    warnings: aiResult.warnings,
    processingDurationMs: aiResult.processingDurationMs,
  });

  return scan.toJSON();
}

/**
 * Creates a confirmed manual-entry scan without calling the AI provider.
 */
export async function createManualScan({ userId, ingredients }) {
  const confirmedIngredients = sanitizeConfirmedIngredients(ingredients);
  if (confirmedIngredients.length === 0) {
    throw new AppError(
      'Please provide at least one valid ingredient.',
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const scan = await IngredientScan.create({
    userId,
    source: 'manual',
    status: 'confirmed',
    provider: null,
    model: null,
    promptVersion: null,
    detectedIngredients: [],
    confirmedIngredients,
    warnings: [],
    confirmedAt: new Date(),
  });

  return scan.toJSON();
}

/**
 * Lists paginated scan history for the authenticated user.
 */
export async function listUserScans({
  userId,
  page = 1,
  limit = 10,
  view,
  status,
  from,
  to,
}) {
  const filter = { userId };

  if (status) {
    filter.status = status;
  }

  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const skip = (page - 1) * limit;
  const sort = { createdAt: -1, _id: -1 };
  const compact = view === 'summary';
  const count = field => ({ $size: { $ifNull: ['$' + field, []] } });
  const rows = compact ? IngredientScan.aggregate([
    { $match: { ...filter, userId: new mongoose.Types.ObjectId(userId) } },
    { $sort: sort }, { $skip: skip }, { $limit: limit },
    { $project: {
      _id: 0, id: { $toString: '$_id' }, status: 1, source: 1, createdAt: 1,
      detectedCount: count('detectedIngredients'), confirmedCount: count('confirmedIngredients'),
      importedCount: count('importedIndexes'),
    } },
  ]) : IngredientScan.find(filter).sort(sort).skip(skip).limit(limit);
  const [scans, total] = await Promise.all([
    rows,
    IngredientScan.countDocuments(filter),
  ]);

  return {
    scans: compact ? scans : scans.map((doc) => doc.toJSON()),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Retrieves a single scan enforcing server-side user ownership.
 */
export async function getUserScanById({ userId, scanId }) {
  const scan = await IngredientScan.findOne({ _id: scanId, userId });
  if (!scan) {
    throw new AppError(
      'Scan record not found.',
      HTTP_STATUS.NOT_FOUND,
      ERROR_CODES.SCAN_NOT_FOUND
    );
  }
  return scan.toJSON();
}

/**
 * Idempotently confirms a user's reviewed ingredient list for a scan.
 */
export async function confirmUserScan({ userId, scanId, ingredients }) {
  const confirmedIngredients = sanitizeConfirmedIngredients(ingredients);

  const updated = await IngredientScan.findOneAndUpdate(
    { _id: scanId, userId, status: 'review' },
    {
      $set: {
        status: 'confirmed',
        confirmedIngredients,
        confirmedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true }
  );

  if (updated) {
    return { scan: updated.toJSON(), alreadyConfirmed: false };
  }

  const existing = await IngredientScan.findOne({ _id: scanId, userId });
  if (!existing) {
    throw new AppError(
      'Scan record not found.',
      HTTP_STATUS.NOT_FOUND,
      ERROR_CODES.SCAN_NOT_FOUND
    );
  }

  if (existing.status !== 'confirmed') {
    throw new AppError('Only scans awaiting review can be confirmed.', HTTP_STATUS.CONFLICT, ERROR_CODES.SCAN_NOT_REVIEWABLE);
  }
  return { scan: existing.toJSON(), alreadyConfirmed: true };
}

/**
 * Deletes a scan owned by the authenticated user.
 */
export async function deleteUserScan({ userId, scanId }) {
  const deleted = await IngredientScan.findOneAndDelete({
    _id: scanId,
    userId,
    $or: [{ importLockUntil: null }, { importLockUntil: { $lte: new Date() } }],
  });

  if (!deleted) {
    if (await IngredientScan.exists({ _id: scanId, userId })) {
      throw new AppError('Wait for the pantry import to finish.', HTTP_STATUS.CONFLICT, ERROR_CODES.SCAN_IMPORT_CONFLICT);
    }
    throw new AppError(
      'Scan record not found.',
      HTTP_STATUS.NOT_FOUND,
      ERROR_CODES.SCAN_NOT_FOUND
    );
  }
}
