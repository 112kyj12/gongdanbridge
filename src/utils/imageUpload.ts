/**
 * Compresses an uploaded image file (photo or machining blueprint preview)
 * into a safe JPEG Data URL under the Firestore rule limit (~330KB).
 */
export async function compressImageFileToDataUrl(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; maxChars?: number }
): Promise<string> {
  const maxWidth = options?.maxWidth ?? 1200;
  const maxHeight = options?.maxHeight ?? 900;
  const maxChars = options?.maxChars ?? 320000;

  if (!file.type.startsWith('image/')) {
    throw new Error('이미지 파일(JPG, PNG, WEBP)만 업로드할 수 있습니다.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
    el.src = rawDataUrl;
  });

  const ratio = Math.min(1, maxWidth / Math.max(1, img.width), maxHeight / Math.max(1, img.height));
  const width = Math.max(1, Math.round(img.width * ratio));
  const height = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('이미지 변환에 실패했습니다.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.84;
  let output = canvas.toDataURL('image/jpeg', quality);
  while (output.length > maxChars && quality > 0.35) {
    quality -= 0.1;
    output = canvas.toDataURL('image/jpeg', quality);
  }

  if (output.length > maxChars) {
    // Downscale once more if still large
    const smaller = document.createElement('canvas');
    smaller.width = Math.max(1, Math.round(width * 0.72));
    smaller.height = Math.max(1, Math.round(height * 0.72));
    const sCtx = smaller.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#ffffff';
      sCtx.fillRect(0, 0, smaller.width, smaller.height);
      sCtx.drawImage(img, 0, 0, smaller.width, smaller.height);
      output = smaller.toDataURL('image/jpeg', 0.65);
    }
  }

  if (output.length > maxChars) {
    throw new Error('이미지 용량이 큽니다. 해상도를 낮추거나 다른 사진을 선택해 주세요.');
  }

  return output;
}

export function isSafeImageSrc(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('data:image/jpeg;base64,') ||
    url.startsWith('data:image/jpg;base64,') ||
    url.startsWith('data:image/png;base64,') ||
    url.startsWith('data:image/webp;base64,') ||
    url.startsWith('https://') ||
    url.startsWith('/')
  );
}
