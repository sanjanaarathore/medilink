/**
 * @file qrCodeGenerator.js
 * @description Pure JavaScript ISO/IEC 18004 QR Code Matrix and SVG Generator.
 * Uses the vendored MIT-licensed qrcode-generator engine supporting Versions 1-40,
 * multi-block Reed-Solomon interleaving, alignment patterns, and UTF-8 byte mode.
 * Fully self-contained: runs in browsers and Node.js without external dependencies.
 */

import qrcode from './vendor/qrcode.mjs';
import { stringToBytes as utf8StringToBytes } from './vendor/qrcode_UTF8.mjs';

// Enable UTF-8 byte encoding across all versions
qrcode.stringToBytes = utf8StringToBytes;

/**
 * Builds an ISO/IEC 18004 compliant QR Code Module Matrix (2D boolean array).
 * Auto-selects the smallest QR version (1..40) that fits the payload at Error Correction Level M.
 *
 * @param {string} text
 * @param {'L' | 'M' | 'Q' | 'H'} [errorCorrectionLevel='M']
 * @returns {{size: number, modules: boolean[][], version: number}}
 */
export function generateQrMatrix(text, errorCorrectionLevel = 'M') {
  if (typeof text !== 'string' || text.length === 0) {
    throw new Error('QR Generator: Payload text must be a non-empty string.');
  }

  const qr = qrcode(0, errorCorrectionLevel);
  qr.addData(text, 'Byte');
  qr.make();

  const size = qr.getModuleCount();
  const version = Math.round((size - 17) / 4);
  const modules = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (__, c) => qr.isDark(r, c))
  );

  return {
    size,
    modules,
    version
  };
}

/**
 * Generates an SVG string representation of the QR code.
 * @param {string} text
 * @param {Object} [options]
 * @param {number} [options.moduleSize=6] - Pixel size per module
 * @param {number} [options.margin=4] - Quiet zone margin in modules
 * @param {string} [options.darkColor='#0f172a'] - Hex/CSS color for dark modules
 * @param {string} [options.lightColor='#ffffff'] - Hex/CSS color for light background
 * @returns {string} SVG markup string
 */
export function generateQrSvg(text, options = {}) {
  const {
    moduleSize = 6,
    margin = 4,
    darkColor = '#0f172a',
    lightColor = '#ffffff'
  } = options;

  const { size, modules } = generateQrMatrix(text);
  const totalSize = (size + margin * 2) * moduleSize;

  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        const x = (c + margin) * moduleSize;
        const y = (r + margin) * moduleSize;
        rects += `<rect x="${x}" y="${y}" width="${moduleSize}" height="${moduleSize}" fill="${darkColor}"/>`;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" width="${totalSize}" height="${totalSize}"><rect width="100%" height="100%" fill="${lightColor}"/>${rects}</svg>`;
}
