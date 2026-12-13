export const MAX_VEHICLE_IMAGE_LEN = 120000;
const TARGET_MAX_DATA_URL_LEN = 108000;
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB raw upload cap

const HTTPS_IMAGE_REGEX = /^https:\/\/[^\s"'<>]+$/;
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/;

export function isSafeVehicleImageUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_VEHICLE_IMAGE_LEN) return false;
  return HTTPS_IMAGE_REGEX.test(trimmed) || SAFE_DATA_IMAGE_REGEX.test(trimmed);
}

export function sanitizeVehicleImageUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  return isSafeVehicleImageUrl(trimmed) ? trimmed : '';
}

function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Die ausgewählte Bilddatei konnte nicht geladen werden.'));
    img.src = src;
  });
}

function renderToDataUrl(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  mime: 'image/webp' | 'image/png' | 'image/jpeg',
  quality?: number
): string {
  const naturalW = img.naturalWidth || img.width || 240;
  const naturalH = img.naturalHeight || img.height || 140;
  const scale = Math.min(1, maxWidth / naturalW, maxHeight / naturalH);
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Bildverarbeitung im Browser nicht verfügbar.');
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return quality !== undefined ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
}

/**
 * Validates, resizes, preserves transparency, and compresses an uploaded vehicle graphic
 * (PNG, WebP, JPG, GIF, SVG) into a compact, XSS-safe base64 WebP/PNG Data URL suitable
 * for Firestore persistence and instant rendering on tactical maps.
 */
export async function processVehicleImageFile(file: File): Promise<string> {
  if (!file) {
    throw new Error('Keine Datei ausgewählt.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Die Bilddatei ist größer als 12 MB. Bitte eine kleinere Datei wählen.');
  }

  const lowerName = file.name.toLowerCase();
  const allowedExt = /\.(png|webp|jpe?g|gif|svg)$/i.test(lowerName);
  const allowedMime =
    file.type === '' ||
    /^image\/(png|webp|jpeg|jpg|gif|svg\+xml)$/i.test(file.type);

  if (!allowedExt && !allowedMime) {
    throw new Error(
      'Nicht unterstütztes Dateiformat. Bitte PNG, WebP, JPG, GIF oder SVG verwenden.'
    );
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(objectUrl);

    // Try progressive crisp WebP sizes/qualities first (preserves alpha transparency!)
    const attempts: Array<{
      w: number;
      h: number;
      mime: 'image/webp' | 'image/png' | 'image/jpeg';
      q?: number;
    }> = [
      { w: 280, h: 160, mime: 'image/webp', q: 0.88 },
      { w: 240, h: 140, mime: 'image/webp', q: 0.82 },
      { w: 200, h: 120, mime: 'image/webp', q: 0.74 },
      { w: 180, h: 110, mime: 'image/png' },
      { w: 150, h: 95, mime: 'image/png' },
      { w: 200, h: 120, mime: 'image/jpeg', q: 0.78 },
    ];

    for (const attempt of attempts) {
      const dataUrl = renderToDataUrl(img, attempt.w, attempt.h, attempt.mime, attempt.q);
      if (dataUrl.length <= TARGET_MAX_DATA_URL_LEN && isSafeVehicleImageUrl(dataUrl)) {
        return dataUrl;
      }
    }

    throw new Error(
      'Die Fahrzeuggrafik ist selbst nach Komprimierung zu groß. Bitte eine einfachere Grafik verwenden.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
