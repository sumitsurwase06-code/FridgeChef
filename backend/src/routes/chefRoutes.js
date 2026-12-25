import { recipeText } from '../services/ai/chefRecipe.js';
import { chefPreferences } from '../services/ai/chefPreferences.js';
import { chefPantry } from '../services/ai/chefPantry.js';
import { ChefConversation, SavedChefRecipe } from '../models/ChefConversation.js';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { askChef, MAX_REPLY_LENGTH } from '../services/ai/chefChat.js';

const router = Router();
const message = z.string().trim().min(1).max(2000);
const exchange = z.strictObject({ message, reply: z.string().trim().min(1).max(MAX_REPLY_LENGTH) });
const body = z.strictObject({ message, history: z.array(exchange).max(4).default([]) });
const limit = rateLimit({
  windowMs: 3600000, limit: 30, keyGenerator: req => req.user.id,
  standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => sendError(res, {
    statusCode: 429, code: ERROR_CODES.RATE_LIMIT_EXCEEDED, message: 'Chef chat limit reached. Try again later.',
  }),
});

router.post('/chat', authenticate, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
}, validateRequest({ body }), limit, async (req, res, next) => {
  try {
    const reply = await askChef(req.body);
    sendSuccess(res, { reply });
  } catch (error) {
    next(error);
  }
});

const saved = Router();
router.use('/conversations', authenticate, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
}, saved);

const id = z.string().regex(/^[a-f0-9]{24}$/);
const params = z.object({ id });
const usePantry = z.boolean().optional();
const usePreferences = z.boolean().optional();
const generateRecipe = z.boolean().optional();
const language = z.enum(['English', 'Hindi', 'Marathi', 'Gujarati', 'Tamil', 'Telugu', 'Bengali']).optional();
const turnIndex = z.number().int().min(0).max(99);
const prompt = z.union([z.strictObject({ message, language, generateRecipe, usePreferences, usePantry }), z.strictObject({
  message, language, generateRecipe, usePreferences, usePantry, replyTo: turnIndex.optional(), regenerate: z.boolean().optional(), id, version: z.number().int().min(0),
})]);
const owned = req => ({ userId: req.user.id, _id: req.params.id });
const present = ({ _id, title, pinned, updatedAt, __v, turns }) =>
  ({ id: String(_id), title, pinned: !!pinned, updatedAt, version: __v, turns });
const handle = action => (req, res, next) => action(req, res).catch(next);
const missing = res => sendError(res, { statusCode: 404, code: 'NOT_FOUND', message: 'Chat unavailable.' });
const conflict = res => sendError(res, { statusCode: 409, code: 'CHAT_CHANGED', message: 'Reopen this chat.' });

saved.get('/', validateRequest({ query: z.object({ search: z.string().trim().max(80).optional(), page: z.coerce.number().int().min(1).max(100000).default(1) }) }),
  handle(async (req, res) => {
    const filter = { userId: req.user.id };
    if (req.query.search) {
      const literal = Array.from(req.query.search, char => '^$.*+?()[]{}|\\'.includes(char) ? '\\' + char : char).join('');
      const match = new RegExp(literal, 'i');
      filter.$or = [{ title: match }, { 'turns.message': match }, { 'turns.reply': match }];
    }
    const rows = await ChefConversation.find(filter).select('-turns')
      .sort({ pinned: -1, updatedAt: -1, _id: -1 }).skip((req.query.page - 1) * 20).limit(21).lean();
    sendSuccess(res, { conversations: rows.slice(0, 20).map(present), more: rows.length > 20 });
  }));

saved.get('/:id', validateRequest({ params }), handle(async (req, res) => {
  const chat = await ChefConversation.findOne(owned(req));
  if (!chat) return missing(res);
  sendSuccess(res, { conversation: present(chat) });
}));

saved.patch('/:id', validateRequest({ params, body: z.union([z.strictObject({ title: z.string().trim().min(1).max(80) }), z.strictObject({ pinned: z.boolean() })]) }),
  handle(async (req, res) => {
    const chat = await ChefConversation.findOneAndUpdate(owned(req), req.body.pinned === false ? { $unset: { pinned: 1 } } : { $set: req.body }, { returnDocument: 'after' });
    if (!chat) return missing(res);
    sendSuccess(res, { conversation: present(chat) });
  }));

saved.patch('/:id/feedback', validateRequest({ params, body: z.strictObject({
  index: turnIndex, feedback: z.enum(['up', 'down']).nullable(),
}) }), handle(async (req, res) => {
  const { index, feedback } = req.body;
  const key = 'turns.' + index;
  const result = await ChefConversation.updateOne({ ...owned(req), [key]: { $exists: true } },
    { $set: { [key + '.feedback']: feedback } }, { timestamps: false });
  if (!result.matchedCount) return missing(res);
  sendSuccess(res, { feedback });
}));

saved.delete('/:id', validateRequest({ params }), handle(async (req, res) => {
  if (!(await ChefConversation.deleteOne(owned(req))).deletedCount) return missing(res);
  sendSuccess(res);
}));

saved.post('/', validateRequest({ body: prompt }), limit, handle(async (req, res) => {
  const { message, id, version } = req.body;
  const userId = req.user.id;
  const previous = id && await ChefConversation.findOne({ userId, _id: id }).lean();
  if (id && !previous) return missing(res);
  if (previous && previous.__v !== version) return conflict(res);
  if (previous && previous.turns.length >= 100) {
    return sendError(res, { statusCode: 409, code: 'CHAT_FULL', message: 'Start a new chat.' });
  }
  const preferences = req.body.usePreferences ? await chefPreferences(userId) : undefined;
  if (preferences === null) {
    return sendError(res, { statusCode: 400, code: 'PREFERENCES_EMPTY', message: 'No preferences or targets saved.' });
  }
  const pantry = req.body.usePantry ? await chefPantry(userId, preferences?.profile) : undefined;
  if (pantry && !pantry.items.length) {
    return sendError(res, { statusCode: 400, code: 'PANTRY_EMPTY', message: 'No available pantry items.' });
  }
  const { replyTo, regenerate, language } = req.body;
  const turns = previous?.turns ?? [];
  if (replyTo !== undefined && !turns[replyTo]) return missing(res);
  const end = replyTo === undefined ? turns.length : replyTo + 1;
  const result = await askChef({ message, generateRecipe: req.body.generateRecipe, pantry, preferences,
    language, regenerate, history: turns.slice(Math.max(0, end - 4), end) });
  const turn = req.body.generateRecipe ? { message, recipe: result, reply: recipeText(result) } : { message, reply: result };
  const chat = previous
    ? await ChefConversation.findOneAndUpdate({ userId, _id: id, __v: version },
      { $push: { turns: turn }, $inc: { __v: 1 } }, { returnDocument: 'after' })
    : await ChefConversation.create({ userId, title: message.replace(/\s+/g, ' ').slice(0, 80), turns: [turn] });
  if (!chat) return conflict(res);
  sendSuccess(res, { conversation: present(chat) });
}));

const recipes = Router();
router.use('/recipes', authenticate, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
}, recipes);

recipes.post('/', validateRequest({ body: z.strictObject({ chatId: id, index: z.number().int().min(0).max(99) }) }),
  handle(async (req, res) => {
    const { chatId, index } = req.body;
    const userId = req.user.id;
    const chat = await ChefConversation.findOne({ userId, _id: chatId }).select({ turns: { $slice: [index, 1] } }).lean();
    const recipe = chat?.turns[0]?.recipe;
    if (!recipe) return missing(res);
    const copy = await SavedChefRecipe.findOneAndUpdate({ userId, chatId, index }, { $setOnInsert: { recipe } },
      { upsert: true, returnDocument: 'after' });
    sendSuccess(res, { id: copy.id });
  }));

recipes.get('/', validateRequest({ query: z.object({ page: z.coerce.number().int().min(1).max(100000).default(1) }) }),
  handle(async (req, res) => {
    const rows = await SavedChefRecipe.find({ userId: req.user.id }).sort({ favorite: -1, _id: -1 })
      .skip((req.query.page - 1) * 10).limit(11).lean();
    sendSuccess(res, { items: rows.slice(0, 10).map(row => ({ id: String(row._id), recipe: row.recipe, ...(row.favorite && { favorite: true }) })), more: rows.length > 10 });
  }));

recipes.patch('/:id', validateRequest({ params, body: z.strictObject({ favorite: z.boolean() }) }),
  handle(async (req, res) => {
    const result = await SavedChefRecipe.updateOne(owned(req), req.body.favorite ? { $set: req.body } : { $unset: { favorite: 1 } });
    if (!result.matchedCount) return missing(res);
    sendSuccess(res, req.body);
  }));

recipes.delete('/:id', validateRequest({ params }), handle(async (req, res) => {
  if (!(await SavedChefRecipe.deleteOne(owned(req))).deletedCount) return missing(res);
  sendSuccess(res);
}));

export default router;
