import { useMemo } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Download,
  Monitor,
  MonitorDown,
  Printer,
  Smartphone,
  Unplug,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  AppConfig,
  ConnectedDeviceInfo,
  ConnectionInterface,
  ReceiptDraft,
} from '../types/receipt';
import { buildEscPosBytes, buildThermalPlainText, formatHexPreview } from '../utils/escpos';
import { detectClientPlatform, getPaperDimensionsMm } from '../utils/receiptFormat';
import type { DesktopPrinterEntry } from '../utils/windowsInstaller';

interface DevicesViewProps {
  appName: string;
  config: AppConfig;
  draft: ReceiptDraft;
  connectedDevice: ConnectedDeviceInfo | null;
  desktopPrinters: DesktopPrinterEntry[];
  isElectronDesktop: boolean;
  statusMessage: string;
  isConnecting: boolean;
  onSelectInterface: (iface: ConnectionInterface) => void;
  onSelectDesktopPrinter: (printerName: string) => void;
  onConnect: (iface: ConnectionInterface) => Promise<void>;
  onDisconnect: () => Promise<void>;
  onPrintTest: () => void;
  onDownloadEscPos: () => void;
  onOpenWindowsInstaller: () => void;
}

export function DevicesView({
  appName,
  config,
  draft,
  connectedDevice,
  desktopPrinters,
  isElectronDesktop,
  statusMessage,
  isConnecting,
  onSelectInterface,
  onSelectDesktopPrinter,
  onConnect,
  onDisconnect,
  onPrintTest,
  onDownloadEscPos,
  onOpenWindowsInstaller,
}: DevicesViewProps) {
  const platform = detectClientPlatform();
  const dims = getPaperDimensionsMm(config.paper);

  const escPosBytes = useMemo(() => buildEscPosBytes(config, draft), [config, draft]);
  const hexDump = useMemo(() => formatHexPreview(escPosBytes, 72), [escPosBytes]);
  const thermalText = useMemo(() => buildThermalPlainText(config, draft), [config, draft]);

  const cards: Array<{
    id: ConnectionInterface;
    title: string;
    osSupport: string;
    detail: string;
    actionLabel: string;
    icon: typeof Printer;
  }> = [
    {
      id: 'system',
      title: 'System Print & AirPrint',
      osSupport: 'Windows · iOS · macOS',
      detail: `Native print dialog using ${dims.label} @page CSS dimensions. Preserves crisp Tamil script and red trust header.`,
      actionLabel: 'Activate System Print',
      icon: Printer,
    },
    {
      id: 'bluetooth',
      title: 'Bluetooth BLE Thermal',
      osSupport: 'Windows Edge/Chrome · iOS WebBLE',
      detail: `Direct GATT ESC/POS stream to 58mm / 80mm portable thermal printers (${config.connectivity.bluetoothServiceUuid.slice(0, 8)}...).`,
      actionLabel: 'Pair BLE Printer',
      icon: Bluetooth,
    },
    {
      id: 'usb',
      title: 'USB / Serial ESC/POS',
      osSupport: 'Windows Desktop Chromium',
      detail: `Direct COM/WebUSB thermal output at ${config.connectivity.usbBaudRate} baud (${config.connectivity.encoding}).`,
      actionLabel: 'Connect USB Port',
      icon: Usb,
    },
    {
      id: 'network',
      title: 'Wi-Fi / LAN Network Printer',
      osSupport: 'Windows & iOS Local Network',
      detail: `Configured endpoint ${config.connectivity.networkIp}:${config.connectivity.networkPort} (${config.connectivity.networkProtocol.toUpperCase()}).`,
      actionLabel: 'Verify LAN Endpoint',
      icon: Wifi,
    },
  ];

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-5 sm:py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Hardware &amp; Cross-Platform Dispatch · Current Device:{' '}
            <span className="text-slate-700">
              {isElectronDesktop ? 'Windows Desktop EXE' : platform}
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Printers &amp; Device Connectivity
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Manage Windows USB/Serial, Bluetooth BLE thermal rolls, LAN IP printers, and iOS
            AirPrint output, or download the Windows desktop installer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenWindowsInstaller}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <MonitorDown className="h-4 w-4 text-slate-600" />
            <span>Windows .EXE &amp; Installer</span>
          </button>
          <button
            type="button"
            onClick={onPrintTest}
            className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print Test Receipt</span>
          </button>
        </div>
      </div>

      {/* Native Windows Installed Printers (visible when running inside compiled Electron EXE) */}
      {desktopPrinters.length > 0 && (
        <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Detected Windows Control Panel Printers ({desktopPrinters.length})
              </h2>
              <p className="text-xs text-slate-500">
                Select a local Windows spooler printer for direct silent receipt printing.
              </p>
            </div>
            <select
              aria-label="Select installed Windows printer"
              value={config.connectivity.printerName}
              onChange={(e) => onSelectDesktopPrinter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-red-700 focus:outline-none"
            >
              {desktopPrinters.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.displayName} {p.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Active Connection Summary Bar */}
      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              connectedDevice ? 'text-emerald-600' : 'text-slate-400'
            }`}
          />
          <div>
            <div className="text-sm font-semibold text-slate-900">
              {connectedDevice
                ? `Connected: ${connectedDevice.name}`
                : `Active Profile: ${config.connectivity.printerName}`}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {connectedDevice
                ? `${connectedDevice.interfaceType.toUpperCase()} · ${connectedDevice.detail} · Paired at ${connectedDevice.connectedAt}`
                : `${config.connectivity.interfaceType.toUpperCase()} · ${dims.label} · ${
                    config.paper.autoCut ? 'Auto-Cut Enabled' : 'Manual Tear'
                  }`}
            </div>
            {statusMessage && <p className="mt-1.5 text-xs text-slate-700">{statusMessage}</p>}
          </div>
        </div>

        {connectedDevice && (
          <button
            type="button"
            onClick={onDisconnect}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Unplug className="h-3.5 w-3.5" />
            <span>Disconnect</span>
          </button>
        )}
      </div>

      {/* 4 Connection Interfaces */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const isSelected = config.connectivity.interfaceType === card.id;
          return (
            <div
              key={card.id}
              className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                isSelected ? 'border-red-700 bg-white' : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Icon className={`h-5 w-5 ${isSelected ? 'text-red-700' : 'text-slate-600'}`} />
                  <span className="text-[11px] font-medium text-slate-500">
                    {isSelected ? 'Selected' : card.osSupport}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">{card.title}</h2>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{card.detail}</p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={() => {
                    onSelectInterface(card.id);
                    onConnect(card.id);
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {card.actionLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Split: ESC/POS Diagnostics + Windows/iOS Setup Guide */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ESC/POS Thermal Payload Inspector
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {config.paper.thermalWidthMm}mm roll · {escPosBytes.length} bytes · Init (1B 40) +
                QR (1D 28 6B) + {config.paper.autoCut ? 'Cut (1D 56)' : 'Feed Only'}
              </p>
            </div>
            <button
              type="button"
              onClick={onDownloadEscPos}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .bin Raw File</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Character Grid Preview ({config.paper.thermalWidthMm}mm)
              </h3>
              <pre className="h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-snug text-slate-800 whitespace-pre">
                {thermalText}
              </pre>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Raw ESC/POS Command Bytes (Hex)
              </h3>
              <pre className="h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-200 whitespace-pre-wrap break-all">
                {hexDump}
              </pre>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Windows &amp; iOS Deployment Notes
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Best practices for crisp Tamil script and instant thermal printing across platforms.
            </p>
          </div>

          <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
            <div className="flex gap-3">
              <Monitor className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Windows 10 / 11 Desktop</h3>
                <p className="mt-1">
                  Install {appName} via Edge or Chrome for a standalone window, or run{' '}
                  <code className="font-mono text-slate-800">build-windows-exe.bat</code> to build
                  a native offline Windows <code className="font-mono text-slate-800">.exe</code>{' '}
                  with automatic Windows printer detection and silent thermal printing.
                </p>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 flex gap-3">
              <Smartphone className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">iPhone &amp; iPad (iOS)</h3>
                <p className="mt-1">
                  Add to Home Screen in Safari to run full-screen offline. Use AirPrint for laser
                  or inkjet donation slips, or pair Bluetooth thermal printers over WebBLE / raw
                  ESC/POS `.bin` share sheets.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
