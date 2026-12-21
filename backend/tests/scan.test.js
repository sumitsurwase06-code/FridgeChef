import { Buffer } from 'node:buffer';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { ERROR_CODES } from '../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../src/constants/httpStatus.js';
import { IngredientScan } from '../src/models/IngredientScan.js';
import { User } from '../src/models/User.js';
import * as geminiClient from '../src/services/ai/geminiClient.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';
import { validateAndProcessImage } from '../src/services/scan/imageProcessingService.js';
import {
  normalizeIngredientList,
  normalizeIngredientName,
} from '../src/services/scan/ingredientNormalizationService.js';
import { AppError } from '../src/utils/AppError.js';

const app = createApp({ corsOrigins: ['http://localhost:5173'], isTest: true });

const USER_ID = '65f1a2b3c4d5e6f7a8b9c0d1';
const SCAN_ID = '65f1a2b3c4d5e6f7a8b9c0f9';

function authHeader(userId = USER_ID) {
  const { token } = signAccessToken({ id: userId, role: 'user' });
  return `Bearer ${token}`;
}

async function createSamplePngBuffer(width = 32, height = 32) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 255, g: 214, b: 0 },
    },
  })
    .png()
    .toBuffer();
}

function mockAuthenticatedUser(userId = USER_ID) {
  vi.spyOn(User, 'findById').mockResolvedValue({
    _id: userId,
    fullName: 'Test Chef',
    email: 'chef@example.com',
    role: 'user',
    status: 'active',
    onboardingCompleted: true,
  });
}

describe('FridgeChef AI Scanner & Recognition API (Phase 4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Ingredient Normalization Service', () => {
    it('normalizes English plurals and Indian kitchen aliases accurately', () => {
      expect(normalizeIngredientName('Tomatoes').normalizedName).toBe('Tomato');
      expect(normalizeIngredientName('Aloo').normalizedName).toBe('Potato');
      expect(normalizeIngredientName('pyaz').normalizedName).toBe('Onion');
      expect(normalizeIngredientName('tamatar').normalizedName).toBe('Tomato');
      expect(normalizeIngredientName('Palak').normalizedName).toBe('Spinach');
      expect(normalizeIngredientName('Dahi').normalizedName).toBe('Yogurt');
      expect(normalizeIngredientName('Bell Pepper').normalizedName).toBe('Capsicum');
      expect(normalizeIngredientName('Garbanzo Beans').normalizedName).toBe('Chickpea');
    });

    it('deduplicates repeated normalized ingredients without summing unrelated quantities', () => {
      const result = normalizeIngredientList([
        { name: 'Tomatoes', category: 'vegetable', quantity: null, unit: null, certainty: 'uncertain' },
        { name: 'Tamatar', category: 'vegetable', quantity: 3, unit: 'piece', certainty: 'likely' },
      ]);

      expect(result).toHaveLength(1);
      expect(result[0].normalizedName).toBe('Tomato');
      expect(result[0].quantity).toBe(3);
      expect(result[0].certainty).toBe('likely');
    });
  });

  describe('Image Validation & Processing', () => {
    it('rejects excessive image dimensions (> 8192px)', async () => {
      const oversizedPng = await sharp({
        create: {
          width: 8500,
          height: 10,
          channels: 3,
          background: { r: 0, g: 0, b: 0 },
        },
      })
        .png()
        .toBuffer();

      await expect(validateAndProcessImage(oversizedPng)).rejects.toMatchObject({
        code: ERROR_CODES.INVALID_IMAGE,
      });
    });

    it('rejects corrupted images even with valid JPEG magic bytes', async () => {
      const corruptedJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x99]);
      await expect(validateAndProcessImage(corruptedJpeg)).rejects.toMatchObject({
        code: ERROR_CODES.INVALID_IMAGE,
      });
    });
  });

  describe('Authentication & Upload Validation', () => {
    it('rejects unauthorized scan requests with 401', async () => {
      const res = await request(app).get('/api/v1/scans');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects invalid image format (SVG / text) with 400', async () => {
      mockAuthenticatedUser();
      const res = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .attach('image', Buffer.from('<svg></svg>'), {
          filename: 'bad.svg',
          contentType: 'image/svg+xml',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('UNSUPPORTED_IMAGE_FORMAT');
    });

    it('rejects oversized images (> 5MB) with 413', async () => {
      mockAuthenticatedUser();
      const bigBuffer = Buffer.alloc(6 * 1024 * 1024, 0xff);
      const res = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .attach('image', bigBuffer, {
          filename: 'huge.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe('IMAGE_TOO_LARGE');
    });
  });

  describe('AI Recognition & Error Handling', () => {
    it('processes valid multipart upload with structured Gemini response', async () => {
      mockAuthenticatedUser();
      const pngBuffer = await createSamplePngBuffer();

      vi.spyOn(geminiClient, 'analyzeIngredientImageWithGemini').mockResolvedValueOnce({
        model: 'gemini-2.5-flash',
        rawText: JSON.stringify({
          ingredients: [
            { name: 'Tomatoes', category: 'vegetable', quantity: 3, unit: 'piece', certainty: 'likely' },
            { name: 'Aloo', category: 'vegetable', quantity: null, unit: null, certainty: 'uncertain' },
          ],
          warnings: [],
        }),
      });

      vi.spyOn(IngredientScan, 'create').mockImplementationOnce(async (doc) => ({
        ...doc,
        _id: SCAN_ID,
        toJSON() {
          return {
            id: SCAN_ID,
            userId: String(doc.userId),
            source: doc.source,
            status: doc.status,
            provider: doc.provider,
            model: doc.model,
            promptVersion: doc.promptVersion,
            detectedIngredients: doc.detectedIngredients,
            confirmedIngredients: doc.confirmedIngredients,
            warnings: doc.warnings,
            processingDurationMs: doc.processingDurationMs,
          };
        },
      }));

      const res = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .field('source', 'upload')
        .attach('image', pngBuffer, {
          filename: 'fridge.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.scan.status).toBe('review');
      expect(res.body.data.scan.detectedIngredients).toHaveLength(2);
      expect(res.body.data.scan.detectedIngredients[0].normalizedName).toBe('Tomato');
      expect(res.body.data.scan.detectedIngredients[1].normalizedName).toBe('Potato');
    });

    it('handles empty recognition result gracefully with warning feedback', async () => {
      mockAuthenticatedUser();
      const pngBuffer = await createSamplePngBuffer();

      vi.spyOn(geminiClient, 'analyzeIngredientImageWithGemini').mockResolvedValueOnce({
        model: 'gemini-2.5-flash',
        rawText: JSON.stringify({ ingredients: [], warnings: [] }),
      });

      vi.spyOn(IngredientScan, 'create').mockImplementationOnce(async (doc) => ({
        toJSON: () => ({ id: SCAN_ID, ...doc, userId: String(doc.userId) }),
      }));

      const res = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .attach('image', pngBuffer, { filename: 'empty.png', contentType: 'image/png' });

      expect(res.status).toBe(201);
      expect(res.body.data.scan.detectedIngredients).toEqual([]);
      expect(res.body.data.scan.warnings.length).toBeGreaterThan(0);
    });

    it('returns 502 when Gemini returns malformed/invalid response', async () => {
      mockAuthenticatedUser();
      const pngBuffer = await createSamplePngBuffer();

      vi.spyOn(geminiClient, 'analyzeIngredientImageWithGemini').mockResolvedValueOnce({
        model: 'gemini-2.5-flash',
        rawText: '{not-valid-json',
      });
      vi.spyOn(IngredientScan, 'create').mockResolvedValue({});

      const res = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .attach('image', pngBuffer, { filename: 'test.png', contentType: 'image/png' });

      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe('AI_RESPONSE_INVALID');
    });

    it('returns 504 on provider timeout, 429 on rate limit, and 503 when unconfigured', async () => {
      mockAuthenticatedUser();
      const pngBuffer = await createSamplePngBuffer();

      vi.spyOn(IngredientScan, 'create').mockResolvedValue({});

      vi.spyOn(geminiClient, 'analyzeIngredientImageWithGemini').mockRejectedValueOnce(
        new AppError('Timed out', HTTP_STATUS.GATEWAY_TIMEOUT, ERROR_CODES.SCAN_TIMEOUT)
      );
      const timeoutRes = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .attach('image', pngBuffer, { filename: 't.png', contentType: 'image/png' });
      expect(timeoutRes.status).toBe(504);
      expect(timeoutRes.body.error.code).toBe('SCAN_TIMEOUT');

      vi.spyOn(geminiClient, 'analyzeIngredientImageWithGemini').mockRejectedValueOnce(
        new AppError('Rate limit', HTTP_STATUS.TOO_MANY_REQUESTS, ERROR_CODES.AI_PROVIDER_RATE_LIMITED)
      );
      const rateRes = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .attach('image', pngBuffer, { filename: 'r.png', contentType: 'image/png' });
      expect(rateRes.status).toBe(429);
      expect(rateRes.body.error.code).toBe('AI_PROVIDER_RATE_LIMITED');

      vi.spyOn(geminiClient, 'analyzeIngredientImageWithGemini').mockRejectedValueOnce(
        new AppError('Missing key', HTTP_STATUS.SERVICE_UNAVAILABLE, ERROR_CODES.AI_SERVICE_NOT_CONFIGURED)
      );
      const configRes = await request(app)
        .post('/api/v1/scans')
        .set('Authorization', authHeader())
        .attach('image', pngBuffer, { filename: 'c.png', contentType: 'image/png' });
      expect(configRes.status).toBe(503);
      expect(configRes.body.error.code).toBe('AI_SERVICE_NOT_CONFIGURED');
    });
  });

  describe('Manual Entry, Confirmation, History, Ownership & Deletion', () => {
    it('creates a confirmed manual scan without Gemini', async () => {
      mockAuthenticatedUser();
      vi.spyOn(IngredientScan, 'create').mockImplementationOnce(async (doc) => ({
        toJSON: () => ({ id: SCAN_ID, ...doc, userId: String(doc.userId) }),
      }));

      const res = await request(app)
        .post('/api/v1/scans/manual')
        .set('Authorization', authHeader())
        .send({
          ingredients: [
            { name: 'Pyaz', category: 'vegetable', quantity: 2, unit: 'piece' },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.scan.source).toBe('manual');
      expect(res.body.data.scan.status).toBe('confirmed');
      expect(res.body.data.scan.provider).toBeNull();
      expect(res.body.data.scan.confirmedIngredients[0].normalizedName).toBe('Onion');
    });

    it('confirms a scan idempotently on repeated requests', async () => {
      mockAuthenticatedUser();
      const confirmedPayload = {
        id: SCAN_ID,
        userId: USER_ID,
        status: 'confirmed',
        confirmedIngredients: [
          { itemId: 'i1', name: 'Tomato', normalizedName: 'Tomato', category: 'vegetable', quantity: 3, unit: 'piece' },
        ],
      };

      vi.spyOn(IngredientScan, 'findOneAndUpdate')
        .mockResolvedValueOnce({ toJSON: () => confirmedPayload })
        .mockResolvedValueOnce(null);

      vi.spyOn(IngredientScan, 'findOne').mockResolvedValueOnce({
        status: confirmedPayload.status,
        toJSON: () => confirmedPayload,
      });

      const first = await request(app)
        .post(`/api/v1/scans/${SCAN_ID}/confirm`)
        .set('Authorization', authHeader())
        .send({
          ingredients: [{ name: 'Tomato', category: 'vegetable', quantity: 3, unit: 'piece' }],
        });

      expect(first.status).toBe(200);
      expect(first.body.data.alreadyConfirmed).toBe(false);

      const second = await request(app)
        .post(`/api/v1/scans/${SCAN_ID}/confirm`)
        .set('Authorization', authHeader())
        .send({
          ingredients: [{ name: 'Tomato', category: 'vegetable', quantity: 3, unit: 'piece' }],
        });

      expect(second.status).toBe(200);
      expect(second.body.data.alreadyConfirmed).toBe(true);
    });

    it('prevents cross-user scan access (returns 404)', async () => {
      mockAuthenticatedUser('65f1a2b3c4d5e6f7a8b9c999');
      vi.spyOn(IngredientScan, 'findOne').mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`/api/v1/scans/${SCAN_ID}`)
        .set('Authorization', authHeader('65f1a2b3c4d5e6f7a8b9c999'));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SCAN_NOT_FOUND');
    });

    it('returns paginated scan history for authenticated user', async () => {
      mockAuthenticatedUser();
      const chain = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([
          { toJSON: () => ({ id: SCAN_ID, status: 'confirmed', source: 'manual' }) },
        ]),
      };
      vi.spyOn(IngredientScan, 'find').mockReturnValue(chain);
      vi.spyOn(IngredientScan, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/scans?page=1&limit=10&status=confirmed')
        .set('Authorization', authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data.scans).toHaveLength(1);
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
    });

    it('deletes owned scan with 204', async () => {
      mockAuthenticatedUser();
      vi.spyOn(IngredientScan, 'findOneAndDelete').mockResolvedValueOnce({ _id: SCAN_ID });

      const res = await request(app)
        .delete(`/api/v1/scans/${SCAN_ID}`)
        .set('Authorization', authHeader());

      expect(res.status).toBe(204);
    });
  });
});
