import React, { useState } from 'react';
import { Card } from '../../components/common/Card.jsx';
import { Button, Badge } from '../../components/common/Button.jsx';
import { Upload, CheckCircle2, QrCode, AlertTriangle, RefreshCw, ArrowRight } from '../../components/common/Icons.jsx';
import { createReassemblySession, extractMlo1Frames } from '../../qr/qrScannerEngine.js';
import { decodeQrFromImageFile } from '../../qr/qrImageDecoder.js';

export default function QRImageUpload({ onNavigate }) {
  const [session] = useState(() => createReassemblySession());
  const [sessionStatus, setSessionStatus] = useState(() => session.getStatus());
  const [fileLogs, setFileLogs] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [completedEnvelope, setCompletedEnvelope] = useState(null);

  const handleFileChange = async (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    // Reset input value so picking additional frames one-by-one appends cleanly
    e.target.value = '';
    if (selectedFiles.length === 0) return;

    setIsProcessing(true);
    setErrorMessage('');
    setStatusMessage(`Decoding ${selectedFiles.length} barcode image file(s) offline with jsQR...`);

    const newLogs = [];
    let latestCompleteEnvelope = null;

    for (const file of selectedFiles) {
      try {
        const decodedText = await decodeQrFromImageFile(file);
        if (!decodedText) {
          newLogs.push({ fileName: file.name, ok: false, detail: 'No readable QR code found in image' });
          continue;
        }

        const frames = extractMlo1Frames(decodedText);
        if (frames.length === 0) {
          newLogs.push({ fileName: file.name, ok: false, detail: 'QR code does not contain an MLO1 frame' });
          continue;
        }

        for (const frameLine of frames) {
          const res = session.ingestFrame(frameLine);
          if (res.status === 'COMPLETE' && res.envelope) {
            latestCompleteEnvelope = res.envelope;
            newLogs.push({
              fileName: file.name,
              ok: true,
              detail: `All ${res.total} of ${res.total} frames reconstructed!`
            });
          } else if (res.status === 'BUFFERING') {
            newLogs.push({
              fileName: file.name,
              ok: true,
              detail: `Frame ${res.seq}/${res.total} verified (CRC32 OK)`
            });
          } else if (res.status === 'DUPLICATE') {
            newLogs.push({
              fileName: file.name,
              ok: true,
              detail: `Frame ${res.seq}/${res.total} already buffered (duplicate skipped)`
            });
          } else {
            newLogs.push({
              fileName: file.name,
              ok: false,
              detail: res.error || res.status
            });
          }
        }
      } catch (err) {
        newLogs.push({ fileName: file.name, ok: false, detail: err.message });
      }
    }

    const updatedStatus = session.getStatus();
    setSessionStatus(updatedStatus);
    setFileLogs((prev) => [...prev, ...newLogs]);
    setIsProcessing(false);

    if (latestCompleteEnvelope) {
      setCompletedEnvelope(latestCompleteEnvelope);
      setStatusMessage(
        `Reassembly complete! All ${updatedStatus.totalFrames} of ${updatedStatus.totalFrames} MLO1 frames decoded & CRC32 verified.`
      );
      setTimeout(() => {
        if (onNavigate) {
          onNavigate('progress', {
            envelope: latestCompleteEnvelope,
            progress: updatedStatus
          });
        }
      }, 600);
    } else if (updatedStatus.receivedCount > 0) {
      setStatusMessage(
        `Captured ${updatedStatus.receivedCount} of ${updatedStatus.totalFrames} frames for #${updatedStatus.activeRefId}. Upload remaining frame(s): [${updatedStatus.missingFrames.join(', ')}]`
      );
    } else {
      setErrorMessage('None of the uploaded images contained a valid MLO1 QR frame.');
      setStatusMessage('');
    }
  };

  const handleReset = () => {
    session.reset();
    setSessionStatus(session.getStatus());
    setFileLogs([]);
    setStatusMessage('');
    setErrorMessage('');
    setCompletedEnvelope(null);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-base font-bold text-slate-900">Upload Referral Barcode Images</h2>
        <p className="text-xs text-slate-500">
          Select all downloaded QR PNG/JPG/SVG frames at once, or upload frames one-by-one without losing progress
        </p>
      </div>

      <Card
        title="Multi-File Image Ingestion (Offline jsQR Engine)"
        icon={Upload}
        action={
          fileLogs.length > 0 && (
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={handleReset}>
              Reset Session
            </Button>
          )
        }
      >
        <div className="space-y-4">
          <label className="border-2 border-dashed border-slate-300 hover:border-medteal-600 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors bg-slate-50/50 text-center">
            <div className="w-12 h-12 rounded-full bg-medteal-50 text-medteal-700 flex items-center justify-center mb-3">
              <QrCode className="w-6 h-6" />
            </div>
            <span className="text-sm font-semibold text-slate-800">
              Click to select one or multiple QR image files
            </span>
            <span className="text-xs text-slate-400 mt-1">
              Supports multi-select PNG, JPG, JPEG, WebP, and SVG frames
            </span>
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {isProcessing && (
            <div className="p-3 bg-medteal-50 border border-medteal-200 rounded-md text-xs text-medteal-900 flex items-center justify-center space-x-2">
              <svg className="animate-spin h-4 w-4 text-medteal-700" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              <span>{statusMessage}</span>
            </div>
          )}

          {!isProcessing && errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!isProcessing && statusMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900 flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{statusMessage}</span>
              </div>
              {completedEnvelope && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ArrowRight}
                  iconPosition="right"
                  onClick={() =>
                    onNavigate &&
                    onNavigate('progress', { envelope: completedEnvelope, progress: sessionStatus })
                  }
                >
                  Open Reconstruction
                </Button>
              )}
            </div>
          )}

          {sessionStatus.totalFrames > 0 && (
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>
                  Referral #{sessionStatus.activeRefId}: {sessionStatus.receivedCount} of {sessionStatus.totalFrames} frames captured
                </span>
                <span className="font-mono text-medteal-700">{sessionStatus.percentComplete}%</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: sessionStatus.totalFrames }, (_, idx) => idx + 1).map((seq) => {
                  const captured = sessionStatus.receivedFrames.includes(seq);
                  return (
                    <span
                      key={seq}
                      className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                        captured
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                          : 'bg-white text-slate-400 border-slate-200'
                      }`}
                    >
                      #{seq}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {fileLogs.length > 0 && (
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs border-t border-slate-100 pt-3">
              {fileLogs.map((entry, idx) => (
                <div
                  key={`${entry.fileName}-${idx}`}
                  className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200"
                >
                  <span className="font-mono text-[11px] text-slate-700 truncate max-w-[220px]">{entry.fileName}</span>
                  <Badge variant={entry.ok ? 'success' : 'danger'} size="sm">
                    {entry.detail}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
