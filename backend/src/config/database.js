import mongoose from 'mongoose';
import { APP_INFO } from '../constants/errorCodes.js';

const READY_STATE_LABELS = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

let configuredUri = null;
let reconnectTimer = null;
let isConnecting = false;
let driverMonitoring = false;
let lastAttemptAt = 0;

const RECONNECT_INTERVAL_MS = 15000;
const ON_DEMAND_COOLDOWN_MS = 5000;

/**
 * Redacts embedded credentials from a MongoDB URI before logging.
 * @param {string} uri
 * @returns {string}
 */
export function redactMongoUri(uri) {
  if (!uri || typeof uri !== 'string') return '[unset]';
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)([^@/]+@)/i, '$1***:***@');
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function scheduleReconnect() {
  if (!configuredUri || reconnectTimer) return;

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (mongoose.connection.readyState === 0 && configuredUri) {
      await connectDatabase(configuredUri);
    }
  }, RECONNECT_INTERVAL_MS);

  reconnectTimer.unref();
}

/**
 * Connects to MongoDB using Mongoose with controlled retry scheduling.
 * @param {string} uri
 * @param {{ timeoutMs?: number }} [options]
 * @returns {Promise<boolean>} true if connected, false if connection failed
 */
export async function connectDatabase(uri, options = {}) {
  if (!uri) {
    throw new Error('MongoDB connection URI is required.');
  }

  configuredUri = uri;

  if (mongoose.connection.readyState === 1) {
    clearReconnectTimer();
    return true;
  }

  // After the first successful connection, the driver owns reconnection. Creating
  // another client during a transient outage leaves the original monitor running.
  if (isConnecting || driverMonitoring) {
    return false;
  }

  const { timeoutMs = 5000 } = options;
  isConnecting = true;
  lastAttemptAt = Date.now();
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, {
      dbName: APP_INFO.DATABASE_NAME,
      serverSelectionTimeoutMS: timeoutMs,
      connectTimeoutMS: timeoutMs,
    });
    driverMonitoring = true;
    clearReconnectTimer();
    console.info(`[DB] Connected to MongoDB (${redactMongoUri(uri)})`);
    return true;
  } catch (error) {
    console.error(`[DB] Connection failed (${redactMongoUri(uri)}): ${error.message}`);
    scheduleReconnect();
    return false;
  } finally {
    isConnecting = false;
  }
}

/**
 * Performs a cooldown-guarded on-demand reconnection attempt (e.g. from /ready).
 * @returns {Promise<boolean>}
 */
export async function attemptReconnectIfNeeded() {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (!configuredUri || isConnecting || driverMonitoring) {
    return false;
  }

  if (Date.now() - lastAttemptAt < ON_DEMAND_COOLDOWN_MS) {
    return false;
  }

  return connectDatabase(configuredUri, { timeoutMs: 1500 });
}

/**
 * Gracefully closes the Mongoose connection and cancels pending reconnect timers.
 */
export async function disconnectDatabase() {
  clearReconnectTimer();
  configuredUri = null;
  driverMonitoring = false;
  // A disconnected driver may still have an active server monitor after an outage.
  if (mongoose.connection.readyState !== 0 || mongoose.connection.getClient()) {
    await mongoose.connection.close();
    console.info('[DB] MongoDB connection closed.');
  }
}

// A configured connection can be down while the driver is still reconnecting.
export function databaseUnavailable() {
  return Boolean(configuredUri) && mongoose.connection.readyState !== 1;
}

/**
 * Returns actual live database readiness metadata.
 */
export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  const connected = readyState === 1;

  return {
    connected,
    readyState,
    state: READY_STATE_LABELS[readyState] ?? 'unknown',
    database: mongoose.connection.name || APP_INFO.DATABASE_NAME,
  };
}
