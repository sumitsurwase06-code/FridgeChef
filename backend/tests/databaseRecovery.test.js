import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import {
  attemptReconnectIfNeeded, connectDatabase, databaseUnavailable, disconnectDatabase,
} from '../src/config/database.js';

vi.mock('mongoose', () => ({
  default: {
    set: vi.fn(), connect: vi.fn(),
    connection: { readyState: 0, getClient: () => ({}), close: vi.fn() },
  },
}));

const uri = 'mongodb://127.0.0.1:27017/recovery-fixture';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
  await disconnectDatabase();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('retries initial failure once after the cooldown, even with concurrent readiness checks', async () => {
  mongoose.connect.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(mongoose);
  expect(await connectDatabase(uri)).toBe(false);
  expect(databaseUnavailable()).toBe(true);
  expect(await attemptReconnectIfNeeded()).toBe(false);
  await vi.advanceTimersByTimeAsync(5000);
  await Promise.all([attemptReconnectIfNeeded(), attemptReconnectIfNeeded()]);
  await vi.advanceTimersByTimeAsync(20000);
  expect(mongoose.connect).toHaveBeenCalledTimes(2);
});

it('retries an initial outage in the background and cancels subsequent timers on shutdown', async () => {
  mongoose.connect.mockRejectedValueOnce(new Error('Offline')).mockRejectedValueOnce(new Error('Offline'));
  await connectDatabase(uri);
  await vi.advanceTimersByTimeAsync(15000);
  expect(mongoose.connect).toHaveBeenCalledTimes(2);
  await disconnectDatabase();
  await vi.advanceTimersByTimeAsync(30000);
  expect(mongoose.connect).toHaveBeenCalledTimes(2);
});

it('retains a single driver during an outage and closes its monitor while disconnected', async () => {
  mongoose.connect.mockResolvedValueOnce(mongoose);
  await connectDatabase(uri);
  mongoose.connection.readyState = 1;
  expect(databaseUnavailable()).toBe(false);
  mongoose.connection.readyState = 0;
  await vi.advanceTimersByTimeAsync(15000);
  expect(await attemptReconnectIfNeeded()).toBe(false);
  expect(mongoose.connect).toHaveBeenCalledOnce();
  await disconnectDatabase();
  expect(mongoose.connection.close).toHaveBeenCalledOnce();
});
