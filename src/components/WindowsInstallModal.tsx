import { Download, FolderCog, MonitorDown, Share, Smartphone, Terminal, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { buildWindowsQuickInstallerBat, slugifyAppName } from '../utils/windowsInstaller';

interface WindowsInstallModalProps {
  appName: string;
  isOpen: boolean;
  onClose: () => void;
  onDownloadedBat?: () => void;
}

export function WindowsInstallModal({
  appName,
  isOpen,
  onClose,
  onDownloadedBat,
}: WindowsInstallModalProps) {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (!isOpen) return null;

  const displayTitle = appName.trim() || 'Automystics';
  const safeSlug = slugifyAppName(displayTitle);

  const handleDownloadQuickBat = () => {
    const appUrl =
      typeof window !== 'undefined'
        ? window.location.origin + window.location.pathname
        : 'http://localhost:3000';
    const batContent = buildWindowsQuickInstallerBat(appUrl, displayTitle);
    const blob = new Blob([batContent], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Install-${safeSlug}-Windows.bat`;
    a.click();
    URL.revokeObjectURL(url);
    onDownloadedBat?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="win-installer-modal-title"
    >
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Windows Fluent Dialog Title Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-[#F3F4F6] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="" className="h-5 w-5 rounded" />
            <h2 id="win-installer-modal-title" className="text-sm font-semibold text-slate-900">
              Install {displayTitle} on Windows Laptop or iOS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close installer dialog"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/80 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* Option 1: Direct Windows Desktop App Install */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <MonitorDown className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    1. Instant Windows Desktop App (Fastest)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    Installs directly into Windows Start Menu and Taskbar as a standalone desktop
                    window with offline support—no build step required.
                  </p>
                </div>
              </div>
              {isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install Now</span>
                </button>
              ) : (
                <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                  {isInstalled ? 'Already installed' : 'Use Edge / Chrome address bar icon'}
                </span>
              )}
            </div>
          </div>

          {/* Option 2: Download 1-Click Windows Shortcut Installer (.bat) */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Terminal className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    2. Download Windows Shortcut Installer (.BAT)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    Double-click this file on your Windows 10/11 laptop to create Desktop &amp;
                    Start Menu shortcuts launching {displayTitle} in a standalone Windows window.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadQuickBat}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Installer (.bat)</span>
              </button>
            </div>
          </div>

          {/* Option 3: Build Offline Standalone Windows .EXE Installer (Electron + NSIS) */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <FolderCog className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  3. Build Native Offline Windows Setup EXE (Electron + NSIS)
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Includes offline Electron desktop packaging (<code className="font-mono text-slate-800">electron/main.cjs</code>,{' '}
                  <code className="font-mono text-slate-800">electron-builder.json</code>, and{' '}
                  <code className="font-mono text-slate-800">build-windows-exe.bat</code>) with
                  local operator login/logout, Windows Control Panel printer discovery, and silent
                  thermal printing.
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-600">
                  <li>Download/export the project ZIP to your Windows laptop and extract it.</li>
                  <li>Install Node.js LTS from <span className="font-mono text-slate-800">nodejs.org</span>.</li>
                  <li>
                    Double-click <strong className="font-mono text-slate-900">build-windows-exe.bat</strong> to
                    compile your offline Windows Setup <span className="font-mono text-slate-800">.exe</span> installer and portable <span className="font-mono text-slate-800">.exe</span> inside <span className="font-mono text-slate-800">dist-win\</span>.
                  </li>
                </ol>
              </div>
            </div>
          </div>

          {/* Option 4: iPhone / iPad iOS Safari */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-start gap-3">
              <Smartphone className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  iPhone &amp; iPad (iOS Home Screen App)
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Open this URL in Safari, tap{' '}
                  <span className="inline-flex items-center gap-0.5 font-semibold text-slate-800">
                    <Share className="h-3 w-3" /> Share
                  </span>
                  , then choose <strong className="text-slate-900">Add to Home Screen</strong> for
                  full-screen AirPrint and Bluetooth thermal printing.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-[#F3F4F6] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
