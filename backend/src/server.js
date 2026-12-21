import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { getEnv } from './config/env.js';

async function startServer() {
  const env = getEnv();
  const app = createApp({
    corsOrigins: env.corsOrigins,
    isTest: env.isTest,
  });

  await connectDatabase(env.MONGODB_URI);

  const server = app.listen(env.PORT, () => {
    console.info(`[SERVER] FridgeChef AI API running on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
  });

  let isShuttingDown = false;

  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.info(`[SERVER] Received ${signal}. Shutting down gracefully...`);

    server.close(async () => {
      try {
        await disconnectDatabase();
        console.info('[SERVER] HTTP server and database connections closed.');
        process.exit(0);
      } catch (error) {
        console.error(`[SERVER] Error during shutdown: ${error.message}`);
        process.exit(1);
      }
    });

    setTimeout(() => {
      console.error('[SERVER] Forced shutdown after timeout.');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error(`[SERVER] Startup failed: ${error.message}`);
  process.exit(1);
});
