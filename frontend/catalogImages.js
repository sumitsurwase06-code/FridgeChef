import { basename } from 'node:path';

// The production build emits fingerprinted images. Vite serves the source JPEG in development.
export function catalogImages() {
  return {
    name: 'catalog-images',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      if (!id.endsWith('.jpg?recipePhoto')) return null;
      const path = id.split('?')[0];
      const slug = basename(path, '.jpg');
      const { default: sharp } = await import('sharp');
      const photo = sharp(path);
      const emit = async (name, pipeline) => {
        const source = await pipeline.webp({ quality: 83 }).toBuffer();
        const ref = this.emitFile({ type: 'asset', name: name + '.webp', source });
        return 'import.meta.ROLLUP_FILE_URL_' + ref;
      };
      const small = await emit('thumb-' + slug, photo.clone().resize({ width: 144, withoutEnlargement: true }));
      const full = await emit(slug, photo);
      return 'export default { small: ' + small + ', full: ' + full + ' };';
    },
  };
}
