import React, { useState, useEffect, useRef } from 'react';
import { Card } from '../../components/common/Card.jsx';
import { Button, Badge } from '../../components/common/Button.jsx';
import {
  Camera,
  RefreshCw,
  AlertTriangle,
  Upload,
  Terminal
} from '../../components/common/Icons.jsx';
import { createReassemblySession } from '../../qr/qrScannerEngine.js';

export default function QRScanningInterface({ onNavigate }) {
  const [inputMode, setInputMode] = useState('camera'); // 'camera' or 'manual'
  const [cameraPermissionDenied, setCameraPermissionDenied] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);

  // Manual Frame Paste state
  const [manualText, setManualText] = useState('');
  const [session] = useState(() => createReassemblySession());
  const [sessionStatus, setSessionStatus] = useState(() => session.getStatus());
  const [manualNotice, setManualNotice] = useState('');
  const [noticeType, setNoticeType] = useState('info'); // 'info' | 'success' | 'error'

  useEffect(() => {
    if (inputMode !== 'camera') {
      setCameraActive(false);
      return;
    }

    let activeStream = null;
    let cancelled = false;

    async function startCamera() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraPermissionDenied(true);
        return;
      }
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        if (cancelled) {
          activeStream.getTracks().forEach((t) => t.stop());
          return;
        }
        setCameraPermissionDenied(false);
        setCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = activeStream;
        }
      } catch (_) {
        if (!cancelled) {
          setCameraPermissionDenied(true);
          setCameraActive(false);
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [inputMode]);

  const handleResetScan = () => {
    session.reset();
    setSessionStatus(session.getStatus());
    setManualNotice('');
    setCameraPermissionDenied(false);
    setInputMode('camera');
  };

  const handleIngestManualFrame = (e) => {
    e.preventDefault();
    const raw = manualText.trim();
    if (!raw) return;

    // Split on newlines, trim whitespace, drop blank lines, and normalize optional prefixes before MLO1|
    const lines = raw
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim();
        const mloIdx = trimmed.indexOf('MLO1|');
        return mloIdx >= 0 ? trimmed.slice(mloIdx) : trimmed;
      })
      .filter((line) => line.length > 0);

    if (lines.length === 0) return;

    // Reset stale partial buffers when pasting a multi-line referral batch
    if (lines.length > 1) {
      session.reset();
    }

    let lastResult = null;
    let duplicateCount = 0;
    let errorMsg = '';

    for (const line of lines) {
      let res = session.ingestFrame(line);

      // If single frame from a new referral arrives while an old incomplete buffer exists, switch sessions cleanly
      if (res.status === 'IGNORED_OTHER_SESSION' && lines.length === 1) {
        session.reset();
        res = session.ingestFrame(line);
      }

      lastResult = res;
      if (res.status === 'DUPLICATE') duplicateCount++;
      if (res.status === 'CORRUPTED' || res.status === 'INVALID' || res.status === 'PARSE_ERROR') {
        errorMsg = res.error;
        break;
      }
      if (res.status === 'COMPLETE') {
        break;
      }
    }

    const updatedStatus = session.getStatus();
    setSessionStatus(updatedStatus);

    if (errorMsg) {
      setNoticeType('error');
      setManualNotice(`Frame Rejected: ${errorMsg}`);
    } else if (lastResult?.status === 'COMPLETE' && lastResult.envelope) {
      setNoticeType('success');
      setManualNotice(
        `Reassembly Complete! ${updatedStatus.receivedCount} of ${updatedStatus.totalFrames} MLO1 frames collected and CRC32 verified. Opening verification...`
      );
      setManualText('');
      setTimeout(() => {
        if (onNavigate) {
          onNavigate('verify', { envelope: lastResult.envelope });
        }
      }, 400);
    } else if (duplicateCount > 0 && updatedStatus.receivedCount === lastResult?.receivedCount) {
      setNoticeType('info');
      setManualNotice(
        `Buffered ${updatedStatus.receivedCount} of ${updatedStatus.totalFrames} frames (${duplicateCount} duplicate ignored). Missing: [${updatedStatus.missingFrames.join(', ')}]`
      );
      setManualText('');
    } else if (lastResult) {
      setNoticeType('info');
      setManualNotice(
        `Buffered ${updatedStatus.receivedCount} of ${updatedStatus.totalFrames} frames for referral #${updatedStatus.activeRefId}. Missing: [${updatedStatus.missingFrames.join(', ')}]`
      );
      setManualText('');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Optical Barcode Scanner</h2>
          <p className="text-xs text-slate-500">
            Scan high-density referral barcode or paste serialized MLO1 frame strings
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setInputMode(inputMode === 'camera' ? 'manual' : 'camera')}
          >
            {inputMode === 'camera' ? 'Switch to Manual Paste' : 'Switch to Camera View'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Upload}
            onClick={() => onNavigate && onNavigate('upload')}
          >
            Image Upload
          </Button>
        </div>
      </div>

      {inputMode === 'camera' ? (
        <div className="space-y-4">
          {cameraPermissionDenied ? (
            <div className="p-6 bg-amber-50 border border-amber-200 rounded-xl space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-900">Camera Access Denied or Unavailable</h3>
                <p className="text-xs text-amber-700 max-w-md mx-auto mt-1">
                  Unable to open a local camera stream on this workstation. Use Manual MLO1 Paste or upload a captured QR image.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  icon={Terminal}
                  onClick={() => setInputMode('manual')}
                >
                  Paste Raw MLO1 Frames
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={Upload}
                  onClick={() => onNavigate && onNavigate('upload')}
                >
                  Upload Barcode Image File
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetScan}
                >
                  Retry Camera
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative w-full aspect-square max-w-md mx-auto bg-slate-950 rounded-2xl overflow-hidden shadow-2xl border-2 border-slate-800 flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                <div className="absolute inset-10 border-2 border-dashed border-white/40 rounded-xl pointer-events-none flex items-center justify-center">
                  <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-emerald-400" />
                  <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-emerald-400" />
                  <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-emerald-400" />
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-emerald-400" />
                </div>

                <div className="absolute top-4 inset-x-4 flex items-center justify-between z-30">
                  <Badge variant="neutral" size="sm" className="bg-black/60 text-white border-white/20">
                    <Camera className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{cameraActive ? 'Camera Stream Ready' : 'Initializing Camera...'}</span>
                  </Badge>
                  <Badge variant="urgent" size="sm">
                    {`Frames: ${sessionStatus.receivedCount} / ${sessionStatus.totalFrames || '?'}`}
                  </Badge>
                </div>

                <div className="absolute bottom-4 inset-x-4 text-center z-30">
                  <div className="inline-block bg-black/80 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-xs font-mono border border-white/10">
                    Position MLO1 QR code inside reticle or switch to Manual Paste
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-card flex items-center justify-between">
                <Button variant="outline" size="sm" icon={RefreshCw} onClick={handleResetScan}>
                  Restart Scanner
                </Button>
                <Button variant="primary" size="sm" icon={Terminal} onClick={() => setInputMode('manual')}>
                  Switch to Manual Paste
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <Card title="Manual MLO1 Frame Ingestion" subtitle="Paste single or multi-line MLO1 frames for CRC32 check and reassembly" icon={Terminal}>
          <form onSubmit={handleIngestManualFrame} className="space-y-4 text-xs">
            {manualNotice && (
              <div
                className={`p-3 border rounded-md font-mono text-[11px] ${
                  noticeType === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : noticeType === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                {manualNotice}
              </div>
            )}

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Paste MLO1 Protocol Frame String(s) (one frame per line for multi-part):
              </label>
              <textarea
                rows={5}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={'MLO1|<refId>|1|N|<crc32>|<chunk1>\nMLO1|<refId>|2|N|<crc32>|<chunk2>'}
                className="input-field font-mono text-xs w-full"
              />
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
              <div className="flex justify-between font-semibold">
                <span>Active Referral: {sessionStatus.activeRefId || 'Awaiting Frame...'}</span>
                <span>
                  {sessionStatus.percentComplete}% Complete ({sessionStatus.receivedCount} of {sessionStatus.totalFrames} frames)
                </span>
              </div>

              {sessionStatus.missingFrames.length > 0 && (
                <div className="text-[11px] text-amber-700 font-mono">
                  Missing frame sequence indices: [{sessionStatus.missingFrames.join(', ')}]
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-2">
              <Button type="submit" variant="primary" size="sm">
                Ingest &amp; Verify Frame
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  session.reset();
                  setSessionStatus(session.getStatus());
                  setNoticeType('info');
                  setManualNotice('Session buffer reset.');
                }}
              >
                Reset Buffer
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
