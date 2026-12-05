/**
 * @file qrEngine.js
 * @description QR Code generation and payload fragmentation engine for MediLink Offline.
 * Implements MLO1 multi-part protocol framing, size calculation, animated playback models,
 * and ISO/IEC 18004 SVG & PNG barcode generation via the standard `qrcode` library.
 */

import { QR_PROTOCOL, formatFrame, calculateCRC32 } from './protocol.js';
import { generateQrSvg, generateQrDataUrl, renderQrToCanvas } from './qrCodeGenerator.js';
import { canonicalizeJson } from '../crypto/webCryptoEngine.js';

/**
 * Fragments a sealed referral envelope into sequential MLO1 frames.
 *
 * @param {Object} envelope - Sealed EncryptedReferralEnvelope
 * @param {number} [chunkSize=QR_PROTOCOL.DEFAULT_CHUNK_SIZE_BYTES]
 * @returns {{refIdShort: string, referralId: string, totalFrames: number, rawLength: number, frames: Array<{seq: number, total: number, crc32: string, chunkLength: number, frameString: string, svg: string, dataUrl: string}>}}
 */
export function chunkReferralEnvelope(envelope, chunkSize = QR_PROTOCOL.DEFAULT_CHUNK_SIZE_BYTES) {
  if (!envelope || typeof envelope !== 'object') {
    throw new Error('QR Engine: Invalid referral envelope provided for chunking.');
  }

  const serialized = canonicalizeJson(envelope);
  const refId = envelope.referralId || '00000000-0000-0000-0000-000000000000';
  const refIdShort = refId.replace(/-/g, '').slice(0, 8);

  const rawLength = serialized.length;
  const chunkDataList = [];

  if (rawLength <= 450) {
    chunkDataList.push(serialized);
  } else {
    for (let i = 0; i < rawLength; i += chunkSize) {
      chunkDataList.push(serialized.slice(i, i + chunkSize));
    }
  }

  const totalFrames = chunkDataList.length;
  if (totalFrames > QR_PROTOCOL.MAX_FRAMES) {
    throw new Error(
      `Payload exceeds maximum frame capacity: ${totalFrames} frames required, limit is ${QR_PROTOCOL.MAX_FRAMES}.`
    );
  }

  const frames = chunkDataList.map((chunk, index) => {
    const seq = index + 1;
    const frameString = formatFrame(refIdShort, seq, totalFrames, chunk);
    const crc32 = calculateCRC32(chunk);
    const svg = generateQrSvg(frameString, { errorCorrectionLevel: 'M', margin: 4 });
    const dataUrl = generateQrDataUrl(frameString, { errorCorrectionLevel: 'M', moduleSize: 8, margin: 4 });

    return {
      seq,
      total: totalFrames,
      crc32,
      chunkLength: chunk.length,
      frameString,
      svg,
      dataUrl
    };
  });

  return {
    refIdShort,
    referralId: envelope.referralId,
    totalFrames,
    rawLength,
    frames
  };
}

/**
 * Generates an SVG QR Code for a given raw string.
 * @param {string} text
 * @param {Object} [options]
 * @returns {string} SVG markup
 */
export function renderQrSvg(text, options) {
  return generateQrSvg(text, options);
}

/**
 * Downloads an SVG markup string as an image file in the browser.
 * @param {string} svgString
 * @param {string} filename
 */
export function downloadSvgImage(svgString, filename = 'medilink_qr_frame.svg') {
  if (typeof window === 'undefined' || !window.document) return;

  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Renders a frame string as a high-contrast PNG on an offscreen HTML5 Canvas and triggers browser download.
 * Uses the exact same ISO/IEC 18004 `qrcode` matrix with a 4-module white quiet zone.
 * @param {string} frameString
 * @param {string} filename
 * @param {{moduleSize?: number, margin?: number, errorCorrectionLevel?: 'L'|'M'|'Q'|'H'}} [options]
 */
export function downloadQrPngImage(frameString, filename = 'medilink_qr_frame.png', options = {}) {
  if (typeof window === 'undefined' || !window.document) return;

  const { canvas } = renderQrToCanvas(frameString, {
    errorCorrectionLevel: options.errorCorrectionLevel || 'M',
    moduleSize: options.moduleSize || 8,
    margin: options.margin || 4
  });

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, 'image/png');
}
