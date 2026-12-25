import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
  title: { type: String, required: true, maxlength: 80 },
  pinned: Boolean,
  turns: [new mongoose.Schema({ message: String, reply: String, feedback: String, recipe: mongoose.Schema.Types.Mixed }, { _id: false })],
}, { timestamps: true });
schema.index({ userId: 1, updatedAt: -1, _id: -1 });

export const ChefConversation = mongoose.model('ChefConversation', schema);

const savedSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  favorite: Boolean,
  chatId: { type: mongoose.Schema.Types.ObjectId, required: true },
  index: { type: Number, required: true },
  recipe: { type: mongoose.Schema.Types.Mixed, required: true },
});
savedSchema.index({ userId: 1, chatId: 1, index: 1 }, { unique: true });
savedSchema.index({ userId: 1, _id: -1 });
export const SavedChefRecipe = mongoose.model('SavedChefRecipe', savedSchema);
