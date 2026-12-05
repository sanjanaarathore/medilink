import React from 'react';
import { Card } from '../../components/common/Card.jsx';
import { Button, Badge } from '../../components/common/Button.jsx';
import { CheckCircle2, ShieldCheck, ArrowRight, ArrowLeft, QrCode, Upload, Scan } from '../../components/common/Icons.jsx';

export default function MultiPartQRProgress({ progress, envelope, onNavigate }) {
  const frames = progress?.frameDetails || [];
  const totalBytes = frames.reduce((acc, f) => acc + (f.bytes || 0), 0);
  const isReady = Boolean(envelope && progress?.isComplete);

  if (!progress || frames.length === 0) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card title="Multi-Part Frame Reconstruction" icon={QrCode}>
          <div className="space-y-4 text-xs text-slate-600">
            <p>
              No QR frames are currently buffered for reconstruction. Capture frames via the live webcam scanner or upload downloaded QR PNG files.
            </p>
            <div className="flex items-center space-x-3">
              <Button variant="primary" size="sm" icon={Scan} onClick={() => onNavigate && onNavigate('scan')}>
                Open Camera / Paste Scanner
              </Button>
              <Button variant="outline" size="sm" icon={Upload} onClick={() => onNavigate && onNavigate('upload')}>
                Upload QR Image Files
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Multi-Part Frame Reconstruction</h2>
          <p className="text-xs text-slate-500">
            MLO1 protocol reassembly: {progress.receivedCount} of {progress.totalFrames} sequential optical frames validated
          </p>
        </div>
        {isReady && (
          <Button
            variant="secondary"
            icon={ShieldCheck}
            onClick={() => onNavigate && onNavigate('verify', { envelope })}
          >
            Verify Cryptographic Signatures
          </Button>
        )}
      </div>

      {/* Assembly Status Banner */}
      <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs text-emerald-900">
        <div className="flex items-center space-x-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <div>
            <div className="font-bold">
              {isReady
                ? `Lossless Payload Reassembly Complete (${totalBytes} bytes)`
                : `Buffering Frames (${progress.receivedCount}/${progress.totalFrames})`}
            </div>
            <div className="text-[11px] text-emerald-700">
              CRC-32 checksums verified for every individual chunk. Zero data loss.
            </div>
          </div>
        </div>
        <span className="font-mono font-bold text-emerald-800 bg-white px-2 py-1 rounded border border-emerald-200">
          UUID: {progress.activeRefId}
        </span>
      </div>

      {/* Segmented Frame List */}
      <Card title="Captured Optical Frame Sequence" icon={QrCode}>
        <div className="space-y-3">
          {frames.map((frame) => (
            <div key={frame.seq} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start justify-between text-xs">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-slate-900">
                    Frame {frame.seq} of {frame.total}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                    CRC32: {frame.crc32}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">({frame.bytes} bytes)</span>
                </div>
                <div className="text-slate-600 text-[11px]">
                  Verified MLO1 chunk payload for referral #{frame.refIdShort}
                </div>
              </div>
              <Badge variant="success" size="sm" dot>
                {frame.status}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => onNavigate && onNavigate('scan')}
        >
          Rescan Frames
        </Button>

        {isReady && (
          <Button
            variant="primary"
            icon={ArrowRight}
            iconPosition="right"
            onClick={() => onNavigate && onNavigate('verify', { envelope })}
          >
            Proceed to Digital Signature Verification &amp; Decrypt
          </Button>
        )}
      </div>
    </div>
  );
}
