import { PORTRAIT_QUALITY, PORTRAIT_SIZE, portraitCrop } from '../rules';

/**
 * Read a picture file, crop it to the portrait shape (the character 3:4, companions square) and return
 * it as a JPEG data URL. Kept on this device with the character; Phase 5 moves pictures to cloud storage.
 */
export function readPortrait(file: File, kind: keyof typeof PORTRAIT_SIZE): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const { w, h } = PORTRAIT_SIZE[kind];
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx || !img.naturalWidth || !img.naturalHeight) {
        reject(new Error('Unreadable image'));
        return;
      }
      const r = portraitCrop(img.naturalWidth, img.naturalHeight, w, h);
      ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', PORTRAIT_QUALITY));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unreadable image'));
    };
    img.src = url;
  });
}
