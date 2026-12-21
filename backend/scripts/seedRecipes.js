import mongoose from 'mongoose';
import { getEnv } from '../src/config/env.js';
import { APP_INFO } from '../src/constants/errorCodes.js';
import { seedCatalog, validateCatalog } from '../src/services/recipe/seedCatalog.js';

async function run() {
  if (process.argv.includes('--check')) {
    const docs = await validateCatalog();
    console.info('Validated recipes:', docs.length);
    return;
  }
  const { MONGODB_URI } = getEnv();
  await mongoose.connect(MONGODB_URI, {
    dbName: APP_INFO.DATABASE_NAME, serverSelectionTimeoutMS: 5000,
  });
  try {
    console.info('Recipe catalog:', await seedCatalog());
  } finally {
    await mongoose.disconnect();
  }
}

run().catch(error => {
  console.error('Recipe seed failed:', error.name, error.code ?? '', 'Check catalog validation and database connectivity.');
  process.exitCode = 1;
});
