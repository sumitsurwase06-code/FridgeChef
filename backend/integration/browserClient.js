// Bundle only for this test server. Use the actual frontend store and HTTP services.
import { useAuthStore } from '../../frontend/src/store/useAuthStore.js';
import * as scans from '../../frontend/src/services/scanService.js';
import * as pantry from '../../frontend/src/services/pantryService.js';
import * as chef from '../../frontend/src/services/chef.js';

async function upload() {
  const canvas = globalThis.document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  return scans.uploadIngredientScan({ file: new globalThis.File([blob], 'sample.png', { type: blob.type }) });
}

async function failure(operation) {
  try {
    await operation();
  } catch (error) {
    const { status, code, message, requestId, isNetworkError } = error;
    return { status, code, message, requestId, isNetworkError };
  }
  throw new Error('Expected a failed request');
}

globalThis.fc = { auth: useAuthStore.getState, scans, pantry, chef, upload, failure };
