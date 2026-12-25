import mongoose from 'mongoose';
import { runtime } from './runtimeMetrics.js';

let previous = { cpu: process.cpuUsage(), time: process.hrtime.bigint() };
let cpuPercent = null;
let sampleSeconds = null;

function resources() {
  const time = process.hrtime.bigint();
  const elapsed = Number(time - previous.time) / 1e9;
  if (elapsed >= 1) {
    const cpu = process.cpuUsage();
    const micros = cpu.user - previous.cpu.user + cpu.system - previous.cpu.system;
    cpuPercent = Number((micros / (elapsed * 10000)).toFixed(1));
    sampleSeconds = Math.round(elapsed);
    previous = { cpu, time };
  }
  const { rss, heapUsed, heapTotal } = process.memoryUsage();
  return { cpuPercent, sampleSeconds, rss, heapUsed, heapTotal };
}

export async function databaseProbe(connection) {
  if (connection.readyState !== 1) return { state: 'disconnected', latencyMs: null };
  const start = process.hrtime.bigint();
  try {
    const result = await connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
    if (result.ok === 1) return { state: 'connected', latencyMs: Number(process.hrtime.bigint() - start) / 1e6 };
  } catch {
    // Driver failures may contain hosts or credentials.
  }
  return { state: 'unresponsive', latencyMs: null };
}

export async function systemHealth() {
  const database = await databaseProbe(mongoose.connection);
  return {
    at: new Date(), uptimeSeconds: Math.floor(process.uptime()), database, resources: resources(),
    traffic: runtime.traffic(),
  };
}
