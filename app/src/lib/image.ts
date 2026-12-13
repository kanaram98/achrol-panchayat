// Photos are shrunk on the phone before upload: less data for villagers, and re-drawing through a
// canvas drops EXIF data such as GPS location.

async function load(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* fall back below */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), type, quality));
}

/** Fit inside max×max, re-encode as JPEG. */
export async function shrinkPhoto(file: Blob, max = 1600, quality = 0.8): Promise<Blob> {
  const img = await load(file);
  const w = img.width;
  const h = img.height;
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  let blob = await toBlob(canvas, 'image/jpeg', quality);
  // Big, detailed photos: one more, smaller pass to stay under the 1 MB limit.
  if (blob.size > 950_000) blob = await shrinkPhoto(blob, Math.round(max * 0.75), 0.7);
  return blob;
}

/** Centre square crop, size×size WebP (≈ 50 KB): profile photos. */
export async function squarePhoto(file: Blob, size = 512): Promise<Blob> {
  const img = await load(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  const webp = await toBlob(canvas, 'image/webp', 0.82);
  return webp.type === 'image/webp' ? webp : toBlob(canvas, 'image/jpeg', 0.85);
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
