/**
 * @file qrScannerEngine.js
 * @description Ingestion parser, frame deduplication, out-of-order buffer, and multi-part reassembly engine.
 * Handles camera stream frames, uploaded barcode images, manual paste transfers, and CRC32 verification.
 */

import { parseFrame, QR_PROTOCOL } from './protocol.js';

/**
 * Extracts and normalizes MLO1 frame strings from raw text (supports whitespace/blank lines/prefixes).
 * @param {string} text
 * @returns {string[]}
 */
export function extractMlo1Frames(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      const idx = trimmed.indexOf(`${QR_PROTOCOL.MAGIC_PREFIX}${QR_PROTOCOL.DELIMITER}`);
      return idx >= 0 ? trimmed.slice(idx) : trimmed;
    })
    .filter((line) => line.length > 0);
}

export class MultiPartReassemblyManager {
  constructor(timeoutMs = 120000) {
    this.timeoutMs = timeoutMs;
    this.activeRefId = null;
    this.totalFrames = 0;
    this.chunks = new Map(); // seq (number) -> data (string)
    this.frameMeta = new Map(); // seq (number) -> { seq, total, crc32, bytes, refIdShort }
    this.lastActivity = Date.now();
  }

  /**
   * Resets the active reassembly session.
   */
  reset() {
    this.activeRefId = null;
    this.totalFrames = 0;
    this.chunks.clear();
    this.frameMeta.clear();
    this.lastActivity = Date.now();
  }

  /**
   * Returns completion percentage (0 - 100).
   * @returns {number}
   */
  getPercentComplete() {
    if (!this.totalFrames) return 0;
    return Math.round((this.chunks.size / this.totalFrames) * 100);
  }

  /**
   * Returns list of sequence numbers missing from the sequence.
   * @returns {number[]}
   */
  getMissingFrames() {
    if (!this.totalFrames) return [];
    const missing = [];
    for (let i = 1; i <= this.totalFrames; i++) {
      if (!this.chunks.has(i)) {
        missing.push(i);
      }
    }
    return missing;
  }

  /**
   * Ingests a raw QR frame string.
   * Performs MLO1 header validation, CRC32 verification, deduplication, and completion check.
   *
   * @param {string} rawString
   * @returns {{status: 'COMPLETE' | 'BUFFERING' | 'DUPLICATE' | 'CORRUPTED' | 'IGNORED_OTHER_SESSION' | 'INVALID' | 'PARSE_ERROR', refIdShort?: string, seq?: number, total?: number, receivedCount?: number, missingFrames?: number[], percentComplete?: number, envelope?: Object, error?: string}}
   */
  ingestFrame(rawString) {
    this.lastActivity = Date.now();

    const parsed = parseFrame(rawString);
    if (!parsed.isValid) {
      if (parsed.error && parsed.error.includes('CRC32 checksum mismatch')) {
        return {
          status: 'CORRUPTED',
          error: parsed.error
        };
      }
      return {
        status: 'INVALID',
        error: parsed.error || 'Invalid MLO1 frame'
      };
    }

    const { refIdShort, seq, total, crc32, data } = parsed.frame;

    if (!this.activeRefId) {
      this.activeRefId = refIdShort;
      this.totalFrames = total;
    } else if (this.activeRefId !== refIdShort) {
      return {
        status: 'IGNORED_OTHER_SESSION',
        refIdShort,
        error: `Frame belongs to referral ${refIdShort}, but current session is tracking ${this.activeRefId}`
      };
    }

    if (this.chunks.has(seq)) {
      return {
        status: 'DUPLICATE',
        refIdShort,
        seq,
        total,
        receivedCount: this.chunks.size,
        missingFrames: this.getMissingFrames(),
        percentComplete: this.getPercentComplete()
      };
    }

    this.chunks.set(seq, data);
    this.frameMeta.set(seq, {
      seq,
      total,
      refIdShort,
      crc32,
      bytes: data.length,
      status: 'VERIFIED_OK'
    });

    if (this.chunks.size === this.totalFrames) {
      const segments = [];
      for (let i = 1; i <= this.totalFrames; i++) {
        segments.push(this.chunks.get(i));
      }
      const fullSerialized = segments.join('');

      try {
        const envelope = JSON.parse(fullSerialized);
        return {
          status: 'COMPLETE',
          refIdShort,
          total: this.totalFrames,
          receivedCount: this.chunks.size,
          percentComplete: 100,
          missingFrames: [],
          envelope
        };
      } catch (err) {
        return {
          status: 'PARSE_ERROR',
          refIdShort,
          error: `Failed to parse reassembled envelope JSON: ${err.message}`
        };
      }
    }

    return {
      status: 'BUFFERING',
      refIdShort,
      seq,
      total: this.totalFrames,
      receivedCount: this.chunks.size,
      missingFrames: this.getMissingFrames(),
      percentComplete: this.getPercentComplete()
    };
  }

  /**
   * Returns current status summary of the assembly session.
   * @returns {Object}
   */
  getStatus() {
    const receivedFrames = Array.from(this.chunks.keys()).sort((a, b) => a - b);
    const frameDetails = receivedFrames.map((seq) => this.frameMeta.get(seq));
    return {
      activeRefId: this.activeRefId,
      totalFrames: this.totalFrames,
      receivedCount: this.chunks.size,
      receivedFrames,
      frameDetails,
      missingFrames: this.getMissingFrames(),
      percentComplete: this.getPercentComplete(),
      isComplete: this.totalFrames > 0 && this.chunks.size === this.totalFrames
    };
  }
}

/**
 * Creates and returns a new MultiPartReassemblyManager instance.
 * @param {number} [timeoutMs]
 * @returns {MultiPartReassemblyManager}
 */
export function createReassemblySession(timeoutMs) {
  return new MultiPartReassemblyManager(timeoutMs);
}

/**
 * Ingests a batch of multi-line frames (e.g. from file upload or manual paste).
 * @param {string} text - Multi-line string of frames
 * @returns {{isComplete: boolean, manager: MultiPartReassemblyManager, lastResult: Object}}
 */
export function ingestBatchFrames(text) {
  const manager = new MultiPartReassemblyManager();
  const lines = extractMlo1Frames(text).filter((l) => l.startsWith(QR_PROTOCOL.MAGIC_PREFIX));

  let lastResult = null;
  for (const line of lines) {
    lastResult = manager.ingestFrame(line);
    if (lastResult.status === 'COMPLETE') break;
  }

  return {
    isComplete: manager.getStatus().isComplete,
    manager,
    lastResult
  };
}
