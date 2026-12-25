import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { RefreshSession } from '../src/models/RefreshSession.js';

const api = request(createApp({ isTest: true }));
const password = 'Example-only-874!';
const auth = '/api/v1/auth/';
const me = '/api/v1/me';
const register = email => api.post(auth + 'register').send({
  fullName: 'Kitchen Tester', email, password, confirmPassword: password,
});
const bearer = res => 'Bearer ' + res.body.data.accessToken;
const refresh = res => api.post(auth + 'refresh').set('X-FridgeChef-CSRF', '1')
  .set('Cookie', res.headers['set-cookie'][0].split(';')[0]);
const account = () => register(new mongoose.Types.ObjectId() + '@example.com').expect(201);

describe.runIf(process.env.ACCOUNT_MONGO_TEST === '1')('MongoDB account lifecycle', () => {
  const db = 'fridgechef_test_accounts_' + new mongoose.Types.ObjectId();
  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 3000 });
    await Promise.all([User.init(), RefreshSession.init()]);
  }, 15000);

  afterAll(async () => {
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === db) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  });

  it('commits one normalized account and one session for concurrent registrations', async () => {
    const email = 'unique@example.com';
    const responses = await Promise.all([register(email), register(email.toUpperCase())]);
    expect(responses.map(r => r.status).sort()).toEqual([201, 409]);
    expect(responses.find(r => r.status === 409).body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    const users = await User.find({ email }).select('+passwordHash');
    expect(users).toHaveLength(1);
    expect(users[0].passwordHash).not.toBe(password);
    expect(await RefreshSession.countDocuments({ userId: users[0]._id })).toBe(1);
  });

  it('persists a trimmed profile change only for the requesting account', async () => {
    const [owner, other] = await Promise.all([account(), account()]);
    await api.patch(me).set('Authorization', bearer(owner)).send({ fullName: '  New Name  ' }).expect(200);
    for (const [session, fullName] of [[owner, 'New Name'], [other, 'Kitchen Tester']]) {
      const { body } = await api.get(me).set('Authorization', bearer(session)).expect(200);
      expect(body.data.user).toMatchObject({ id: session.body.data.user.id, fullName });
      expect(body.data.user).not.toHaveProperty('passwordHash');
      expect(body.data.user).not.toHaveProperty('sessionVersion');
    }
  });

  it.each([{ fullName: ' ' }, { fullName: 'x'.repeat(101) }, { fullName: 'Changed', role: 'admin' }])(
    'rejects invalid profile changes without writing %o', async fields => {
      const member = await account();
      const user = await User.findById(member.body.data.user.id).lean();
      const { body } = await api.patch(me).set('Authorization', bearer(member)).send(fields).expect(422);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(await User.findById(user._id).lean()).toEqual(user);
    });

  it('preserves the session after a rejected password change', async () => {
    const member = await account();
    const next = 'New-example-593!';
    await api.post(auth + 'change-password').set('Authorization', bearer(member))
      .send({ currentPassword: 'incorrect', newPassword: next, confirmNewPassword: next }).expect(401);
    await refresh(member).expect(200);
  });

  it('rotates credentials and revokes previous sessions on password change', async () => {
    const member = await account();
    const email = member.body.data.user.email;
    const second = await api.post(auth + 'login').send({ email, password }).expect(200);
    const next = 'New-example-593!';
    const changed = await api.post(auth + 'change-password').set('Authorization', bearer(member))
      .send({ currentPassword: password, newPassword: next, confirmNewPassword: next }).expect(200);
    for (const old of [member, second]) {
      await refresh(old).expect(401);
      await api.get(me).set('Authorization', bearer(old)).expect(401);
    }
    await api.get(me).set('Authorization', bearer(changed)).expect(200);
    await refresh(changed).expect(200);
    await api.post(auth + 'login').send({ email, password }).expect(401);
    await api.post(auth + 'login').send({ email, password: next }).expect(200);
  }, 15000);

  it('logs out all sessions for one account without affecting another', async () => {
    const member = await account();
    const second = await api.post(auth + 'login').send({ email: member.body.data.user.email, password }).expect(200);
    const other = await account();
    await api.post(auth + 'logout-all').set('X-FridgeChef-CSRF', '1')
      .set('Authorization', bearer(member)).expect(204);
    await refresh(member).expect(401);
    await refresh(second).expect(401);
    await api.get(me).set('Authorization', bearer(member)).expect(401);
    await api.get(me).set('Authorization', bearer(second)).expect(401);
    await api.get(me).set('Authorization', bearer(other)).expect(200);
    await refresh(other).expect(200);
  });
});
