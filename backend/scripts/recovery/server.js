import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { once } from 'node:events';
import mongoose from 'mongoose';

if (!process.send || process.env.NODE_ENV !== 'test' ||
    !/^mongodb:\/\/127\.0\.0\.1:\d+\/recovery$/.test(process.env.MONGODB_URI)) {
  throw new Error('Start with npm run verify:recovery');
}

const app = createApp({ isTest: true });
if (!await connectDatabase(process.env.MONGODB_URI)) throw new Error('Cannot connect to recovery fixture');
// A fresh database builds indexes asynchronously. Finish before scheduling a clean outage.
await Promise.all(Object.values(mongoose.models).map(model => model.init()));
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
process.once('disconnect', async () => {
  const closed = once(server, 'close');
  server.close();
  server.closeAllConnections();
  await closed;
  await disconnectDatabase();
});
process.send(server.address().port);
