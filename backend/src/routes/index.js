import { Router } from 'express';
import authRoutes from './authRoutes.js';
import pantryRoutes from './pantryRoutes.js';
import preferenceRoutes from './preferenceRoutes.js';
import recipeRoutes from './recipeRoutes.js';
import nutritionRoutes from './nutritionRoutes.js';
import scanRoutes from './scanRoutes.js';
import systemRoutes from './systemRoutes.js';
import userRoutes from './userRoutes.js';

const router = Router();

router.use('/', systemRoutes);
router.use('/auth', authRoutes);
router.use('/me', userRoutes);
router.use('/', preferenceRoutes);
router.use('/scans', scanRoutes);

router.use('/pantry', pantryRoutes);
router.use('/recipes', recipeRoutes);
router.use('/nutrition', nutritionRoutes);

export default router;
