/**
 * @file qrCodeGenerator.js
 * @description Standards-compliant ISO/IEC 18004 QR Code Generator backed by the official `qrcode` npm package.
 * Produces deterministic QR matrices, crisp SVGs, and pixel-aligned PNG Data URLs with a 4-module white quiet zone.
 */

import QRCode from 'qrcode';

/**
 * Builds an ISO/IEC 18004 compliant QR Code Module Matrix using the standard `qrcode` package.
 *
 * @param {string} text
 * @param {'L' | 'M' | 'Q' | 'H'} [errorCorrectionLevel='M']
 * @returns {{size: number, modules: boolean[][], version: number}}
 */
export function generateQrMatrix(text, errorCorrectionLevel = 'M') {
  if (typeof text !== 'string' || text.length === 0) {
    throw new Error('QR Generator: Payload text must be a non-empty string.');
  }

  const qr = QRCode.create(text, { errorCorrectionLevel });
  const size = qr.modules.size;
  const version = qr.version;
  const modules = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (__, c) => Boolean(qr.modules.get(r, c)))
  );

  return {
    size,
    modules,
    version
  };
}

/**
 * Renders a QR matrix onto an offscreen HTML5 Canvas with crisp integer pixel scaling and a 4-module quiet zone.
 *
 * @param {string} text
 * @param {Object} [options]
 * @param {'L' | 'M' | 'Q' | 'H'} [options.errorCorrectionLevel='M']
 * @param {number} [options.moduleSize=8]
 * @param {number} [options.margin=4]
 * @param {string} [options.darkColor='#000000']
 * @param {string} [options.lightColor='#ffffff']
 * @returns {{canvas: HTMLCanvasElement, size: number, totalPx: number, version: number}}
 */
export function renderQrToCanvas(text, options = {}) {
  const {
    errorCorrectionLevel = 'M',
    moduleSize = 8,
    margin = 4,
    darkColor = '#000000',
    lightColor = '#ffffff'
  } = options;

  const { size, modules, version } = generateQrMatrix(text, errorCorrectionLevel);
  const totalPx = (size + margin * 2) * moduleSize;

  const canvas = document.createElement('canvas');
  canvas.width = totalPx;
  canvas.height = totalPx;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = lightColor;
  ctx.fillRect(0, 0, totalPx, totalPx);

  ctx.fillStyle = darkColor;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        ctx.fillRect((c + margin) * moduleSize, (r + margin) * moduleSize, moduleSize, moduleSize);
      }
    }
  }

  return { canvas, size, totalPx, version };
}

/**
 * Generates a pixel-aligned PNG Data URL for crisp browser rendering (with `image-rendering: pixelated`).
 * Falls back to an SVG Data URL in headless Node environments without DOM canvas.
 *
 * @param {string} text
 * @param {Object} [options]
 * @returns {string}
 */
export function generateQrDataUrl(text, options = {}) {
  if (typeof document !== 'undefined') {
    const { canvas } = renderQrToCanvas(text, options);
    return canvas.toDataURL('image/png');
  }
  const svg = generateQrSvg(text, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates a crisp, responsive SVG representation of the QR code with a 4-module white quiet zone.
 * Uses unit-module vector path with `shape-rendering="crispEdges"` to prevent subpixel gray seams or clipping.
 *
 * @param {string} text
 * @param {Object} [options]
 * @param {'L' | 'M' | 'Q' | 'H'} [options.errorCorrectionLevel='M']
 * @param {number} [options.margin=4] - Quiet zone margin in modules
 * @param {string} [options.darkColor='#000000']
 * @param {string} [options.lightColor='#ffffff']
 * @returns {string} SVG markup string
 */
export function generateQrSvg(text, options = {}) {
  const {
    errorCorrectionLevel = 'M',
    margin = 4,
    darkColor = '#000000',
    lightColor = '#ffffff'
  } = options;

  const { size, modules } = generateQrMatrix(text, errorCorrectionLevel);
  const totalModules = size + margin * 2;

  const pathParts = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        pathParts.push(`M${c + margin} ${r + margin}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges"><rect width="${totalModules}" height="${totalModules}" fill="${lightColor}"/><path d="${pathParts.join('')}" fill="${darkColor}"/></svg>`;
}
