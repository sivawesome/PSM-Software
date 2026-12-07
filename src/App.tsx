import { useCallback, useEffect, useState } from 'react';
import {
  FilePlus2,
  History,
  LogOut,
  Mic,
  MicOff,
  MonitorDown,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  UserCircle2,
  Wifi,
} from 'lucide-react';
import type {
  AppConfig,
  AppView,
  ConnectionInterface,
  OutputMode,
  ReceiptDraft,
  ReceiptRecord,
  StandardPaperSize,
  ThermalWidthMm,
  ValidationErrors,
} from './types/receipt';
import { DEFAULT_CONFIG, REFERENCE_RECEIPT_DRAFT, SEED_HISTORY } from './utils/defaults';
import {
  buildPrintPageCss,
  formatTodayDmy,
  getPaperDimensionsMm,
  parseAmountValue,
  validateConfig,
  validateReceiptDraft,
} from './utils/receiptFormat';
import { buildEscPosBytes } from './utils/escpos';
import type { VoiceCommandResult } from './utils/voiceParser';
import { getDesktopBridge, type DesktopPrinterEntry } from './utils/windowsInstaller';
import { useAuth } from './hooks/useAuth';
import { usePrinterDevice } from './hooks/usePrinterDevice';
import { useVoiceCommands } from './hooks/useVoiceCommands';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { LoginView } from './components/LoginView';
import { SetupView } from './components/SetupView';
import { ReceiptWorkspace } from './components/ReceiptWorkspace';
import { HistoryView } from './components/HistoryView';
import { DevicesView } from './components/DevicesView';
import { ReceiptPreview } from './components/ReceiptPreview';
import { OfflineIndicator } from './components/PWAInstallButton';
import { WindowsInstallModal } from './components/WindowsInstallModal';

const STORAGE_CONFIG_KEY = 'automystics_config_v2';
const LEGACY_CONFIG_KEY = 'mudraprint_config_v1';
const STORAGE_HISTORY_KEY = 'automystics_history_v1';
const LEGACY_HISTORY_KEY = 'mudraprint_history_v1';

function loadStoredConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY) || localStorage.getItem(LEGACY_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      branding: { ...DEFAULT_CONFIG.branding, ...(parsed.branding ?? {}) },
      trust: { ...DEFAULT_CONFIG.trust, ...(parsed.trust ?? {}) },
      paper: {
        ...DEFAULT_CONFIG.paper,
        ...(parsed.paper ?? {}),
        marginsMm: {
          ...DEFAULT_CONFIG.paper.marginsMm,
          ...(parsed.paper?.marginsMm ?? {}),
        },
      },
      layout: { ...DEFAULT_CONFIG.layout, ...(parsed.layout ?? {}) },
      connectivity: { ...DEFAULT_CONFIG.connectivity, ...(parsed.connectivity ?? {}) },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadStoredHistory(): ReceiptRecord[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_HISTORY_KEY) || localStorage.getItem(LEGACY_HISTORY_KEY);
    if (!raw) return SEED_HISTORY;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReceiptRecord[]) : SEED_HISTORY;
  } catch {
    return SEED_HISTORY;
  }
}

function getInitialView(savedConfig: AppConfig): AppView {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'workspace';
    }
  }
  return savedConfig.setupCompleted ? 'workspace' : 'setup';
}

export default function App() {
  const [config, setConfig] = useState<AppConfig>(loadStoredConfig);
  const [activeView, setActiveView] = useState<AppView>(() => getInitialView(loadStoredConfig()));
  const [draft, setDraft] = useState<ReceiptDraft>(REFERENCE_RECEIPT_DRAFT);
  const [history, setHistory] = useState<ReceiptRecord[]>(loadStoredHistory);
  const [setupErrors, setSetupErrors] = useState<ValidationErrors>({});
  const [receiptErrors, setReceiptErrors] = useState<ValidationErrors>({});
  const [actionBanner, setActionBanner] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [desktopPrinters, setDesktopPrinters] = useState<DesktopPrinterEntry[]>([]);

  const desktopBridge = getDesktopBridge();
  const auth = useAuth();
  const isOnline = useOnlineStatus();
  const printer = usePrinterDevice();

  const appName = config.branding.appName.trim() || 'Automystics';
  const appSubtitle = config.branding.appSubtitle.trim() || 'Trust Receipt & Thermal Printer';

  // Keep browser document.title and Electron Windows window title synced with editable Setup App Name
  useEffect(() => {
    const fullTitle = `${appName} — ${appSubtitle}`;
    document.title = fullTitle;
    if (desktopBridge) {
      void desktopBridge.setTitle(fullTitle);
    }
  }, [appName, appSubtitle, desktopBridge]);

  // Discover native Windows Control Panel printers when running inside compiled Electron EXE
  useEffect(() => {
    if (!desktopBridge) return;
    let active = true;
    desktopBridge
      .getPrinters()
      .then((list) => {
        if (!active) return;
        setDesktopPrinters(list);
        const def = list.find((p) => p.isDefault);
        if (def && config.connectivity.printerName === DEFAULT_CONFIG.connectivity.printerName) {
          setConfig((prev) => ({
            ...prev,
            connectivity: { ...prev.connectivity, printerName: def.name },
          }));
        }
      })
      .catch(() => {
        // ignore if desktop IPC unavailable
      });
    return () => {
      active = false;
    };
  }, [desktopBridge]);

  // Persist config & history locally for offline Windows/iOS use
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  // Scroll cleanly to top when switching views
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeView]);

  // Inject dynamic @page print dimensions for exact Windows Print & iOS AirPrint sizing
  useEffect(() => {
    const styleId = 'automystics-dynamic-page-css';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { ${buildPrintPageCss(config.paper)} }`;
  }, [config.paper]);

  const showBanner = useCallback((msg: string) => {
    setActionBanner(msg);
  }, []);

  const logReceiptToHistory = useCallback(
    (entry: ReceiptDraft, activeConfig: AppConfig): ReceiptRecord => {
      const dims = getPaperDimensionsMm(activeConfig.paper);
      const record: ReceiptRecord = {
        ...entry,
        id: `rcpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        amountNumeric: parseAmountValue(entry.amount),
        printedMode: activeConfig.paper.outputMode,
        paperLabel: dims.label,
        copiesPrinted: activeConfig.paper.copies,
        createdAt: new Date().toISOString(),
      };
      setHistory((prev) => [record, ...prev]);

      if (activeConfig.layout.autoIncrementReceiptNo) {
        const currentNumeric = Number.parseInt(entry.receiptNo, 10);
        const nextNo = Number.isFinite(currentNumeric)
          ? Math.max(currentNumeric + 1, activeConfig.nextReceiptNo + 1)
          : activeConfig.nextReceiptNo + 1;
        setConfig((prev) => ({ ...prev, nextReceiptNo: nextNo }));
      }

      return record;
    },
    [],
  );

  const handlePrintReceipt = useCallback(
    async (targetDraft: ReceiptDraft = draft, targetConfig: AppConfig = config) => {
      const errs = validateReceiptDraft(targetDraft);
      setReceiptErrors(errs);
      if (Object.keys(errs).length > 0) {
        setActiveView('workspace');
        return;
      }

      const logged = logReceiptToHistory(targetDraft, targetConfig);

      // 1. Direct Bluetooth / USB ESC/POS stream
      if (
        targetConfig.paper.outputMode === 'thermal' &&
        printer.connectedDevice &&
        (printer.connectedDevice.interfaceType === 'bluetooth' ||
          printer.connectedDevice.interfaceType === 'usb')
      ) {
        const bytes = buildEscPosBytes(targetConfig, targetDraft);
        const res = await printer.sendRawEscPos(bytes);
        if (res.ok) {
          showBanner(
            `Receipt #${logged.receiptNo} for ${logged.donorName} printed via ${printer.connectedDevice.name}. ${res.message}`,
          );
          return;
        }
      }

      // 2. Native Windows Electron silent printer spooler when running as .EXE
      if (desktopBridge) {
        const res = await desktopBridge.printSilent({
          silent: true,
          deviceName: targetConfig.connectivity.printerName,
          copies: targetConfig.paper.copies,
        });
        if (res.ok) {
          showBanner(
            `Receipt #${logged.receiptNo} sent directly to Windows printer "${targetConfig.connectivity.printerName}".`,
          );
          return;
        }
      }

      // 3. Native Windows Print / iOS AirPrint dialog
      showBanner(
        `Receipt #${logged.receiptNo} for ${logged.donorName} logged (${logged.paperLabel}). Opening print dialog...`,
      );
      window.setTimeout(() => {
        window.print();
      }, 80);
    },
    [config, desktopBridge, draft, logReceiptToHistory, printer, showBanner],
  );

  const handleSaveReceiptOnly = useCallback(() => {
    const errs = validateReceiptDraft(draft);
    setReceiptErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const logged = logReceiptToHistory(draft, config);
    showBanner(`Receipt #${logged.receiptNo} for ${logged.donorName} saved to history.`);
  }, [config, draft, logReceiptToHistory, showBanner]);

  const handleNewBlankReceipt = useCallback(() => {
    setDraft({
      receiptNo: String(config.nextReceiptNo),
      receiptDate: formatTodayDmy(),
      donorName: '',
      donorPan: '',
      amount: '',
      paymentMode: 'ICICI',
      remarks: '',
    });
    setReceiptErrors({});
    showBanner(`Prepared new blank receipt #${config.nextReceiptNo}.`);
  }, [config.nextReceiptNo, showBanner]);

  const handleProceedFromSetup = useCallback(() => {
    const errs = validateConfig(config);
    setSetupErrors(errs);
    if (Object.keys(errs).length > 0) {
      return;
    }
    setConfig((prev) => ({ ...prev, setupCompleted: true }));
    setActiveView('workspace');
    showBanner('Setup saved. Ready to generate and print receipts.');
  }, [config, showBanner]);

  const handleResetSetupDefaults = useCallback(() => {
    setConfig({ ...DEFAULT_CONFIG, setupCompleted: config.setupCompleted });
    setSetupErrors({});
    setDraft(REFERENCE_RECEIPT_DRAFT);
    showBanner('Restored default application branding and reference trust receipt settings.');
  }, [config.setupCompleted, showBanner]);

  const handleConnectInterface = useCallback(
    async (iface: ConnectionInterface) => {
      const nextConn = { ...config.connectivity, interfaceType: iface };
      setConfig((prev) => ({ ...prev, connectivity: nextConn }));
      if (iface === 'bluetooth') {
        await printer.connectBluetooth(nextConn);
      } else if (iface === 'usb') {
        await printer.connectUsbOrSerial(nextConn);
      } else if (iface === 'network') {
        await printer.verifyNetworkTarget(nextConn);
      } else {
        await printer.disconnect();
        printer.setStatusMessage(
          'System Print / AirPrint active. Exact @page sizing will be sent to Windows or iOS print dialog.',
        );
      }
    },
    [config.connectivity, printer],
  );

  const handleDownloadEscPos = useCallback(() => {
    const bytes = buildEscPosBytes(config, draft);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${draft.receiptNo || 'draft'}-${config.paper.thermalWidthMm}mm.bin`;
    a.click();
    URL.revokeObjectURL(url);
    showBanner(`Downloaded ESC/POS raw file (${bytes.length} bytes) for thermal spooler.`);
  }, [config, draft, showBanner]);

  const handleToggleOutputMode = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      paper: {
        ...prev.paper,
        outputMode: prev.paper.outputMode === 'standard' ? 'thermal' : 'standard',
      },
    }));
  }, []);

  // Hands-free Voice Command Execution Handler
  const handleVoiceCommand = useCallback(
    (cmd: VoiceCommandResult) => {
      if (cmd.action === 'reset' || cmd.action === 'new') {
        handleNewBlankReceipt();
        return;
      }

      const nextDraft: ReceiptDraft = {
        ...draft,
        donorName: cmd.donorName ?? draft.donorName,
        donorPan: cmd.donorPan ?? draft.donorPan,
        amount: cmd.amount ?? draft.amount,
        paymentMode: cmd.paymentMode ?? draft.paymentMode,
        receiptNo: cmd.receiptNo ?? draft.receiptNo,
      };
      setDraft(nextDraft);
      setReceiptErrors({});

      const nextPaper = {
        ...config.paper,
        outputMode: cmd.outputMode ?? config.paper.outputMode,
        thermalWidthMm: cmd.thermalWidthMm ?? config.paper.thermalWidthMm,
        standardSize: cmd.standardSize ?? config.paper.standardSize,
        copies: cmd.copies ?? config.paper.copies,
      };
      const nextConfig: AppConfig = { ...config, paper: nextPaper };
      if (cmd.outputMode || cmd.thermalWidthMm || cmd.standardSize || cmd.copies) {
        setConfig(nextConfig);
      }

      if (cmd.action === 'print') {
        void handlePrintReceipt(nextDraft, nextConfig);
      } else if (cmd.action === 'save') {
        const errs = validateReceiptDraft(nextDraft);
        setReceiptErrors(errs);
        if (Object.keys(errs).length === 0) {
          const logged = logReceiptToHistory(nextDraft, nextConfig);
          showBanner(`Voice saved Receipt #${logged.receiptNo} for ${logged.donorName}.`);
        }
      } else if (cmd.matchedFields.length > 0) {
        setActionBanner('');
      }
    },
    [config, draft, handleNewBlankReceipt, handlePrintReceipt, logReceiptToHistory, showBanner],
  );

  const voice = useVoiceCommands(handleVoiceCommand);

  // Native Windows Desktop Keyboard Shortcuts (only when signed in)
  useEffect(() => {
    if (!auth.user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        void handlePrintReceipt();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeView === 'setup') {
          handleProceedFromSetup();
        } else {
          handleSaveReceiptOnly();
        }
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setActiveView('workspace');
        handleNewBlankReceipt();
      } else if (e.key === 'F2') {
        e.preventDefault();
        setActiveView('workspace');
        if (voice.isListening) {
          voice.stopListening();
        } else {
          voice.startListening();
        }
      } else if (e.key === 'F9') {
        e.preventDefault();
        handleToggleOutputMode();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    auth.user,
    handleNewBlankReceipt,
    handlePrintReceipt,
    handleProceedFromSetup,
    handleSaveReceiptOnly,
    handleToggleOutputMode,
    voice,
  ]);

  // Require verified operator login before exposing Setup, Printing, History, or Devices
  if (!auth.user) {
    return (
      <LoginView
        branding={config.branding}
        organizationName={config.trust.organizationName}
        authStatus={auth.status}
        isLoading={auth.isLoading}
        authError={auth.error}
        onClearError={auth.clearError}
        onSetupFirstAdmin={auth.setupFirstAdmin}
        onLogin={auth.login}
      />
    );
  }

  const handleTopPrimaryAction = () => {
    if (activeView === 'setup') {
      handleProceedFromSetup();
    } else {
      void handlePrintReceipt();
    }
  };

  const navItems: Array<{
    id: AppView;
    label: string;
    mobileLabel: string;
    icon: typeof Printer;
    count?: number;
  }> = [
    {
      id: 'setup',
      label: config.branding.setupNavLabel || 'Setup',
      mobileLabel: config.branding.setupNavLabel || 'Setup',
      icon: SlidersHorizontal,
    },
    {
      id: 'workspace',
      label: config.branding.workspaceNavLabel || 'Receipt & Print',
      mobileLabel: 'Print',
      icon: Printer,
    },
    {
      id: 'history',
      label: config.branding.historyNavLabel || 'History',
      mobileLabel: config.branding.historyNavLabel || 'History',
      icon: History,
      count: history.length,
    },
    {
      id: 'devices',
      label: config.branding.devicesNavLabel || 'Devices',
      mobileLabel: config.branding.devicesNavLabel || 'Devices',
      icon: Wifi,
    },
  ];

  const viewBreadcrumb: Record<AppView, string> = {
    setup: config.branding.setupNavLabel || 'Setup',
    workspace: config.branding.workspaceNavLabel || 'Receipt & Print',
    history: config.branding.historyNavLabel || 'History',
    devices: config.branding.devicesNavLabel || 'Devices',
  };

  const dims = getPaperDimensionsMm(config.paper);
  const printCopiesArray = Array.from({ length: Math.max(1, config.paper.copies) }, (_, i) => i);

  return (
    <>
      {/* Windows 11 Fluent Desktop Application Shell (hidden during native print) */}
      <div className="min-h-screen flex bg-[#F3F4F6] text-slate-900 pb-14 md:pb-0 no-print">
        {/* Desktop Windows NavigationView Left Sidebar */}
        <aside
          aria-label="Desktop navigation rail"
          className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen border-r border-slate-200/90 bg-[#F3F4F6] transition-[width] duration-150 ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
          }`}
        >
          {/* App Identity Title Region */}
          <div className="flex h-14 items-center justify-between gap-2 px-3.5 border-b border-slate-200/80">
            <button
              type="button"
              onClick={() => setActiveView(config.setupCompleted ? 'workspace' : 'setup')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
              title={appName}
            >
              <img src="/icon.svg" alt="" className="h-6 w-6 rounded shrink-0" />
              {!sidebarCollapsed && (
                <span className="font-display text-base font-bold tracking-tight text-slate-900 truncate">
                  {appName}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar navigation' : 'Collapse sidebar navigation'}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors shrink-0 cursor-pointer"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Primary Navigation Items */}
          <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs border border-slate-200/90'
                      : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-red-700' : 'text-slate-500'
                      }`}
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && typeof item.count === 'number' && (
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Quick Output Switch & Desktop Shortcuts */}
            {!sidebarCollapsed && (
              <div className="pt-4 mt-4 border-t border-slate-200/90 space-y-4 px-1">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Output Format (F9)
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-200/70 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          paper: { ...prev.paper, outputMode: 'standard' },
                        }))
                      }
                      className={`rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        config.paper.outputMode === 'standard'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Standard
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          paper: { ...prev.paper, outputMode: 'thermal' },
                        }))
                      }
                      className={`rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        config.paper.outputMode === 'thermal'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Thermal
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Keyboard Shortcuts
                  </div>
                  <dl className="space-y-1 text-[11px] text-slate-600">
                    <div className="flex items-center justify-between">
                      <dt>Print receipt</dt>
                      <dd className="font-mono text-slate-800">Ctrl+P</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt>Save record</dt>
                      <dd className="font-mono text-slate-800">Ctrl+S</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt>New receipt</dt>
                      <dd className="font-mono text-slate-800">Alt+N</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt>Voice mic</dt>
                      <dd className="font-mono text-slate-800">F2</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}
          </nav>

          {/* Bottom Sidebar: Windows .EXE Installer + Operator Profile & Sign Out */}
          <div className="border-t border-slate-200/80 p-2.5 space-y-2">
            <button
              type="button"
              onClick={() => setShowInstallModal(true)}
              title="Install Windows .EXE or iOS App"
              className={`w-full inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer ${
                sidebarCollapsed ? 'px-0' : ''
              }`}
            >
              <MonitorDown className="h-4 w-4 text-red-700 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Install Windows .EXE</span>}
            </button>

            <div className="flex items-center justify-between gap-2 rounded-md bg-white/80 border border-slate-200/80 px-2.5 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <UserCircle2 className="h-4 w-4 text-slate-500 shrink-0" />
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {auth.user.displayName}
                    </div>
                    <div className="text-[10px] text-slate-500 capitalize truncate">
                      {auth.user.role}
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => void auth.logout()}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                {!sidebarCollapsed && <span>Logout</span>}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Windows Application Content Column */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#F8F9FB]">
          {/* Windows Fluent Top Command Bar */}
          <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
            <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
              {/* Left: Mobile Brand or Desktop Contextual Breadcrumb */}
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/icon.svg" alt="" className="h-5 w-5 rounded md:hidden shrink-0" />
                <span className="font-display text-base font-bold tracking-tight text-slate-900 md:hidden truncate">
                  {appName}
                </span>
                <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 min-w-0">
                  <span className="font-semibold text-slate-800 whitespace-nowrap">{appName}</span>
                  <span aria-hidden="true">/</span>
                  <span className="truncate font-medium text-slate-600">
                    {viewBreadcrumb[activeView]}
                  </span>
                </div>
              </div>

              {/* Right: Desktop Fluent Command Ribbon Buttons + Mobile Logout + Primary Action */}
              <div className="flex items-center gap-2 shrink-0">
                {activeView === 'workspace' && (
                  <div className="hidden lg:flex items-center gap-1.5 mr-1 pr-2 border-r border-slate-200">
                    <button
                      type="button"
                      onClick={handleNewBlankReceipt}
                      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FilePlus2 className="h-3.5 w-3.5 text-slate-500" />
                      <span>New</span>
                    </button>
                    <button
                      type="button"
                      onClick={voice.isListening ? voice.stopListening : voice.startListening}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        voice.isListening
                          ? 'bg-red-50 text-red-800'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {voice.isListening ? (
                        <MicOff className="h-3.5 w-3.5 text-red-700" />
                      ) : (
                        <Mic className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      <span>{voice.isListening ? 'Stop Voice' : 'Voice (F2)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleOutputMode}
                      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                      <span>
                        {config.paper.outputMode === 'thermal' ? 'To Standard' : 'To Thermal'}
                      </span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void auth.logout()}
                  aria-label="Logout"
                  className="md:hidden inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>

                <button
                  type="button"
                  onClick={handleTopPrimaryAction}
                  className="inline-flex items-center gap-2 rounded-md bg-red-700 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 hidden sm:inline" />
                  <span>
                    {activeView === 'setup'
                      ? 'Proceed to Print'
                      : config.branding.printButtonLabel || 'Print Receipt'}
                  </span>
                </button>
              </div>
            </div>
          </header>

          {/* Active Screen Viewport */}
          <main className="flex-1">
            {activeView === 'setup' && (
              <SetupView
                config={config}
                previewDraft={draft}
                errors={setupErrors}
                currentUser={auth.user}
                onChangeConfig={(next) => {
                  setConfig(next);
                  if (Object.keys(setupErrors).length > 0) {
                    setSetupErrors(validateConfig(next));
                  }
                }}
                onProceed={handleProceedFromSetup}
                onResetDefaults={handleResetSetupDefaults}
                onQuickTestConnect={handleConnectInterface}
                onOpenWindowsInstaller={() => setShowInstallModal(true)}
                onChangePassword={auth.changePassword}
                onListOperators={auth.listOperators}
                onAddOperator={auth.addOperator}
                onRemoveOperator={auth.removeOperator}
                connectionMessage={printer.statusMessage}
                isConnecting={printer.isConnecting}
              />
            )}

            {activeView === 'workspace' && (
              <ReceiptWorkspace
                config={config}
                draft={draft}
                errors={receiptErrors}
                connectedDevice={printer.connectedDevice}
                actionBanner={actionBanner}
                onDismissBanner={() => setActionBanner('')}
                onChangeDraft={(next) => {
                  setDraft(next);
                  if (Object.keys(receiptErrors).length > 0) {
                    setReceiptErrors(validateReceiptDraft(next));
                  }
                }}
                onChangePaperMode={(mode: OutputMode) =>
                  setConfig((prev) => ({ ...prev, paper: { ...prev.paper, outputMode: mode } }))
                }
                onChangeStandardSize={(standardSize: StandardPaperSize) =>
                  setConfig((prev) => ({ ...prev, paper: { ...prev.paper, standardSize } }))
                }
                onChangeThermalWidth={(thermalWidthMm: ThermalWidthMm) =>
                  setConfig((prev) => ({ ...prev, paper: { ...prev.paper, thermalWidthMm } }))
                }
                onChangeCopies={(copies: number) =>
                  setConfig((prev) => ({ ...prev, paper: { ...prev.paper, copies } }))
                }
                onPrint={() => void handlePrintReceipt()}
                onSaveOnly={handleSaveReceiptOnly}
                onNewBlank={handleNewBlankReceipt}
                onDownloadEscPos={handleDownloadEscPos}
                onOpenSetup={() => setActiveView('setup')}
                voice={voice}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                appName={appName}
                records={history}
                currencyPrefix={config.trust.currencyPrefix}
                onLoadRecord={(rec) => {
                  setDraft({
                    receiptNo: rec.receiptNo,
                    receiptDate: rec.receiptDate,
                    donorName: rec.donorName,
                    donorPan: rec.donorPan,
                    amount: rec.amount,
                    paymentMode: rec.paymentMode,
                    remarks: rec.remarks,
                  });
                  setActiveView('workspace');
                  showBanner(`Loaded Receipt #${rec.receiptNo} (${rec.donorName}) into editor.`);
                }}
                onReprintRecord={(rec, mode) => {
                  const loadedDraft: ReceiptDraft = {
                    receiptNo: rec.receiptNo,
                    receiptDate: rec.receiptDate,
                    donorName: rec.donorName,
                    donorPan: rec.donorPan,
                    amount: rec.amount,
                    paymentMode: rec.paymentMode,
                    remarks: rec.remarks,
                  };
                  const reprintConfig: AppConfig = {
                    ...config,
                    paper: { ...config.paper, outputMode: mode },
                  };
                  setDraft(loadedDraft);
                  setConfig(reprintConfig);
                  setActiveView('workspace');
                  void handlePrintReceipt(loadedDraft, reprintConfig);
                }}
                onDeleteRecord={(id) => {
                  setHistory((prev) => prev.filter((item) => item.id !== id));
                }}
                onCreateNew={() => {
                  handleNewBlankReceipt();
                  setActiveView('workspace');
                }}
              />
            )}

            {activeView === 'devices' && (
              <DevicesView
                appName={appName}
                config={config}
                draft={draft}
                connectedDevice={printer.connectedDevice}
                desktopPrinters={desktopPrinters}
                isElectronDesktop={Boolean(desktopBridge)}
                statusMessage={printer.statusMessage}
                isConnecting={printer.isConnecting}
                onSelectInterface={(iface) =>
                  setConfig((prev) => ({
                    ...prev,
                    connectivity: { ...prev.connectivity, interfaceType: iface },
                  }))
                }
                onSelectDesktopPrinter={(printerName) =>
                  setConfig((prev) => ({
                    ...prev,
                    connectivity: { ...prev.connectivity, printerName },
                  }))
                }
                onConnect={handleConnectInterface}
                onDisconnect={printer.disconnect}
                onPrintTest={() => void handlePrintReceipt()}
                onDownloadEscPos={handleDownloadEscPos}
                onOpenWindowsInstaller={() => setShowInstallModal(true)}
              />
            )}
          </main>

          {/* Clean Desktop Operational Footer Bar (real configured state only) */}
          <footer className="hidden md:flex items-center justify-between gap-4 h-8 px-5 border-t border-slate-200/90 bg-[#F3F4F6] text-[11px] text-slate-600 tabular-nums">
            <div className="truncate">
              Operator: {auth.user.displayName} · Printer:{' '}
              {printer.connectedDevice ? printer.connectedDevice.name : config.connectivity.printerName}{' '}
              · {dims.label} · {config.connectivity.interfaceType.toUpperCase()}
            </div>
            <div className="shrink-0">
              Next Receipt #{config.nextReceiptNo} · {config.paper.copies}{' '}
              {config.paper.copies === 1 ? 'copy' : 'copies'} · {isOnline ? 'Ready' : 'Offline Mode'}
            </div>
          </footer>
        </div>

        {/* Mobile / iOS Bottom Tab Bar (<= 15% aggregate sticky height on 844px iPhone viewport) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md"
        >
          <div className="grid grid-cols-4 h-14">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
                    isActive ? 'text-red-700 font-semibold' : 'text-slate-500'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[11px] leading-none truncate max-w-[74px]">
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <OfflineIndicator />
      </div>

      {/* Unified Windows .EXE & iOS Installer Dialog */}
      <WindowsInstallModal
        appName={appName}
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        onDownloadedBat={() => {
          showBanner(
            `Downloaded Windows shortcut installer for ${appName}. Double-click it on Windows to create Desktop & Start Menu shortcuts.`,
          );
        }}
      />

      {/* Dedicated Native Print Surface (Windows Print Spooler, Electron Silent Print & iOS AirPrint) */}
      <div className="hidden print-only-root">
        {printCopiesArray.map((copyIdx) => (
          <div key={copyIdx} className={copyIdx > 0 ? 'break-before-page pt-2' : ''}>
            <ReceiptPreview
              config={config}
              receipt={draft}
              copyLabel={config.layout.showDuplicateCopy ? 'DONOR COPY' : undefined}
            />
            {config.layout.showDuplicateCopy && (
              <div className="mt-6 border-t border-dashed border-black pt-6">
                <ReceiptPreview config={config} receipt={draft} copyLabel="OFFICE COPY" />
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
