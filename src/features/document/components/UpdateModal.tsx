import React, { useState, useEffect, useCallback, useId } from 'react';
import {
  X,
  RefreshCw,
  ArrowUpCircle,
  DownloadCloud,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import {
  checkForAppUpdate,
  downloadAndInstallUpdate,
  relaunchApp,
  AppUpdateInfo,
} from '@/services/updaterService';
import { isTauriEnvironment } from '@/services/tauriBridge';
import { openUrl } from '@tauri-apps/plugin-opener';
import { NativeDialog } from '@/components/ui/NativeDialog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type UpdateState = 'checking' | 'available' | 'downloading' | 'ready' | 'up_to_date' | 'error';

const CURRENT_VERSION = __APP_VERSION__;
const RELEASES_URL = 'https://github.com/jati251/cekcok-draw/releases';

const getPlatformLabel = (): string => {
  if (typeof navigator === 'undefined') return 'Desktop';
  const ua = navigator.userAgent;
  if (/Mac/i.test(ua)) return 'macOS';
  if (/Win/i.test(ua)) return 'Windows';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Desktop';
};

export const UpdateModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const titleId = useId();
  const [status, setStatus] = useState<UpdateState>('checking');
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [downloadProgress, setDownloadProgress] = useState({ downloaded: 0, total: 0 });

  const fetchUpdateStatus = useCallback((isCancelled?: () => boolean) => {
    checkForAppUpdate(CURRENT_VERSION)
      .then((info) => {
        if (isCancelled?.()) return;
        setUpdateInfo(info);
        setStatus(info.available ? 'available' : 'up_to_date');
      })
      .catch((err) => {
        if (isCancelled?.()) return;
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(
          msg.includes('404') || msg.includes('NoSuchKey') || msg.includes('not found')
            ? 'No update manifest has been published to the release server yet.'
            : msg
        );
        setStatus('error');
      });
  }, []);

  const handleManualRecheck = () => {
    setStatus('checking');
    setErrorMessage('');
    fetchUpdateStatus();
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetchUpdateStatus(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [isOpen, fetchUpdateStatus]);

  const handleStartDownload = async () => {
    setStatus('downloading');
    try {
      await downloadAndInstallUpdate((downloaded, total) => {
        setDownloadProgress({ downloaded, total });
      });
      setStatus('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error downloading update package.');
      setStatus('error');
    }
  };

  const handleOpenReleases = () => {
    if (isTauriEnvironment()) {
      openUrl(RELEASES_URL).catch(() => window.open(RELEASES_URL, '_blank'));
    } else {
      window.open(RELEASES_URL, '_blank');
    }
  };

  const percent =
    downloadProgress.total > 0
      ? Math.min(100, Math.round((downloadProgress.downloaded / downloadProgress.total) * 100))
      : 0;
  const downloadedMb = (downloadProgress.downloaded / (1024 * 1024)).toFixed(1);
  const totalMb = (downloadProgress.total / (1024 * 1024)).toFixed(1);

  return (
    <NativeDialog isOpen={isOpen} onClose={onClose} labelledBy={titleId}>
      <div className="bg-ps-panel border border-ps-border rounded-lg shadow-studio w-[420px] max-w-[94vw] overflow-hidden text-ps-text flex flex-col">
        <div className="h-10 px-4 bg-ps-header border-b border-ps-border flex items-center justify-between">
          <h1 id={titleId} className="flex items-center gap-2 text-[12px] font-semibold">
            <ArrowUpCircle size={14} className="text-ps-active" />
            <span>Software Update</span>
          </h1>
          <button
            type="button"
            aria-label="Close update dialog"
            onClick={onClose}
            className="text-ps-muted hover:text-ps-text p-1 rounded hover:bg-ps-hover transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center text-center space-y-4">
          {status === 'checking' && (
            <div className="py-5 flex flex-col items-center gap-2.5">
              <RefreshCw size={28} className="text-ps-active animate-spin" />
              <div className="text-[13px] font-medium">Checking for updates…</div>
              <div className="text-[11px] text-ps-muted font-mono">Current: v{CURRENT_VERSION}</div>
            </div>
          )}

          {status === 'up_to_date' && (
            <div className="py-2 flex flex-col items-center gap-3 w-full">
              <CheckCircle2 size={32} className="text-emerald-500" />
              <div>
                <div className="text-[13px] font-semibold">CekcokDraw is up to date</div>
                <div className="text-[11px] text-ps-muted mt-0.5">
                  v{CURRENT_VERSION} is the latest available version.
                </div>
              </div>
              <div className="w-full bg-ps-surface border border-ps-border rounded-[5px] p-2.5 text-left text-[11px] space-y-1">
                <div className="flex justify-between text-ps-muted">
                  <span>Version</span>
                  <span className="text-ps-text font-mono">v{CURRENT_VERSION}</span>
                </div>
                <div className="flex justify-between text-ps-muted">
                  <span>Platform</span>
                  <span className="text-ps-text">{getPlatformLabel()}</span>
                </div>
                <div className="flex justify-between text-ps-muted">
                  <span>Channel</span>
                  <span className="text-emerald-500 font-medium">Stable</span>
                </div>
              </div>
              <div className="flex gap-2 w-full pt-1">
                <button
                  type="button"
                  onClick={handleManualRecheck}
                  className="flex-1 h-8 bg-ps-surface hover:bg-ps-hover border border-ps-border rounded-[5px] text-[12px] font-medium flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={12} />
                  <span>Check Again</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-8 bg-ps-active hover:bg-ps-active-hover text-white rounded-[5px] text-[12px] font-medium"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {status === 'available' && updateInfo && (
            <div className="py-1 flex flex-col items-center gap-3 w-full">
              <DownloadCloud size={30} className="text-ps-active" />
              <div>
                <div className="text-[13px] font-semibold">Update Available</div>
                <div className="text-[11px] text-ps-muted mt-0.5">
                  CekcokDraw v{updateInfo.version} is ready to install.
                </div>
              </div>
              <div className="w-full bg-ps-surface border border-ps-border rounded-[5px] p-2.5 text-[11px] flex items-center justify-between">
                <div className="text-left">
                  <div className="text-[10px] uppercase text-ps-muted">Current</div>
                  <div className="font-mono">v{CURRENT_VERSION}</div>
                </div>
                <ArrowRight size={14} className="text-ps-active" />
                <div className="text-right">
                  <div className="text-[10px] uppercase text-emerald-500 font-semibold">New</div>
                  <div className="font-mono text-emerald-500 font-medium">
                    v{updateInfo.version}
                  </div>
                </div>
              </div>
              {updateInfo.body && (
                <div className="w-full bg-ps-surface border border-ps-border rounded-[5px] p-2.5 text-[11px] text-ps-muted max-h-28 overflow-y-auto whitespace-pre-wrap text-left">
                  {updateInfo.body}
                </div>
              )}
              <div className="flex gap-2 w-full">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-8 border border-ps-border bg-ps-surface hover:bg-ps-hover rounded-[5px] text-[12px] font-medium"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartDownload()}
                  className="flex-1 h-8 bg-ps-active hover:bg-ps-active-hover text-white rounded-[5px] text-[12px] font-medium"
                >
                  Install Update
                </button>
              </div>
            </div>
          )}

          {status === 'downloading' && (
            <div className="py-4 flex flex-col items-center gap-3 w-full">
              <DownloadCloud size={28} className="text-ps-active animate-pulse" />
              <div className="w-full space-y-1.5">
                <div className="flex justify-between text-[11px] font-medium">
                  <span>Downloading update…</span>
                  <span className="font-mono text-ps-active">{percent}%</span>
                </div>
                <div className="w-full h-1.5 bg-ps-surface rounded-full overflow-hidden border border-ps-border">
                  <div
                    className="h-full bg-ps-active transition-all duration-150"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-ps-muted font-mono">
                  <span>
                    {downloadedMb} / {totalMb} MB
                  </span>
                  <span>Verifying signature</span>
                </div>
              </div>
            </div>
          )}

          {status === 'ready' && (
            <div className="py-3 flex flex-col items-center gap-3 w-full">
              <ShieldCheck size={32} className="text-emerald-500" />
              <div>
                <div className="text-[13px] font-semibold">Ready to Restart</div>
                <div className="text-[11px] text-ps-muted mt-0.5">
                  Update downloaded and verified.
                </div>
              </div>
              <button
                type="button"
                onClick={() => void relaunchApp()}
                className="w-full h-8 bg-emerald-600 hover:bg-emerald-500 text-white rounded-[5px] text-[12px] font-medium"
              >
                Restart & Apply Update
              </button>
            </div>
          )}

          {status === 'error' && (
            <div className="py-2 flex flex-col items-center gap-3 w-full">
              <AlertCircle size={28} className="text-amber-500" />
              <div className="w-full bg-ps-surface border border-ps-border rounded-[5px] p-2.5 text-[11px] text-ps-muted text-left font-mono max-h-24 overflow-y-auto">
                {errorMessage}
              </div>
              <div className="flex gap-2 w-full">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-8 border border-ps-border bg-ps-surface hover:bg-ps-hover rounded-[5px] text-[12px] font-medium"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleOpenReleases}
                  className="flex-1 h-8 bg-ps-surface hover:bg-ps-hover border border-ps-border rounded-[5px] text-[12px] font-medium flex items-center justify-center gap-1.5"
                >
                  <ExternalLink size={12} />
                  <span>Releases</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </NativeDialog>
  );
};
