import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '@/lib/firebase';

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];
const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload ceiling
const MAX_DIMENSION_PX = 360;
const MAX_DATA_URL_LENGTH = 180_000;

export interface ProcessedLogoAsset {
  blob: Blob;
  dataUrl: string;
  contentType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export function validateLogoFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  const hasValidMime = ALLOWED_IMAGE_MIME.has(file.type.toLowerCase());
  if (!hasValidMime && !hasValidExt) {
    return 'Unsupported file format. Please choose a PNG, JPG, JPEG, or WebP image.';
  }
  if (file.size === 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    return 'Image file is larger than 5 MB. Please select a smaller logo file.';
  }
  return null;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image file.'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to process image buffer.'));
          return;
        }
        resolve(blob);
      },
      mime,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Failed to encode processed logo.'));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read processed logo.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Validates, resizes (max 360x360), and compresses PNG/JPG/JPEG/WebP logos
 * so they load sharply across devices and fit cleanly in cloud storage.
 */
export async function processAcademyLogoFile(file: File): Promise<ProcessedLogoAsset> {
  const validationError = validateLogoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcWidth = img.naturalWidth || img.width || 256;
    const srcHeight = img.naturalHeight || img.height || 256;
    const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(srcWidth, srcHeight));
    const targetW = Math.max(1, Math.round(srcWidth * scale));
    const targetH = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const preferAlpha =
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      file.name.toLowerCase().endsWith('.png') ||
      file.name.toLowerCase().endsWith('.webp');

    const candidateAttempts: { mime: string; quality?: number }[] = preferAlpha
      ? [
          { mime: 'image/webp', quality: 0.9 },
          { mime: 'image/webp', quality: 0.78 },
          { mime: 'image/png' },
          { mime: 'image/jpeg', quality: 0.85 },
        ]
      : [
          { mime: 'image/webp', quality: 0.88 },
          { mime: 'image/jpeg', quality: 0.86 },
          { mime: 'image/jpeg', quality: 0.74 },
        ];

    for (const attempt of candidateAttempts) {
      const blob = await canvasToBlob(canvas, attempt.mime, attempt.quality);
      const dataUrl = await blobToDataUrl(blob);
      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        return {
          blob,
          dataUrl,
          contentType: blob.type || attempt.mime,
          width: targetW,
          height: targetH,
          sizeBytes: blob.size,
        };
      }
    }

    // Final compact fallback at 240px if still oversized
    const compactScale = Math.min(1, 240 / Math.max(srcWidth, srcHeight));
    canvas.width = Math.max(1, Math.round(srcWidth * compactScale));
    canvas.height = Math.max(1, Math.round(srcHeight * compactScale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const compactBlob = await canvasToBlob(canvas, 'image/webp', 0.72);
    const compactDataUrl = await blobToDataUrl(compactBlob);
    if (compactDataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error('Logo image remains too complex after compression. Please try a simpler PNG/JPG file.');
    }
    return {
      blob: compactBlob,
      dataUrl: compactDataUrl,
      contentType: compactBlob.type || 'image/webp',
      width: canvas.width,
      height: canvas.height,
      sizeBytes: compactBlob.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Attempts persistent upload to Firebase Storage (`branding/academy-logo-*`).
 * If Firebase Storage bucket is not provisioned on the project (e.g. HTTP 404),
 * returns the compressed cloud-ready data URL so Firestore stores it permanently across devices.
 */
export async function uploadAcademyLogoToCloud(
  asset: ProcessedLogoAsset
): Promise<{ url: string; storageBackend: 'firebase_storage' | 'firestore_cloud' }> {
  const ext = asset.contentType.includes('png')
    ? 'png'
    : asset.contentType.includes('jpeg')
    ? 'jpg'
    : 'webp';
  const objectPath = `branding/academy-logo-${Date.now()}.${ext}`;
  const storageRef = ref(storage, objectPath);

  try {
    // Bound Storage network check so unprovisioned buckets fail fast and fall back cleanly
    const uploadTask = uploadBytes(storageRef, asset.blob, {
      contentType: asset.contentType,
      cacheControl: 'public, max-age=31536000',
    }).then(() => getDownloadURL(storageRef));

    const timeoutTask = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('STORAGE_TIMEOUT')), 6000)
    );

    const downloadUrl = await Promise.race([uploadTask, timeoutTask]);
    return { url: downloadUrl, storageBackend: 'firebase_storage' };
  } catch {
    return { url: asset.dataUrl, storageBackend: 'firestore_cloud' };
  }
}
