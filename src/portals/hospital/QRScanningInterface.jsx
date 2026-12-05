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
import { createReassemblySession, extractMlo1Frames } from '../../qr/qrScannerEngine.js';
import { decodeQrFromVideoFrame } from '../../qr/qrImageDecoder.js';

export default function QRScanningInterface({ onNavigate }) {
  const [inputMode, setInputMode] = useState('camera'); // 'camera' or 'manual'
  const [cameraPermissionDenied, setCameraPermissionDenied] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [lastScanFeedback, setLastScanFeedback] = useState('Align MLO1 QR code inside target reticle...');

  const videoRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const streamRef = useRef(null);

  // Manual Frame Paste & shared reassembly session state
  const [manualText, setManualText] = useState('');
  const [session] = useState(() => createReassemblySession());
  const [sessionStatus, setSessionStatus] = useState(() => session.getStatus());
  const [manualNotice, setManualNotice] = useState('');
  const [noticeType, setNoticeType] = useState('info'); // 'info' | 'success' | 'error'

  const stopCameraTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (inputMode !== 'camera') {
      stopCameraTracks();
      return;
    }

    let cancelled = false;

    async function startCamera() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraPermissionDenied(true);
        return;
      }

      let activeStream = null;
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        });
      } catch (_) {
        // Fallback for webcams that reject HD/facingMode constraints
        try {
          activeStream = await navigator.mediaDevices.getUserMedia({ video: true });
        } catch (err) {
          if (!cancelled) {
            setCameraPermissionDenied(true);
            setCameraActive(false);
          }
          return;
        }
      }

      if (cancelled) {
        activeStream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = activeStream;
      setCameraPermissionDenied(false);
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = activeStream;
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopCameraTracks();
    };
  }, [inputMode]);

  // Continuous jsQR decoding loop on offscreen canvas (150ms interval; no BarcodeDetector dependency)
  useEffect(() => {
    if (!cameraActive || inputMode !== 'camera') return;

    if (!offscreenCanvasRef.current && typeof document !== 'undefined') {
      offscreenCanvasRef.current = document.createElement('canvas');
    }

    let finished = false;
    const scanTimer = setInterval(() => {
      if (finished || !videoRef.current || !offscreenCanvasRef.current) return;

      const decodedText = decodeQrFromVideoFrame(videoRef.current, offscreenCanvasRef.current);
      if (!decodedText) return;

      const frames = extractMlo1Frames(decodedText);
      if (frames.length === 0) return;

      for (const frameLine of frames) {
        const res = session.ingestFrame(frameLine);
        const status = session.getStatus();
        setSessionStatus(status);

        if (res.status === 'COMPLETE' && res.envelope) {
          finished = true;
          clearInterval(scanTimer);
          setLastScanFeedback(
            `Reassembly Complete (${status.receivedCount}/${status.totalFrames} frames)! Transitioning to verification...`
          );
          stopCameraTracks();
          setTimeout(() => {
            if (onNavigate) {
              onNavigate('verify', { envelope: res.envelope, progress: status });
            }
          }, 300);
          return;
        } else if (res.status === 'BUFFERING') {
          setLastScanFeedback(
            `Captured Frame ${res.seq}/${res.total} (Missing: ${status.missingFrames.join(', ') || 'None'})`
          );
        } else if (res.status === 'CORRUPTED' || res.status === 'INVALID') {
          setLastScanFeedback(`Frame ignored (${res.error})`);
        }
      }
    }, 150);

    return () => clearInterval(scanTimer);
  }, [cameraActive, inputMode, session, onNavigate]);

  const handleResetScan = () => {
    session.reset();
    setSessionStatus(session.getStatus());
    setManualNotice('');
    setLastScanFeedback('Align MLO1 QR code inside target reticle...');
    setCameraPermissionDenied(false);
    setInputMode('camera');
  };

  const handleIngestManualFrame = (e) => {
    e.preventDefault();
    const raw = manualText.trim();
    if (!raw) return;

    const lines = extractMlo1Frames(raw);
    if (lines.length === 0) return;

    if (lines.length > 1) {
      session.reset();
    }

    let lastResult = null;
    let duplicateCount = 0;
    let errorMsg = '';

    for (const line of lines) {
      let res = session.ingestFrame(line);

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
          onNavigate('verify', { envelope: lastResult.envelope, progress: updatedStatus });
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
            Scan live webcam QR frames (jsQR offline engine) or paste serialized MLO1 frames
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
                  Unable to open a local camera stream on this workstation. Use Multi-File Image Upload or Manual MLO1 Paste.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  icon={Upload}
                  onClick={() => onNavigate && onNavigate('upload')}
                >
                  Upload QR Image Files (.png, .jpg)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={Terminal}
                  onClick={() => setInputMode('manual')}
                >
                  Paste Raw MLO1 Frames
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
                    <span>{cameraActive ? 'jsQR Live Scanner (HD)' : 'Initializing Camera...'}</span>
                  </Badge>
                  <Badge variant={sessionStatus.isComplete ? 'success' : 'urgent'} size="sm">
                    {`Captured ${sessionStatus.receivedCount} / ${sessionStatus.totalFrames || '?'}`}
                  </Badge>
                </div>

                <div className="absolute bottom-4 inset-x-4 text-center z-30">
                  <div className="inline-block bg-black/80 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-xs font-mono border border-white/10">
                    {lastScanFeedback}
                  </div>
                </div>
              </div>

              {/* Live Frame Progress Tracker */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-card space-y-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-700">
                  <span>
                    {sessionStatus.activeRefId
                      ? `Referral #${sessionStatus.activeRefId}: Captured [${sessionStatus.receivedFrames.join(', ')}] of ${sessionStatus.totalFrames}`
                      : 'Awaiting first MLO1 QR frame...'}
                  </span>
                  <span className="font-mono text-medteal-700">{sessionStatus.percentComplete}%</span>
                </div>
                {sessionStatus.totalFrames > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: sessionStatus.totalFrames }, (_, idx) => idx + 1).map((seq) => {
                      const captured = sessionStatus.receivedFrames.includes(seq);
                      return (
                        <span
                          key={seq}
                          className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                            captured
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                              : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                        >
                          #{seq}
                        </span>
                      );
                    })}
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  <Button variant="outline" size="sm" icon={RefreshCw} onClick={handleResetScan}>
                    Reset Scanner
                  </Button>
                  <Button variant="primary" size="sm" icon={Terminal} onClick={() => setInputMode('manual')}>
                    Switch to Manual Paste
                  </Button>
                </div>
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
