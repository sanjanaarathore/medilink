/**
 * @file qrImageDecoder.js
 * @description Offline pure-JS QR code decoder using bundled jsQR + HTML5 Canvas.
 * Works across Windows Chrome, Edge, Firefox, Safari, and mobile without relying on BarcodeDetector.
 */

import jsQR from 'jsqr';

/**
 * Decodes a QR string from a canvas 2D context.
 * @param {HTMLCanvasElement} canvas
 * @returns {string | null}
 */
export function decodeQrFromCanvas(canvas) {
  if (!canvas || canvas.width === 0 || canvas.height === 0) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth'
  });

  return decoded?.data || null;
}

/**
 * Captures and decodes a frame from a live HTMLVideoElement using an offscreen canvas.
 * Renders the video frame unmirrored at native videoWidth x videoHeight resolution.
 *
 * @param {HTMLVideoElement} video
 * @param {HTMLCanvasElement} offscreenCanvas
 * @returns {string | null}
 */
export function decodeQrFromVideoFrame(video, offscreenCanvas) {
  if (
    !video ||
    !offscreenCanvas ||
    video.readyState !== video.HAVE_ENOUGH_DATA ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return null;
  }

  if (offscreenCanvas.width !== video.videoWidth || offscreenCanvas.height !== video.videoHeight) {
    offscreenCanvas.width = video.videoWidth;
    offscreenCanvas.height = video.videoHeight;
  }

  const ctx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, offscreenCanvas.width, offscreenCanvas.height);
  return decodeQrFromCanvas(offscreenCanvas);
}

/**
 * Decodes a QR code from an uploaded image File (PNG, JPG, JPEG, WebP, SVG) using offscreen canvas + jsQR.
 * Falls back across multiple scale factors if needed for very small or dense images.
 *
 * @param {File} file
 * @returns {Promise<string | null>}
 */
export async function decodeQrFromImageFile(file) {
  if (!file) return null;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Unable to load image file "${file.name}".`));
      image.src = objectUrl;
    });

    const baseW = img.naturalWidth || img.width || 600;
    const baseH = img.naturalHeight || img.height || 600;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    // Try native dimensions first, then scaled sizes if image is too small or large
    const targetWidths = [baseW];
    if (baseW < 500) targetWidths.push(800);
    if (baseW > 1400) targetWidths.push(1000);

    for (const targetW of targetWidths) {
      const scale = targetW / baseW;
      const w = Math.max(1, Math.round(baseW * scale));
      const h = Math.max(1, Math.round(baseH * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const result = decodeQrFromCanvas(canvas);
      if (result) return result;
    }

    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
