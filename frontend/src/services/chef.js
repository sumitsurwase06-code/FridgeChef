import { apiClient } from './apiClient';

export async function askChef(message, exchanges, signal) {
  const history = exchanges.slice(-4).map(({ message, reply }) => ({ message, reply }));
  const { data } = await apiClient.post('/chef/chat', { message, history }, { signal, timeout: 125000 });
  const reply = data?.data?.reply;
  if (typeof reply !== 'string' || !reply.trim() || reply.length > 6000) {
    throw new Error('Invalid chef response');
  }
  return reply.trim();
}

const path = '/chef/conversations';

export async function sendQuestion(message, chat, signal, usePantry, usePreferences, generateRecipe, options = {}) {
  const body = chat ? { message, id: chat.id, version: chat.version } : { message };
  if (options.language) body.language = options.language;
  if (chat && options.replyTo != null) body.replyTo = options.replyTo;
  if (chat && options.regenerate) body.regenerate = true;
  if (generateRecipe) body.generateRecipe = true;
  if (usePreferences) body.usePreferences = true;
  if (usePantry) body.usePantry = true;
  const { data } = await apiClient.post(path, body, { signal, timeout: 125000 });
  const saved = data?.data?.conversation;
  if (!saved?.id || !saved.turns?.length) throw new Error('Invalid conversation');
  return saved;
}

export async function listChats(page, signal, search) {
  return (await apiClient.get(path, { params: { page, search: search || undefined }, signal })).data.data;
}

export async function openChat(id) {
  return (await apiClient.get(path + '/' + id)).data.data.conversation;
}

export async function renameChat(id, title) {
  return (await apiClient.patch(path + '/' + id, { title })).data.data.conversation;
}

export const deleteChat = id => apiClient.delete(path + '/' + id);

export const saveRecipe = (chatId, index) => apiClient.post('/chef/recipes', { chatId, index });
export const removeRecipe = id => apiClient.delete('/chef/recipes/' + id);
export async function savedRecipes(page, signal) {
  return (await apiClient.get('/chef/recipes', { params: { page }, signal })).data.data;
}

export const pinChat = (id, pinned) => apiClient.patch(path + '/' + id, { pinned });
export const rateReply = (id, index, feedback) => apiClient.patch(path + '/' + id + '/feedback', { index, feedback });
export const favoriteRecipe = (id, favorite) => apiClient.patch('/chef/recipes/' + id, { favorite });
