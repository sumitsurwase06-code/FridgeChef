import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { validateEnv } from '../src/config/env.js';
import * as databaseConfig from '../src/config/database.js';

const { mockDbState, mockReconnectFn } = vi.hoisted(() => ({
  mockDbState: {
    connected: false,
    readyState: 0,
    state: 'disconnected',
    database: 'fridgechef_db',
  },
  mockReconnectFn: vi.fn(async () => false),
}));

vi.mock('../src/config/database.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getDatabaseStatus: () => ({ ...mockDbState }),
    attemptReconnectIfNeeded: (...args) => mockReconnectFn(...args),
  };
});

const app = createApp({ corsOrigins: ['http://localhost:5173'], isTest: true });

describe('FridgeChef AI Backend API (Phase 1)', () => {
  afterEach(() => {
    mockDbState.connected = false;
    mockDbState.readyState = 0;
    mockDbState.state = 'disconnected';
    mockReconnectFn.mockReset();
    mockReconnectFn.mockResolvedValue(false);
    vi.restoreAllMocks();
  });

  it('keeps liveness available and rejects writes before buffering during downtime', async () => {
    vi.spyOn(databaseConfig, 'databaseUnavailable').mockReturnValue(true);
    await request(app).get('/api/v1/health').expect(200);
    const res = await request(app).post('/api/v1/pantry').send({}).expect(503);
    expect(res.headers['retry-after']).toBe('5');
    expect(res.body.error).toMatchObject({ code: 'DATABASE_UNAVAILABLE', requestId: res.headers['x-request-id'] });
  });

  it.each(['logout', 'logout-all'])('clears the cookie for %s during downtime only after CSRF validation', async path => {
    vi.spyOn(databaseConfig, 'databaseUnavailable').mockReturnValue(true);
    const post = () => request(app).post('/api/v1/auth/' + path);
    const denied = await post().expect(403);
    expect(denied.headers['set-cookie']).toBeUndefined();
    const response = await post().set('X-FridgeChef-CSRF', '1').expect(503);
    expect(response.headers['set-cookie'][0]).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });

  describe('GET /api/v1', () => {
    it('returns application metadata in standardized success format', async () => {
      const res = await request(app).get('/api/v1');

      expect(res.status).toBe(200);
      expect(res.headers['x-request-id']).toBeTruthy();
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({
        application: 'FridgeChef AI',
        version: '1.0.0',
        status: 'running',
      });
      expect(res.body.meta.requestId).toBe(res.headers['x-request-id']);
    });
  });

  describe('GET /api/v1/health', () => {
    it('returns server health status, uptime, and timestamp', async () => {
      const res = await request(app).get('/api/v1/health');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.application).toBe('FridgeChef AI');
      expect(res.body.data.status).toBe('healthy');
      expect(typeof res.body.data.uptime).toBe('number');
      expect(Number.isNaN(Date.parse(res.body.data.timestamp))).toBe(false);
    });
  });

  describe('GET /api/v1/ready', () => {
    it('returns HTTP 503 when MongoDB is disconnected', async () => {
      mockDbState.connected = false;
      mockDbState.readyState = 0;
      mockDbState.state = 'disconnected';

      const res = await request(app).get('/api/v1/ready');

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
      expect(res.body.error.requestId).toBeTruthy();
    });

    it('returns HTTP 200 when MongoDB is connected', async () => {
      mockDbState.connected = true;
      mockDbState.readyState = 1;
      mockDbState.state = 'connected';
      mockDbState.database = 'fridgechef_db';

      const res = await request(app).get('/api/v1/ready');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ready');
      expect(res.body.data.database.connected).toBe(true);
      expect(res.body.data.database.database).toBe('fridgechef_db');
    });

    it('attempts reconnection and returns HTTP 200 when DB recovers on retry', async () => {
      mockDbState.connected = false;
      mockDbState.readyState = 0;
      mockDbState.state = 'disconnected';

      mockReconnectFn.mockImplementationOnce(async () => {
        mockDbState.connected = true;
        mockDbState.readyState = 1;
        mockDbState.state = 'connected';
        return true;
      });

      const res = await request(app).get('/api/v1/ready');

      expect(mockReconnectFn).toHaveBeenCalledTimes(1);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.database.connected).toBe(true);
    });
  });

  describe('Error Handling & 404', () => {
    it('returns standardized 404 error for unknown API routes', async () => {
      const res = await request(app).get('/api/v1/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('Route not found');
      expect(res.body.error.requestId).toBeTruthy();
      expect(res.body.error.stack).toBeUndefined();
    });

    it('returns standardized 400 error for malformed JSON', async () => {
      const res = await request(app)
        .post('/api/v1')
        .set('Content-Type', 'application/json')
        .send('{"invalidJson": ');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_JSON');
      expect(res.body.error.requestId).toBeTruthy();
    });
  });

  describe('Environment & Security Utilities', () => {
    it('validates valid environment configuration', () => {
      const config = validateEnv({
        NODE_ENV: 'development',
        PORT: '5000',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/fridgechef_db',
        CORS_ORIGINS: 'http://localhost:5173, http://localhost:4173',
      });

      expect(config.PORT).toBe(5000);
      expect(config.corsOrigins).toEqual(['http://localhost:5173', 'http://localhost:4173']);
    });

    it('requires secure cookies, a signing secret and adequate password hashing in production', () => {
      const env = { NODE_ENV: 'production', MONGODB_URI: 'mongodb://localhost/test', JWT_ACCESS_SECRET: 'x'.repeat(48) };
      expect(validateEnv(env).cookieSecure).toBe(true);
      expect(() => validateEnv({ ...env, COOKIE_SECURE: 'false' })).toThrow(/COOKIE_SECURE/);
      expect(() => validateEnv({ ...env, BCRYPT_WORK_FACTOR: '4' })).toThrow(/BCRYPT_WORK_FACTOR/);
      expect(() => validateEnv({ ...env, JWT_ACCESS_SECRET: '' })).toThrow(/JWT_ACCESS_SECRET/);
    });

    it('throws descriptive error when MONGODB_URI is invalid', () => {
      expect(() =>
        validateEnv({
          NODE_ENV: 'development',
          PORT: '5000',
          MONGODB_URI: 'http://not-a-mongo-uri',
          CORS_ORIGINS: 'http://localhost:5173',
        })
      ).toThrow(/Invalid environment configuration/);
    });

    it('redacts embedded credentials from MongoDB URIs', () => {
      const credentials = ['test-user', 'supersecret'].join(':');
      const redacted = databaseConfig.redactMongoUri('mongodb+srv://' + credentials + '@cluster0.mongodb.net/fridgechef_db');
      expect(redacted).toBe('mongodb+srv://' + '***:***@cluster0.mongodb.net/fridgechef_db');
      expect(redacted).not.toContain('supersecret');
    });
  });
});
