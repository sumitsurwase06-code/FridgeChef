import { afterEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';

const origin = 'http://localhost:5173';
const api = request(createApp({ isTest: true, corsOrigins: [origin] }));
const id = 'contract-test-17';
afterEach(() => vi.restoreAllMocks());

function expectError(response, code) {
  expect(response.headers['x-request-id']).toBe(id);
  expect(response.body).toEqual({
    success: false,
    error: { code, message: expect.any(String), requestId: id },
  });
}

it.each([
  'me', 'scans', 'pantry', 'recipes/saved', 'nutrition/goals', 'meal-plans',
  'chef/conversations', 'cooking-sessions/current', 'shopping-lists', 'admin/overview',
])('GET /%s requires authentication before reading data', async path => {
  const response = await api.get('/api/v1/' + path).set('X-Request-Id', id).expect(401);
  expectError(response, 'UNAUTHORIZED');
});

it.each(['short', 'has spaces', 'x'.repeat(65)])('replaces invalid request ID %s', async input => {
  const response = await api.get('/api/v1/health').set('X-Request-Id', input).expect(200);
  const generated = response.headers['x-request-id'];
  expect(generated).toMatch(/^[a-f0-9-]{36}$/);
  expect(response.body.meta.requestId).toBe(generated);
});

it('permits credentialed preflight for the configured frontend', async () => {
  const { headers } = await api.options('/api/v1/me').set('Origin', origin)
    .set('Access-Control-Request-Method', 'PATCH').expect(204);
  expect(headers['access-control-allow-origin']).toBe(origin);
  expect(headers['access-control-allow-credentials']).toBe('true');
  expect(headers['access-control-allow-methods']).toContain('PATCH');
  expect(headers['access-control-allow-headers']).toContain('Authorization');
});

it('returns a traceable error for an unlisted origin', async () => {
  const response = await api.get('/api/v1/health').set('Origin', 'https://other.example')
    .set('X-Request-Id', id).expect(403);
  expect(response.headers['access-control-allow-origin']).toBeUndefined();
  expectError(response, 'CORS_FORBIDDEN');
});

it.each(['json', 'form'])('rejects oversized %s bodies before validation', async type => {
  const response = await api.post('/api/v1/auth/login').type(type).set('X-Request-Id', id)
    .send({ email: 'x'.repeat(102401) }).expect(413);
  expectError(response, 'PAYLOAD_TOO_LARGE');
});

it.each(['MongoServerSelectionError', 'MongoNetworkError', 'MongoNetworkTimeoutError'])(
  'returns a safe 503 for an interrupted database request (%s)', async name => {
    const failure = Object.assign(new Error('private driver message'), { name });
    vi.spyOn(User, 'findOne').mockReturnValueOnce({ select: () => Promise.reject(failure) });
    const response = await api.post('/api/v1/auth/login').set('X-Request-Id', id)
      .send({ email: 'member@example.com', password: 'Example-only-874!' }).expect(503);
    expectError(response, 'DATABASE_UNAVAILABLE');
    expect(response.text).not.toContain(failure.message);
  });

it('keeps unexpected database error codes, messages and details out of responses', async () => {
  const failure = Object.assign(new Error('private driver message'), {
    code: 91, details: { collection: 'internal' },
  });
  vi.spyOn(User, 'findOne').mockReturnValueOnce({ select: () => Promise.reject(failure) });
  const response = await api.post('/api/v1/auth/login').set('X-Request-Id', id)
    .send({ email: 'member@example.com', password: 'Example-only-874!' }).expect(500);
  expectError(response, 'INTERNAL_ERROR');
  expect(response.text).not.toContain(failure.message);
});
