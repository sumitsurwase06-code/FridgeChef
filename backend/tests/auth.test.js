import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { getEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { UserPreference } from '../src/models/UserPreference.js';
import { RefreshSession } from '../src/models/RefreshSession.js';
import {
  hashPassword,
  verifyPassword,
} from '../src/services/auth/passwordService.js';
import {
  signAccessToken,
  verifyAccessToken,
  hashRefreshToken,
} from '../src/services/auth/tokenService.js';

const app = createApp({ corsOrigins: ['http://localhost:5173'], isTest: true });

describe('FridgeChef AI Auth & Onboarding API (Phase 3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Password & Token Security Services', () => {
    it('enforces 12-char minimum and 72-byte bcrypt limit without silent truncation', async () => {
      await expect(hashPassword('Short123!')).rejects.toThrow(/at least 12/);

      const over72Bytes = 'a'.repeat(73);
      await expect(hashPassword(over72Bytes)).rejects.toThrow(/72 bytes/);

      const validPassword = 'ChefPassword123!';
      const hashed = await hashPassword(validPassword);
      expect(hashed).not.toBe(validPassword);
      expect(await verifyPassword(validPassword, hashed)).toBe(true);
      expect(await verifyPassword('WrongPassword123!', hashed)).toBe(false);
    });

    it('signs and verifies JWT access tokens with issuer, audience, and HS256', () => {
      const { token } = signAccessToken({ id: 'user-123', role: 'user' });
      const payload = verifyAccessToken(token);

      expect(payload.sub).toBe('user-123');
      expect(payload.role).toBe('user');
      expect(payload.iss).toBe(getEnv().JWT_ISSUER);
      expect(payload.aud).toBe(getEnv().JWT_AUDIENCE);
    });
  });

  describe('POST /api/v1/auth/register', () => {
    it('creates user, sets HttpOnly refresh cookie, and returns 201', async () => {
      vi.spyOn(User, 'findOne').mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      });

      vi.spyOn(User, 'create').mockResolvedValue({
        _id: '65f1a2b3c4d5e6f7a8b9c0d1',
        fullName: 'Alex Morgan',
        email: 'alex@example.com',
        role: 'user',
        status: 'active',
        onboardingCompleted: false,
        lastLoginAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      vi.spyOn(RefreshSession, 'create').mockResolvedValue({
        _id: '65f1a2b3c4d5e6f7a8b9c0d2',
      });

      const res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Alex Morgan',
        email: 'Alex@Example.com',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('alex@example.com');
      expect(res.body.data.user.role).toBe('user');
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.headers['set-cookie']?.[0]).toContain('HttpOnly');
    });

    it('rejects role injection and weak passwords with 422', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Alex Morgan',
        email: 'alex@example.com',
        password: 'short',
        confirmPassword: 'short',
        role: 'admin',
      });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 409 when email already exists', async () => {
      vi.spyOn(User, 'findOne').mockReturnValue({
        lean: vi.fn().mockResolvedValue({ _id: 'existing-id' }),
      });

      const res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Alex Morgan',
        email: 'alex@example.com',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('logs in active user, updates lastLoginAt, and returns 200', async () => {
      const passwordHash = await hashPassword('StrongPassword123!');
      const saveMock = vi.fn().mockResolvedValue(true);

      vi.spyOn(User, 'findOne').mockReturnValue({
        select: vi.fn().mockResolvedValue({
          _id: '65f1a2b3c4d5e6f7a8b9c0d1',
          fullName: 'Alex Morgan',
          email: 'alex@example.com',
          passwordHash,
          role: 'user',
          status: 'active',
          onboardingCompleted: true,
          lastLoginAt: null,
          save: saveMock,
        }),
      });

      vi.spyOn(RefreshSession, 'create').mockResolvedValue({
        _id: '65f1a2b3c4d5e6f7a8b9c0d2',
      });

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'alex@example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(200);
      expect(saveMock).toHaveBeenCalledTimes(1);
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.headers['set-cookie']?.[0]).toContain('HttpOnly');
    });

    it('returns generic 401 on wrong password', async () => {
      const passwordHash = await hashPassword('StrongPassword123!');

      vi.spyOn(User, 'findOne').mockReturnValue({
        select: vi.fn().mockResolvedValue({
          _id: '65f1a2b3c4d5e6f7a8b9c0d1',
          email: 'alex@example.com',
          passwordHash,
          role: 'user',
          status: 'active',
        }),
      });

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'alex@example.com',
        password: 'WrongPassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(res.body.error.message).toBe('Invalid email or password.');
    });

    it('returns 403 when account is disabled', async () => {
      const passwordHash = await hashPassword('StrongPassword123!');

      vi.spyOn(User, 'findOne').mockReturnValue({
        select: vi.fn().mockResolvedValue({
          _id: '65f1a2b3c4d5e6f7a8b9c0d1',
          email: 'alex@example.com',
          passwordHash,
          role: 'user',
          status: 'disabled',
        }),
      });

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'alex@example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
    });
  });

  describe('Refresh Rotation, Reuse Detection & CSRF Protection', () => {
    it('rejects /auth/refresh without CSRF header', async () => {
      const res = await request(app).post('/api/v1/auth/refresh');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CSRF_VALIDATION_FAILED');
    });

    it('detects refresh token reuse and revokes entire session family', async () => {
      const rawToken = 'reused-raw-token-value';
      const tokenHash = hashRefreshToken(rawToken);

      vi.spyOn(RefreshSession, 'findOne').mockResolvedValue({
        _id: 'session-1',
        userId: 'user-1',
        tokenHash,
        sessionFamilyId: 'family-abc',
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 60000),
      });

      const updateManySpy = vi
        .spyOn(RefreshSession, 'updateMany')
        .mockResolvedValue({ modifiedCount: 2 });

      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('Cookie', [`fc_refresh_token=${rawToken}`]);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('REFRESH_REUSE_DETECTED');
      expect(updateManySpy).toHaveBeenCalledWith(
        { sessionFamilyId: 'family-abc', revokedAt: null },
        expect.any(Object)
      );
    });

    it('rotates valid refresh token atomically and issues new access token', async () => {
      const rawToken = 'valid-raw-token-value';

      vi.spyOn(RefreshSession, 'findOne').mockResolvedValue({
        _id: 'session-1',
        userId: '65f1a2b3c4d5e6f7a8b9c0d1',
        tokenHash: hashRefreshToken(rawToken),
        sessionFamilyId: 'family-xyz',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60000),
      });

      vi.spyOn(RefreshSession, 'findOneAndUpdate').mockResolvedValue({
        _id: 'session-1',
        revokedAt: new Date(),
      });

      vi.spyOn(RefreshSession, 'create').mockResolvedValue({
        _id: 'session-2',
      });

      vi.spyOn(RefreshSession, 'updateOne').mockResolvedValue({
        modifiedCount: 1,
      });

      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: '65f1a2b3c4d5e6f7a8b9c0d1',
        fullName: 'Alex Morgan',
        email: 'alex@example.com',
        role: 'user',
        status: 'active',
        onboardingCompleted: true,
      });

      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('Cookie', [`fc_refresh_token=${rawToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.headers['set-cookie']?.[0]).toContain('fc_refresh_token=');
    });
  });

  describe('Protected Endpoints, Onboarding & Logout', () => {
    it('rejects /api/v1/me without Bearer token', async () => {
      const res = await request(app).get('/api/v1/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('completes onboarding and persists preferences for authenticated user', async () => {
      const userId = '65f1a2b3c4d5e6f7a8b9c0d1';
      const { token } = signAccessToken({ id: userId, role: 'user' });

      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: userId,
        fullName: 'Alex Morgan',
        email: 'alex@example.com',
        role: 'user',
        status: 'active',
        onboardingCompleted: false,
      });

      vi.spyOn(UserPreference, 'findOneAndUpdate').mockResolvedValue({
        toJSON: () => ({
          id: 'pref-1',
          userId,
          dietaryPreference: 'vegetarian',
          preferredCuisines: ['Maharashtrian', 'Italian'],
          allergies: ['Peanuts'],
          excludedIngredients: ['Mushrooms'],
          defaultServings: 2,
          maximumCookingTime: 30,
          cookingExperience: 'intermediate',
          preferHighProtein: true,
        }),
      });

      vi.spyOn(User, 'findByIdAndUpdate').mockResolvedValue({
        _id: userId,
        fullName: 'Alex Morgan',
        email: 'alex@example.com',
        role: 'user',
        status: 'active',
        onboardingCompleted: true,
      });

      const res = await request(app)
        .post('/api/v1/onboarding/complete')
        .set('Authorization', `Bearer ${token}`)
        .send({
          dietaryPreference: 'vegetarian',
          preferredCuisines: ['Maharashtrian', 'Italian'],
          allergies: ['Peanuts'],
          excludedIngredients: ['Mushrooms'],
          defaultServings: 2,
          maximumCookingTime: 30,
          cookingExperience: 'intermediate',
          preferHighProtein: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.user.onboardingCompleted).toBe(true);
      expect(res.body.data.preferences.allergies).toEqual(['Peanuts']);
    });

    it('logs out and clears refresh cookie with 204', async () => {
      vi.spyOn(RefreshSession, 'updateOne').mockResolvedValue({ modifiedCount: 1 });

      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('Cookie', ['fc_refresh_token=some-token']);

      expect(res.status).toBe(204);
      expect(res.headers['set-cookie']?.[0]).toContain('fc_refresh_token=;');
    });
  });
});
