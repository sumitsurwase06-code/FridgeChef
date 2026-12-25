import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import mongoose from 'mongoose';

export async function freePort() {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  socket.close();
  await once(socket, 'close');
  assert.notEqual(port, 27017);
  return port;
}

// Never take a connection string or a database directory from the application environment.
export async function startDatabase(path, port) {
  const child = spawn('mongod', ['--dbpath', path, '--port', String(port), '--bind_ip', '127.0.0.1',
    '--wiredTigerCacheSizeGB', '0.25', '--logpath', path + '/recovery.log', '--logappend'],
  { windowsHide: true, stdio: 'ignore' });
  await once(child, 'spawn');
  const exited = once(child, 'exit');
  const uri = 'mongodb://127.0.0.1:' + port + '/?directConnection=true';
  let connection;
  try {
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && child.exitCode === null && !child.signalCode) {
      connection = new mongoose.mongo.MongoClient(uri, { serverSelectionTimeoutMS: 750, socketTimeoutMS: 5000 });
      try {
        await connection.connect();
        break;
      } catch {
        await connection.close();
        connection = null;
        await sleep(150);
      }
    }
    assert(connection, 'The isolated mongod process failed to start');
    const admin = connection.db('admin');
    async function checkOwner() {
      const status = await admin.command({ serverStatus: 1 });
      assert.equal(status.pid, child.pid, 'Unexpected MongoDB process');
    }
    await checkOwner();
    return async () => {
      try {
        // Only this exact child may be shut down. A clean exit is required before copying.
        await checkOwner();
        try {
          await admin.command({ shutdown: 1, timeoutSecs: 2 });
        } catch (error) {
          // An interrupted command is expected when the server closes its sockets.
          // Require a successful process exit below before using the snapshot.
          if (!(error instanceof mongoose.mongo.MongoNetworkError) &&
              ![91, 11600].includes(error.code)) throw error;
        }
        const timer = setTimeout(() => child.kill(), 30000);
        try {
          const [code] = await exited;
          assert.equal(code, 0, 'MongoDB did not shut down cleanly');
        } finally {
          clearTimeout(timer);
        }
      } finally {
        await connection.close();
        if (child.exitCode === null && !child.signalCode) {
          child.kill();
          await exited;
        }
      }
    };
  } catch (error) {
    await connection?.close();
    if (child.exitCode === null && !child.signalCode) child.kill();
    await exited;
    throw error;
  }
}
