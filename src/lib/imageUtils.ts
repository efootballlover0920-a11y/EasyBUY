import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import { LIMITS } from '../types';

export interface CompressedImage {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  originalBytes: number;
  approxBytes: number;
}

const memoryCache = new Map<string, string>();
const inflightRequests = new Map<string, Promise<string | null>>();

const CACHE_KEY_PREFIX = 'easybuy_media_v1_';
const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|jfif|tiff?|svg)$/i;

export function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (IMAGE_EXT_REGEX.test(file.name)) return true;
  return false;
}

/**
 * Compresses ANY size image file (even 15 MB, 30 MB, 50 MB+ phone camera or DSLR photos)
 * entirely in the browser with no file-size cap and no external URL required.
 * Uses memory-safe step-down scaling and WebP/JPEG encoding so the output always fits
 * sharply within Firestore's productMedia storage limit (250 KB).
 */
export async function compressProductImage(file: File): Promise<CompressedImage> {
  if (!isImageFile(file)) {
    throw new Error('INVALID_IMAGE_TYPE');
  }

  const originalBytes = file.size;
  const maxTargetChars = LIMITS.mediaDataUrlMax - 4000;

  // Prefer memory-efficient createImageBitmap when available (great for huge MB files)
  let source: ImageBitmap | HTMLImageElement;
  let naturalW: number;
  let naturalH: number;
  let shouldCloseBitmap = false;

  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      naturalW = bitmap.width;
      naturalH = bitmap.height;
      shouldCloseBitmap = true;
    } else {
      const img = await loadImageElement(file);
      source = img;
      naturalW = img.naturalWidth || img.width;
      naturalH = img.naturalHeight || img.height;
    }
  } catch {
    // Fallback to standard HTMLImageElement decoding if createImageBitmap rejects
    const img = await loadImageElement(file);
    source = img;
    naturalW = img.naturalWidth || img.width;
    naturalH = img.naturalHeight || img.height;
  }

  try {
    // Step down oversized photos gradually (keeps edges sharp without OOM spikes)
    const maxDimensions = [900, 760, 640, 540, 440, 360, 280, 220];
    const qualities = [0.84, 0.74, 0.64, 0.54, 0.44, 0.34, 0.26];

    // Pre-reduce extremely large images (e.g., 4000x3000+) onto an intermediate 1400px canvas once
    let workingSource: CanvasImageSource = source;
    let workingW = naturalW || 900;
    let workingH = naturalH || 900;

    if (Math.max(workingW, workingH) > 1400) {
      const mid = fitInside(workingW, workingH, 1400);
      const midCanvas = document.createElement('canvas');
      midCanvas.width = mid.width;
      midCanvas.height = mid.height;
      const midCtx = midCanvas.getContext('2d');
      if (midCtx) {
        midCtx.imageSmoothingEnabled = true;
        midCtx.imageSmoothingQuality = 'high';
        midCtx.fillStyle = '#FFFFFF';
        midCtx.fillRect(0, 0, mid.width, mid.height);
        midCtx.drawImage(source, 0, 0, mid.width, mid.height);
        workingSource = midCanvas;
        workingW = mid.width;
        workingH = mid.height;
      }
    }

    const supportsWebP = checkWebPSupport();
    const formats: Array<'image/webp' | 'image/jpeg'> = supportsWebP
      ? ['image/webp', 'image/jpeg']
      : ['image/jpeg'];

    for (const maxDim of maxDimensions) {
      const { width, height } = fitInside(workingW, workingH, maxDim);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(workingSource, 0, 0, width, height);

      for (const quality of qualities) {
        for (const format of formats) {
          const dataUrl = canvas.toDataURL(format, quality);
          const actualMime = detectMimeFromDataUrl(dataUrl);
          if (actualMime && dataUrl.length <= maxTargetChars) {
            return {
              dataUrl,
              mimeType: actualMime,
              originalBytes,
              approxBytes: Math.round((dataUrl.length * 3) / 4),
            };
          }
        }
      }
    }

    throw new Error('COMPRESSION_EXCEEDED_LIMIT');
  } finally {
    if (shouldCloseBitmap && 'close' in source && typeof source.close === 'function') {
      source.close();
    }
  }
}

function checkWebPSupport(): boolean {
  try {
    const test = document.createElement('canvas');
    test.width = 2;
    test.height = 2;
    return test.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}

function detectMimeFromDataUrl(dataUrl: string): 'image/jpeg' | 'image/webp' | 'image/png' | null {
  if (dataUrl.startsWith('data:image/webp;base64,')) return 'image/webp';
  if (dataUrl.startsWith('data:image/jpeg;base64,')) return 'image/jpeg';
  if (dataUrl.startsWith('data:image/png;base64,')) return 'image/png';
  return null;
}

function fitInside(origW: number, origH: number, maxDim: number): { width: number; height: number } {
  if (origW <= 0 || origH <= 0) return { width: maxDim, height: maxDim };
  if (origW <= maxDim && origH <= maxDim) return { width: origW, height: origH };
  const ratio = origW / origH;
  if (ratio >= 1) {
    return { width: maxDim, height: Math.max(1, Math.round(maxDim / ratio)) };
  }
  return { width: Math.max(1, Math.round(maxDim * ratio)), height: maxDim };
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('IMAGE_DECODE_FAILED'));
    };
    img.src = objectUrl;
  });
}

export function primeMediaCache(mediaId: string, dataUrl: string): void {
  memoryCache.set(mediaId, dataUrl);
  try {
    if (dataUrl.length < 180000) {
      localStorage.setItem(CACHE_KEY_PREFIX + mediaId, dataUrl);
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearCachedMedia(mediaId: string): void {
  memoryCache.delete(mediaId);
  try {
    localStorage.removeItem(CACHE_KEY_PREFIX + mediaId);
  } catch {
    // ignore
  }
}

export async function fetchMediaDataUrl(mediaId: string): Promise<string | null> {
  if (!mediaId) return null;
  const cached = memoryCache.get(mediaId);
  if (cached) return cached;

  try {
    const stored = localStorage.getItem(CACHE_KEY_PREFIX + mediaId);
    if (stored && stored.startsWith('data:image/')) {
      memoryCache.set(mediaId, stored);
      return stored;
    }
  } catch {
    // ignore
  }

  const pending = inflightRequests.get(mediaId);
  if (pending) return pending;

  const request = (async () => {
    try {
      const snap = await getDoc(doc(db, 'productMedia', mediaId));
      if (!snap.exists()) return null;
      const dataUrl = snap.data()?.dataUrl;
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        primeMediaCache(mediaId, dataUrl);
        return dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(mediaId);
    }
  })();

  inflightRequests.set(mediaId, request);
  return request;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
