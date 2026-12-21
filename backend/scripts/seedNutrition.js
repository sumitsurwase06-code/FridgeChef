import mongoose from 'mongoose';
import { getEnv } from '../src/config/env.js';
import { APP_INFO } from '../src/constants/errorCodes.js';
import { nutritionDocuments, seedNutrition } from '../src/services/nutrition/seedNutrition.js';

try {
  if (process.argv.includes('--check')) {
    console.info('Validated nutrition records:', (await nutritionDocuments()).length);
  } else {
    await mongoose.connect(getEnv().MONGODB_URI, { dbName: APP_INFO.DATABASE_NAME, serverSelectionTimeoutMS: 5000 });
    console.info('Nutrition references:', await seedNutrition());
  }
} catch (error) {
  console.error('Nutrition seed failed:', error.name, error.code ?? '');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
