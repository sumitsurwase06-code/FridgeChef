import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { AppError } from '../../utils/AppError.js';

export async function setRecipePhoto(recipe, file) {
  if (!file) return;
  try {
    const image = sharp(file.buffer, { limitInputPixels: 24000000, failOn: 'warning' });
    const info = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(info.format) || file.mimetype !== 'image/' + info.format || info.pages > 1) {
      throw new Error('Invalid format');
    }
    recipe.customPhoto = await image.rotate().resize(1200, 900, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer();
    recipe.photoKey = 'upload:' + recipe.id + ':' + randomUUID();
  } catch {
    throw new AppError('Choose a valid single JPEG, PNG or WebP image up to 24 megapixels.', 422, 'INVALID_IMAGE');
  }
}
