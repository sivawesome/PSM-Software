import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
  appName?: string;
}

export function PWAInstallButton({ compact = false, appName = 'Automystics' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className={`inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs font-medium' : 'px-4 py-2 text-sm font-medium'
        }`}
      >
        {isIOS ? <Smartphone className="h-4 w-4 text-slate-600" /> : <Download className="h-4 w-4 text-slate-600" />}
        <span>{isIOS ? 'Install on iOS' : isInstallable ? 'Install App' : 'Install Windows / iOS App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-install-title" className="text-lg font-semibold text-slate-900">
                  Install {appName} on Windows or iOS
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Run offline as a standalone desktop or home-screen receipt printer app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-slate-700">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-semibold text-slate-900">iPhone &amp; iPad (Safari)</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                  <li>
                    Tap the <span className="inline-flex items-center gap-0.5 font-semibold text-slate-800"><Share className="h-3 w-3" /> Share</span> button in Safari.
                  </li>
                  <li>Scroll down and tap <strong className="text-slate-800">Add to Home Screen</strong>.</li>
                  <li>Launch from your home screen for AirPrint &amp; Bluetooth printing.</li>
                </ol>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-semibold text-slate-900">Windows (Edge or Chrome)</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                  <li>Click the <strong className="text-slate-800">Install App</strong> icon in the browser address bar.</li>
                  <li>Pin {appName} to your Windows taskbar for direct USB/Serial &amp; thermal printing.</li>
                </ol>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-sm no-print"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-700" />
      <span>Offline mode — Local setup, receipt printing, and history remain available.</span>
    </div>
  );
}
