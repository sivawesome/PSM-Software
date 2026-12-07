import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bluetooth,
  Check,
  FileText,
  KeyRound,
  Printer,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  AppConfig,
  AuthUser,
  BorderStyle,
  ConnectionInterface,
  EscPosEncoding,
  NetworkProtocol,
  OutputMode,
  PageOrientation,
  PlatformTarget,
  QrPayloadMode,
  ReceiptDraft,
  StandardPaperSize,
  ThermalDensity,
  ThermalWidthMm,
  ValidationErrors,
} from '../types/receipt';
import { ACCENT_SWATCHES } from '../utils/defaults';
import { detectClientPlatform, getPaperDimensionsMm } from '../utils/receiptFormat';
import { ReceiptPreview } from './ReceiptPreview';

type SetupTab = 'branding' | 'trust' | 'paper' | 'layout' | 'connectivity';

interface SetupViewProps {
  config: AppConfig;
  previewDraft: ReceiptDraft;
  errors: ValidationErrors;
  currentUser: AuthUser;
  onChangeConfig: (next: AppConfig) => void;
  onProceed: () => void;
  onResetDefaults: () => void;
  onQuickTestConnect: (iface: ConnectionInterface) => Promise<void>;
  onOpenWindowsInstaller: () => void;
  onChangePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onListOperators: () => Promise<AuthUser[]>;
  onAddOperator: (
    username: string,
    password: string,
    displayName: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onRemoveOperator: (username: string) => Promise<{ ok: boolean; error?: string }>;
  connectionMessage: string;
  isConnecting: boolean;
}

const INPUT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-700/15 transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1.5';

export function SetupView({
  config,
  previewDraft,
  errors,
  currentUser,
  onChangeConfig,
  onProceed,
  onResetDefaults,
  onQuickTestConnect,
  onOpenWindowsInstaller,
  onChangePassword,
  onListOperators,
  onAddOperator,
  onRemoveOperator,
  connectionMessage,
  isConnecting,
}: SetupViewProps) {
  const [activeTab, setActiveTab] = useState<SetupTab>('branding');
  const [previewOverride, setPreviewOverride] = useState<OutputMode | null>(null);

  // Account password & operator management local state
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMessage, setPwdMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [operators, setOperators] = useState<AuthUser[]>([]);
  const [newOpUser, setNewOpUser] = useState('');
  const [newOpName, setNewOpName] = useState('');
  const [newOpPass, setNewOpPass] = useState('');
  const [opMessage, setOpMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (activeTab === 'branding' && currentUser.role === 'admin') {
      void onListOperators().then(setOperators);
    }
  }, [activeTab, currentUser.role, onListOperators]);

  const detectedPlatform = detectClientPlatform();
  const dims = getPaperDimensionsMm(config.paper);
  const effectivePreviewMode = previewOverride ?? config.paper.outputMode;

  const updateBranding = <K extends keyof AppConfig['branding']>(
    key: K,
    value: AppConfig['branding'][K],
  ) => {
    onChangeConfig({
      ...config,
      branding: { ...config.branding, [key]: value },
    });
  };

  const updateTrust = <K extends keyof AppConfig['trust']>(
    key: K,
    value: AppConfig['trust'][K],
  ) => {
    onChangeConfig({
      ...config,
      trust: { ...config.trust, [key]: value },
    });
  };

  const updatePaper = <K extends keyof AppConfig['paper']>(
    key: K,
    value: AppConfig['paper'][K],
  ) => {
    onChangeConfig({
      ...config,
      paper: { ...config.paper, [key]: value },
    });
  };

  const updateMargin = (side: keyof AppConfig['paper']['marginsMm'], value: number) => {
    onChangeConfig({
      ...config,
      paper: {
        ...config.paper,
        marginsMm: {
          ...config.paper.marginsMm,
          [side]: Math.max(0, Math.min(40, Number.isFinite(value) ? value : 0)),
        },
      },
    });
  };

  const updateLayout = <K extends keyof AppConfig['layout']>(
    key: K,
    value: AppConfig['layout'][K],
  ) => {
    onChangeConfig({
      ...config,
      layout: { ...config.layout, [key]: value },
    });
  };

  const updateConn = <K extends keyof AppConfig['connectivity']>(
    key: K,
    value: AppConfig['connectivity'][K],
  ) => {
    onChangeConfig({
      ...config,
      connectivity: { ...config.connectivity, [key]: value },
    });
  };

  const handleSaveAndProceed = () => {
    if (errors.organizationName || errors.bookNo || errors.regNo) {
      setActiveTab('trust');
    } else if (errors.customWidthMm || errors.customHeightMm || errors.copies) {
      setActiveTab('paper');
    } else if (errors.networkIp || errors.networkPort) {
      setActiveTab('connectivity');
    }
    onProceed();
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPwdMessage(null);
    const res = await onChangePassword(curPwd, newPwd);
    if (res.ok) {
      setCurPwd('');
      setNewPwd('');
      setPwdMessage({ type: 'ok', text: 'Password updated successfully.' });
    } else {
      setPwdMessage({ type: 'err', text: res.error || 'Could not update password.' });
    }
  };

  const handleAddOperatorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setOpMessage(null);
    const res = await onAddOperator(newOpUser, newOpPass, newOpName || newOpUser);
    if (res.ok) {
      setNewOpUser('');
      setNewOpName('');
      setNewOpPass('');
      setOpMessage({ type: 'ok', text: 'Counter operator account added.' });
      setOperators(await onListOperators());
    } else {
      setOpMessage({ type: 'err', text: res.error || 'Could not add operator.' });
    }
  };

  const handleDeleteOperator = async (username: string) => {
    setOpMessage(null);
    const res = await onRemoveOperator(username);
    if (res.ok) {
      setOperators(await onListOperators());
      setOpMessage({ type: 'ok', text: `Removed operator "${username}".` });
    } else {
      setOpMessage({ type: 'err', text: res.error || 'Could not remove operator.' });
    }
  };

  const errorCount = Object.keys(errors).length;

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-5 sm:py-6">
      {/* Page Heading & Quick Context */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pre-Print Configuration · Signed in as{' '}
            <span className="text-slate-800 font-semibold">{currentUser.displayName}</span> ·
            Platform: <span className="text-slate-700">{detectedPlatform}</span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Application, Receipt &amp; Printer Setup
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Customize your application name, labels, operator accounts, trust letterhead, paper
            dimensions, layout style, and printer connections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenWindowsInstaller}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Get Windows .EXE / App</span>
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      {errorCount > 0 && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          Please fix {errorCount} required setting{errorCount > 1 ? 's' : ''} before proceeding:{' '}
          {Object.values(errors).join(' ')}
        </div>
      )}

      {/* Main 2-column Setup Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Structured Setup Tabs */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 sm:px-5 pt-4">
            <div
              role="tablist"
              aria-label="Setup configuration sections"
              className="flex flex-wrap sm:flex-nowrap gap-1 rounded-lg bg-slate-100 p-1 mb-4"
            >
              {(
                [
                  { id: 'branding', label: 'App & Account', icon: Shield },
                  { id: 'trust', label: 'Trust & Labels', icon: FileText },
                  { id: 'paper', label: 'Paper & Output', icon: Printer },
                  { id: 'layout', label: 'Layout', icon: SlidersHorizontal },
                  { id: 'connectivity', label: 'Connectivity', icon: Wifi },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {/* TAB 1: APP BRANDING & OPERATOR ACCOUNTS */}
            {activeTab === 'branding' && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Editable Application Name &amp; UI Text
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Every brand name, button label, and menu title updates across the Windows app
                      and login screen immediately.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="setup-app-name" className={LABEL_CLASS}>
                        Application Name (Sidebar &amp; Window Title)
                      </label>
                      <input
                        id="setup-app-name"
                        type="text"
                        value={config.branding.appName}
                        onChange={(e) => updateBranding('appName', e.target.value)}
                        placeholder="e.g. Automystics"
                        className={`${INPUT_CLASS} font-semibold`}
                      />
                    </div>
                    <div>
                      <label htmlFor="setup-app-subtitle" className={LABEL_CLASS}>
                        Application Subtitle
                      </label>
                      <input
                        id="setup-app-subtitle"
                        type="text"
                        value={config.branding.appSubtitle}
                        onChange={(e) => updateBranding('appSubtitle', e.target.value)}
                        placeholder="Trust Receipt & Thermal Printer"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="setup-login-heading" className={LABEL_CLASS}>
                        Login Screen Title
                      </label>
                      <input
                        id="setup-login-heading"
                        type="text"
                        value={config.branding.loginHeading}
                        onChange={(e) => updateBranding('loginHeading', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="setup-print-btn" className={LABEL_CLASS}>
                        Primary Print Button Text
                      </label>
                      <input
                        id="setup-print-btn"
                        type="text"
                        value={config.branding.printButtonLabel}
                        onChange={(e) => updateBranding('printButtonLabel', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="setup-login-sub" className={LABEL_CLASS}>
                      Login Screen Welcome Subtitle
                    </label>
                    <input
                      id="setup-login-sub"
                      type="text"
                      value={config.branding.loginSubheading}
                      onChange={(e) => updateBranding('loginSubheading', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <label htmlFor="nav-label-setup" className={LABEL_CLASS}>
                        Menu 1 Label
                      </label>
                      <input
                        id="nav-label-setup"
                        type="text"
                        value={config.branding.setupNavLabel}
                        onChange={(e) => updateBranding('setupNavLabel', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="nav-label-work" className={LABEL_CLASS}>
                        Menu 2 Label
                      </label>
                      <input
                        id="nav-label-work"
                        type="text"
                        value={config.branding.workspaceNavLabel}
                        onChange={(e) => updateBranding('workspaceNavLabel', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="nav-label-history" className={LABEL_CLASS}>
                        Menu 3 Label
                      </label>
                      <input
                        id="nav-label-history"
                        type="text"
                        value={config.branding.historyNavLabel}
                        onChange={(e) => updateBranding('historyNavLabel', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="nav-label-devices" className={LABEL_CLASS}>
                        Menu 4 Label
                      </label>
                      <input
                        id="nav-label-devices"
                        type="text"
                        value={config.branding.devicesNavLabel}
                        onChange={(e) => updateBranding('devicesNavLabel', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>

                {/* Change Operator Password */}
                <form
                  onSubmit={handlePasswordSubmit}
                  className="pt-5 border-t border-slate-200 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-slate-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Change Sign-In Password ({currentUser.username})
                    </h3>
                  </div>

                  {pwdMessage && (
                    <div
                      role="status"
                      className={`rounded-md px-3 py-2 text-xs font-medium ${
                        pwdMessage.type === 'ok'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-red-50 text-red-800 border border-red-200'
                      }`}
                    >
                      {pwdMessage.text}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label htmlFor="cur-pwd" className={LABEL_CLASS}>
                        Current Password
                      </label>
                      <input
                        id="cur-pwd"
                        type="password"
                        value={curPwd}
                        onChange={(e) => setCurPwd(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="new-pwd" className={LABEL_CLASS}>
                        New Password (min 6)
                      </label>
                      <input
                        id="new-pwd"
                        type="password"
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer h-[38px]"
                    >
                      Update Password
                    </button>
                  </div>
                </form>

                {/* Admin Counter Operator Management */}
                {currentUser.role === 'admin' && (
                  <div className="pt-5 border-t border-slate-200 space-y-3.5">
                    <div className="flex items-center gap-2">
                      <UserPlus className="h-4 w-4 text-slate-600" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        Counter Operator Accounts
                      </h3>
                    </div>

                    {opMessage && (
                      <div
                        role="status"
                        className={`rounded-md px-3 py-2 text-xs font-medium ${
                          opMessage.type === 'ok'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-red-50 text-red-800 border border-red-200'
                        }`}
                      >
                        {opMessage.text}
                      </div>
                    )}

                    <form
                      onSubmit={handleAddOperatorSubmit}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
                    >
                      <div>
                        <label htmlFor="new-op-user" className={LABEL_CLASS}>
                          Username
                        </label>
                        <input
                          id="new-op-user"
                          type="text"
                          value={newOpUser}
                          onChange={(e) => setNewOpUser(e.target.value)}
                          placeholder="counter1"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label htmlFor="new-op-name" className={LABEL_CLASS}>
                          Display Name
                        </label>
                        <input
                          id="new-op-name"
                          type="text"
                          value={newOpName}
                          onChange={(e) => setNewOpName(e.target.value)}
                          placeholder="Desk 1"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label htmlFor="new-op-pass" className={LABEL_CLASS}>
                          Password
                        </label>
                        <input
                          id="new-op-pass"
                          type="password"
                          value={newOpPass}
                          onChange={(e) => setNewOpPass(e.target.value)}
                          placeholder="min 6 chars"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <button
                        type="submit"
                        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer h-[38px]"
                      >
                        Add Operator
                      </button>
                    </form>

                    {operators.length > 0 && (
                      <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                        {operators.map((op) => (
                          <div
                            key={op.username}
                            className="flex items-center justify-between px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-slate-900">{op.displayName}</span>{' '}
                              <span className="font-mono text-slate-500">({op.username})</span>{' '}
                              <span className="text-slate-500 capitalize">· {op.role}</span>
                            </div>
                            {op.username !== currentUser.username && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteOperator(op.username)}
                                aria-label={`Remove operator ${op.username}`}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: TRUST & RECEIPT LABELS */}
            {activeTab === 'trust' && (
              <div className="space-y-5">
                <div>
                  <label htmlFor="setup-org-name" className={LABEL_CLASS}>
                    Trust / Organization Name *
                  </label>
                  <input
                    id="setup-org-name"
                    type="text"
                    value={config.trust.organizationName}
                    onChange={(e) => updateTrust('organizationName', e.target.value)}
                    placeholder="e.g. PAATHALA SEMBU MURUGAN CHARITABLE TRUST"
                    className={`${INPUT_CLASS} font-semibold uppercase ${
                      errors.organizationName ? 'border-red-500' : ''
                    }`}
                  />
                  {errors.organizationName && (
                    <p className="mt-1 text-xs text-red-700">{errors.organizationName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="setup-top-blessing" className={LABEL_CLASS}>
                    Top Invocation / Header Line (Tamil or English)
                  </label>
                  <input
                    id="setup-top-blessing"
                    type="text"
                    value={config.trust.topBlessing}
                    onChange={(e) => updateTrust('topBlessing', e.target.value)}
                    className={`${INPUT_CLASS} font-tamil`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="setup-book-no" className={LABEL_CLASS}>
                      {config.trust.bookNoLabel || 'BK.No'} Value *
                    </label>
                    <input
                      id="setup-book-no"
                      type="text"
                      value={config.trust.bookNo}
                      onChange={(e) => updateTrust('bookNo', e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums ${
                        errors.bookNo ? 'border-red-500' : ''
                      }`}
                    />
                    {errors.bookNo && <p className="mt-1 text-xs text-red-700">{errors.bookNo}</p>}
                  </div>
                  <div>
                    <label htmlFor="setup-reg-no" className={LABEL_CLASS}>
                      {config.trust.regNoLabel || 'REG.No'} Value *
                    </label>
                    <input
                      id="setup-reg-no"
                      type="text"
                      value={config.trust.regNo}
                      onChange={(e) => updateTrust('regNo', e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums ${
                        errors.regNo ? 'border-red-500' : ''
                      }`}
                    />
                    {errors.regNo && <p className="mt-1 text-xs text-red-700">{errors.regNo}</p>}
                  </div>
                  <div>
                    <label htmlFor="setup-trust-pan" className={LABEL_CLASS}>
                      Trust {config.trust.trustPanLabel || 'PAN'} Value
                    </label>
                    <input
                      id="setup-trust-pan"
                      type="text"
                      value={config.trust.trustPan}
                      onChange={(e) => updateTrust('trustPan', e.target.value.toUpperCase())}
                      className={`${INPUT_CLASS} font-mono uppercase tabular-nums`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="setup-addr-1" className={LABEL_CLASS}>
                      Address Line 1
                    </label>
                    <input
                      id="setup-addr-1"
                      type="text"
                      value={config.trust.addressLine1}
                      onChange={(e) => updateTrust('addressLine1', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-addr-2" className={LABEL_CLASS}>
                      Address Line 2
                    </label>
                    <input
                      id="setup-addr-2"
                      type="text"
                      value={config.trust.addressLine2}
                      onChange={(e) => updateTrust('addressLine2', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="setup-receipt-title" className={LABEL_CLASS}>
                      Boxed Receipt Title
                    </label>
                    <input
                      id="setup-receipt-title"
                      type="text"
                      value={config.trust.receiptTitle}
                      onChange={(e) => updateTrust('receiptTitle', e.target.value)}
                      className={`${INPUT_CLASS} font-tamil`}
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-bottom-blessing" className={LABEL_CLASS}>
                      Bottom Footer Blessing
                    </label>
                    <input
                      id="setup-bottom-blessing"
                      type="text"
                      value={config.trust.bottomBlessing}
                      onChange={(e) => updateTrust('bottomBlessing', e.target.value)}
                      className={`${INPUT_CLASS} font-tamil`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label htmlFor="setup-contact-1" className={LABEL_CLASS}>
                      Contact Phone 1
                    </label>
                    <input
                      id="setup-contact-1"
                      type="text"
                      value={config.trust.contactPrimary}
                      onChange={(e) => updateTrust('contactPrimary', e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-contact-2" className={LABEL_CLASS}>
                      Contact Phone 2
                    </label>
                    <input
                      id="setup-contact-2"
                      type="text"
                      value={config.trust.contactSecondary}
                      onChange={(e) => updateTrust('contactSecondary', e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-next-no" className={LABEL_CLASS}>
                      Starting Receipt No
                    </label>
                    <input
                      id="setup-next-no"
                      type="number"
                      min={1}
                      value={config.nextReceiptNo}
                      onChange={(e) =>
                        onChangeConfig({
                          ...config,
                          nextReceiptNo: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                        })
                      }
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-currency" className={LABEL_CLASS}>
                      Currency Prefix
                    </label>
                    <input
                      id="setup-currency"
                      type="text"
                      value={config.trust.currencyPrefix}
                      onChange={(e) => updateTrust('currencyPrefix', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                {/* All Receipt Field Labels Editable */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Editable Receipt Field Captions
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Rename any printed caption on both Standard and Thermal receipts.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(
                      [
                        ['bookNoLabel', 'Book No Caption'],
                        ['regNoLabel', 'Reg No Caption'],
                        ['trustPanLabel', 'Trust PAN Caption'],
                        ['receiptNoLabel', 'Receipt No Caption'],
                        ['receiptDateLabel', 'Receipt Date Caption'],
                        ['receivedFromLabel', 'Received From Caption'],
                        ['donorPanLabel', 'Donor PAN Caption'],
                        ['paymentPrefixLabel', 'Payment Prefix (by)'],
                        ['amountBoxLabel', 'Amount Box Caption'],
                        ['contactHeadingLabel', 'Contact Heading'],
                        ['signatureLabel', 'Signature Caption'],
                      ] as const
                    ).map(([fieldKey, label]) => (
                      <div key={fieldKey}>
                        <label htmlFor={`caption-${fieldKey}`} className="block text-[11px] font-medium text-slate-600 mb-1">
                          {label}
                        </label>
                        <input
                          id={`caption-${fieldKey}`}
                          type="text"
                          value={config.trust[fieldKey]}
                          onChange={(e) => updateTrust(fieldKey, e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                  <div>
                    <label htmlFor="setup-qr-mode" className={LABEL_CLASS}>
                      QR Code Payload Format
                    </label>
                    <select
                      id="setup-qr-mode"
                      value={config.trust.qrMode}
                      onChange={(e) => updateTrust('qrMode', e.target.value as QrPayloadMode)}
                      className={INPUT_CLASS}
                    >
                      <option value="verification">Receipt Verification Data (Donor, Reg, Amount)</option>
                      <option value="upi">UPI Payment Link (upi://pay)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="setup-upi-id" className={LABEL_CLASS}>
                      Trust UPI ID (for UPI QR mode)
                    </label>
                    <input
                      id="setup-upi-id"
                      type="text"
                      value={config.trust.upiId}
                      onChange={(e) => updateTrust('upiId', e.target.value)}
                      placeholder="trustname@icici"
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PAPER & OUTPUT */}
            {activeTab === 'paper' && (
              <div className="space-y-6">
                <div>
                  <span className={LABEL_CLASS}>Default Output Mode</span>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        {
                          value: 'standard',
                          title: 'Standard Printout',
                          desc: 'A4 / A5 / Half-A4 framed letterhead for Windows & iOS AirPrint',
                        },
                        {
                          value: 'thermal',
                          title: 'Thermal Roll Printer',
                          desc: '58mm / 80mm / 110mm continuous ESC/POS roll paper',
                        },
                      ] as const
                    ).map((opt) => {
                      const selected = config.paper.outputMode === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            updatePaper('outputMode', opt.value);
                            setPreviewOverride(null);
                          }}
                          className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                            selected
                              ? 'border-red-700 bg-red-50/50 text-slate-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold">{opt.title}</span>
                            {selected && <Check className="h-4 w-4 text-red-700" />}
                          </div>
                          <p className="mt-1 text-xs text-slate-500 leading-relaxed">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {config.paper.outputMode === 'standard' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="setup-std-size" className={LABEL_CLASS}>
                          Paper Size
                        </label>
                        <select
                          id="setup-std-size"
                          value={config.paper.standardSize}
                          onChange={(e) =>
                            updatePaper('standardSize', e.target.value as StandardPaperSize)
                          }
                          className={INPUT_CLASS}
                        >
                          <option value="Half-A4">Half-A4 Donation Slip (210 × 148 mm)</option>
                          <option value="A4">A4 Full Sheet (210 × 297 mm)</option>
                          <option value="A5">A5 Sheet (148 × 210 mm)</option>
                          <option value="Letter">US Letter (216 × 279 mm)</option>
                          <option value="Custom">Custom Dimensions (mm)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="setup-orientation" className={LABEL_CLASS}>
                          Orientation
                        </label>
                        <select
                          id="setup-orientation"
                          value={config.paper.orientation}
                          onChange={(e) =>
                            updatePaper('orientation', e.target.value as PageOrientation)
                          }
                          className={INPUT_CLASS}
                        >
                          <option value="portrait">Portrait</option>
                          <option value="landscape">Landscape</option>
                        </select>
                      </div>
                    </div>

                    {config.paper.standardSize === 'Custom' && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="setup-custom-w" className={LABEL_CLASS}>
                            Custom Width (mm)
                          </label>
                          <input
                            id="setup-custom-w"
                            type="number"
                            min={60}
                            max={420}
                            value={config.paper.customWidthMm}
                            onChange={(e) =>
                              updatePaper('customWidthMm', Number.parseInt(e.target.value, 10) || 148)
                            }
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
                          />
                          {errors.customWidthMm && (
                            <p className="mt-1 text-xs text-red-700">{errors.customWidthMm}</p>
                          )}
                        </div>
                        <div>
                          <label htmlFor="setup-custom-h" className={LABEL_CLASS}>
                            Custom Height (mm)
                          </label>
                          <input
                            id="setup-custom-h"
                            type="number"
                            min={60}
                            max={420}
                            value={config.paper.customHeightMm}
                            onChange={(e) =>
                              updatePaper('customHeightMm', Number.parseInt(e.target.value, 10) || 105)
                            }
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
                          />
                          {errors.customHeightMm && (
                            <p className="mt-1 text-xs text-red-700">{errors.customHeightMm}</p>
                          )}
                        </div>
                      </div>
                    )}

                    <div>
                      <span className={LABEL_CLASS}>Page Margins (mm)</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                          <div key={side}>
                            <label
                              htmlFor={`margin-${side}`}
                              className="block text-[11px] capitalize text-slate-500 mb-1"
                            >
                              {side}
                            </label>
                            <input
                              id={`margin-${side}`}
                              type="number"
                              min={0}
                              max={40}
                              value={config.paper.marginsMm[side]}
                              onChange={(e) =>
                                updateMargin(side, Number.parseInt(e.target.value, 10))
                              }
                              className={`${INPUT_CLASS} font-mono tabular-nums`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <span className={LABEL_CLASS}>Thermal Roll Width</span>
                      <div className="grid grid-cols-3 gap-3">
                        {([58, 80, 110] as ThermalWidthMm[]).map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => updatePaper('thermalWidthMm', w)}
                            className={`rounded-lg border py-2.5 px-3 text-center transition-colors cursor-pointer ${
                              config.paper.thermalWidthMm === w
                                ? 'border-red-700 bg-red-50/60 text-slate-900 font-semibold'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <div className="font-mono text-sm tabular-nums">{w} mm</div>
                            <div className="text-[11px] text-slate-500">
                              {w === 58 ? '32 cols · Handheld' : w === 80 ? '48 cols · POS' : '64 cols · Wide'}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="setup-density" className={LABEL_CLASS}>
                          Thermal Print Density
                        </label>
                        <select
                          id="setup-density"
                          value={config.paper.thermalDensity}
                          onChange={(e) =>
                            updatePaper('thermalDensity', e.target.value as ThermalDensity)
                          }
                          className={INPUT_CLASS}
                        >
                          <option value="light">Light (Draft / Fast)</option>
                          <option value="normal">Normal (Standard 203 DPI)</option>
                          <option value="dark">Dark (High Contrast / Double-Strike)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="setup-feed-lines" className={LABEL_CLASS}>
                          Paper Feed Lines After Print
                        </label>
                        <input
                          id="setup-feed-lines"
                          type="number"
                          min={1}
                          max={8}
                          value={config.paper.feedLines}
                          onChange={(e) =>
                            updatePaper(
                              'feedLines',
                              Math.max(1, Math.min(8, Number.parseInt(e.target.value, 10) || 3)),
                            )
                          }
                          className={`${INPUT_CLASS} font-mono tabular-nums`}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-6 pt-1">
                      <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.paper.autoCut}
                          onChange={(e) => updatePaper('autoCut', e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-red-700 focus:ring-red-700"
                        />
                        <span>Auto-cut paper (GS V)</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.paper.openCashDrawer}
                          onChange={(e) => updatePaper('openCashDrawer', e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-red-700 focus:ring-red-700"
                        />
                        <span>Trigger cash drawer pulse (ESC p)</span>
                      </label>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div>
                    <label htmlFor="setup-copies" className={LABEL_CLASS}>
                      Default Print Copies
                    </label>
                    <input
                      id="setup-copies"
                      type="number"
                      min={1}
                      max={10}
                      value={config.paper.copies}
                      onChange={(e) =>
                        updatePaper('copies', Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                      }
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                    {errors.copies && <p className="mt-1 text-xs text-red-700">{errors.copies}</p>}
                  </div>
                  <div>
                    <label htmlFor="setup-font-scale" className={LABEL_CLASS}>
                      Receipt Font Scale ({config.paper.fontScale}%)
                    </label>
                    <input
                      id="setup-font-scale"
                      type="range"
                      min={85}
                      max={120}
                      step={5}
                      value={config.paper.fontScale}
                      onChange={(e) =>
                        updatePaper('fontScale', Number.parseInt(e.target.value, 10) || 100)
                      }
                      className="w-full accent-red-700 mt-2 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: LAYOUT & STYLE */}
            {activeTab === 'layout' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="setup-border-style" className={LABEL_CLASS}>
                      Outer Receipt Frame Border
                    </label>
                    <select
                      id="setup-border-style"
                      value={config.layout.borderStyle}
                      onChange={(e) => updateLayout('borderStyle', e.target.value as BorderStyle)}
                      className={INPUT_CLASS}
                    >
                      <option value="classic">Classic Solid Frame (Reference)</option>
                      <option value="double">Double Official Border</option>
                      <option value="dashed">Dashed Slip Border</option>
                      <option value="none">Borderless (Pre-Printed Stationery)</option>
                    </select>
                  </div>

                  <div>
                    <span className={LABEL_CLASS}>Trust Header Ink Color (Standard Printout)</span>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {ACCENT_SWATCHES.map((swatch) => {
                        const active = config.layout.headerAccentColor === swatch.value;
                        return (
                          <button
                            key={swatch.value}
                            type="button"
                            onClick={() => updateLayout('headerAccentColor', swatch.value)}
                            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-slate-900 bg-slate-100 text-slate-900'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-sm shrink-0"
                              style={{ backgroundColor: swatch.value }}
                            />
                            <span>{swatch.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <span className={LABEL_CLASS}>Visible Receipt Sections &amp; Print Behavior</span>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        ['showTopBlessing', 'Top Tamil Invocation Header'],
                        ['showQrCode', 'Verification / UPI QR Code'],
                        ['showDonorPan', 'Donor PAN Dotted Field'],
                        ['showSignature', 'Authorized Signature Label'],
                        ['showContacts', 'Trust Contact Numbers Block'],
                        ['showFooterBlessing', 'Bottom Tamil Blessing Footer'],
                        ['showDuplicateCopy', 'Print Office Duplicate Copy'],
                        ['autoIncrementReceiptNo', 'Auto-Increment Receipt No After Print'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={config.layout[key]}
                          onChange={(e) => updateLayout(key, e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-red-700 focus:ring-red-700"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: DEVICE CONNECTIVITY */}
            {activeTab === 'connectivity' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="setup-platform" className={LABEL_CLASS}>
                      Target Operating System Profile
                    </label>
                    <select
                      id="setup-platform"
                      value={config.connectivity.platform}
                      onChange={(e) =>
                        updateConn('platform', e.target.value as PlatformTarget)
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="auto">Auto-Detect (Windows &amp; iOS Adaptive)</option>
                      <option value="windows">Windows Desktop (USB / Serial / Spooler)</option>
                      <option value="ios">iPhone &amp; iPad (AirPrint / BLE Thermal)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="setup-printer-name" className={LABEL_CLASS}>
                      Printer Label / Alias
                    </label>
                    <input
                      id="setup-printer-name"
                      type="text"
                      value={config.connectivity.printerName}
                      onChange={(e) => updateConn('printerName', e.target.value)}
                      placeholder="e.g. Epson TM-T82III Counter 1"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <span className={LABEL_CLASS}>Device Connection Interface</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { id: 'system', label: 'System / AirPrint', icon: Printer },
                        { id: 'bluetooth', label: 'Bluetooth BLE', icon: Bluetooth },
                        { id: 'usb', label: 'USB / Serial', icon: Usb },
                        { id: 'network', label: 'Wi-Fi / LAN IP', icon: Wifi },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = config.connectivity.interfaceType === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateConn('interfaceType', item.id)}
                          className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-red-700 bg-red-50/50 text-red-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          <span className="whitespace-nowrap">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {config.connectivity.interfaceType === 'system' && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 leading-relaxed">
                    Uses native Windows Print Spooler and iOS AirPrint with dynamic{' '}
                    <code className="font-mono text-slate-800">@page</code> paper sizing (
                    <span className="font-mono text-slate-800">{dims.label}</span>). Supports full
                    Unicode Tamil glyphs without printer font flashing.
                  </div>
                )}

                {config.connectivity.interfaceType === 'bluetooth' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="setup-ble-service" className={LABEL_CLASS}>
                        GATT Service UUID
                      </label>
                      <input
                        id="setup-ble-service"
                        type="text"
                        value={config.connectivity.bluetoothServiceUuid}
                        onChange={(e) => updateConn('bluetoothServiceUuid', e.target.value)}
                        className={`${INPUT_CLASS} font-mono text-xs`}
                      />
                    </div>
                    <div>
                      <label htmlFor="setup-ble-char" className={LABEL_CLASS}>
                        Write Characteristic UUID
                      </label>
                      <input
                        id="setup-ble-char"
                        type="text"
                        value={config.connectivity.bluetoothCharUuid}
                        onChange={(e) => updateConn('bluetoothCharUuid', e.target.value)}
                        className={`${INPUT_CLASS} font-mono text-xs`}
                      />
                    </div>
                  </div>
                )}

                {config.connectivity.interfaceType === 'usb' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="setup-baud" className={LABEL_CLASS}>
                        Serial Baud Rate
                      </label>
                      <select
                        id="setup-baud"
                        value={config.connectivity.usbBaudRate}
                        onChange={(e) =>
                          updateConn('usbBaudRate', Number.parseInt(e.target.value, 10))
                        }
                        className={`${INPUT_CLASS} font-mono tabular-nums`}
                      >
                        <option value={9600}>9600 bps</option>
                        <option value={19200}>19200 bps</option>
                        <option value={38400}>38400 bps</option>
                        <option value={115200}>115200 bps</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="setup-vid" className={LABEL_CLASS}>
                        USB Vendor ID
                      </label>
                      <input
                        id="setup-vid"
                        type="text"
                        value={config.connectivity.usbVendorId}
                        onChange={(e) => updateConn('usbVendorId', e.target.value)}
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="setup-encoding" className={LABEL_CLASS}>
                        ESC/POS Encoding
                      </label>
                      <select
                        id="setup-encoding"
                        value={config.connectivity.encoding}
                        onChange={(e) =>
                          updateConn('encoding', e.target.value as EscPosEncoding)
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="UTF-8">UTF-8 (Modern ESC/POS)</option>
                        <option value="CP437">CP437 (ASCII Standard)</option>
                        <option value="RASTER">Raster Bitmap (Full Tamil Script)</option>
                      </select>
                    </div>
                  </div>
                )}

                {config.connectivity.interfaceType === 'network' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="setup-net-ip" className={LABEL_CLASS}>
                        Printer IPv4 Address *
                      </label>
                      <input
                        id="setup-net-ip"
                        type="text"
                        value={config.connectivity.networkIp}
                        onChange={(e) => updateConn('networkIp', e.target.value)}
                        placeholder="192.168.1.100"
                        className={`${INPUT_CLASS} font-mono tabular-nums ${
                          errors.networkIp ? 'border-red-500' : ''
                        }`}
                      />
                      {errors.networkIp && (
                        <p className="mt-1 text-xs text-red-700">{errors.networkIp}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="setup-net-port" className={LABEL_CLASS}>
                        TCP Port *
                      </label>
                      <input
                        id="setup-net-port"
                        type="number"
                        value={config.connectivity.networkPort}
                        onChange={(e) =>
                          updateConn('networkPort', Number.parseInt(e.target.value, 10) || 9100)
                        }
                        className={`${INPUT_CLASS} font-mono tabular-nums ${
                          errors.networkPort ? 'border-red-500' : ''
                        }`}
                      />
                      {errors.networkPort && (
                        <p className="mt-1 text-xs text-red-700">{errors.networkPort}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="setup-net-proto" className={LABEL_CLASS}>
                        Protocol
                      </label>
                      <select
                        id="setup-net-proto"
                        value={config.connectivity.networkProtocol}
                        onChange={(e) =>
                          updateConn('networkProtocol', e.target.value as NetworkProtocol)
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="escpos-raw">Raw ESC/POS (Port 9100)</option>
                        <option value="airprint-ipp">AirPrint / IPP (Port 631)</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isConnecting}
                    onClick={() => onQuickTestConnect(config.connectivity.interfaceType)}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>
                      {isConnecting
                        ? 'Checking Device...'
                        : config.connectivity.interfaceType === 'bluetooth'
                          ? 'Pair Bluetooth Printer'
                          : config.connectivity.interfaceType === 'usb'
                            ? 'Connect USB / Serial Port'
                            : config.connectivity.interfaceType === 'network'
                              ? 'Verify Network Printer'
                              : 'Confirm System Print / AirPrint'}
                    </span>
                  </button>
                  {connectionMessage && (
                    <p className="text-xs text-slate-600 flex-1 min-w-[200px]">
                      {connectionMessage}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Card Footer Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 sm:px-6 py-4 rounded-b-xl">
            <div className="text-xs text-slate-500 tabular-nums">
              {dims.label} · {config.paper.copies} {config.paper.copies === 1 ? 'copy' : 'copies'} ·{' '}
              {config.connectivity.interfaceType.toUpperCase()}
            </div>
            <button
              type="button"
              onClick={handleSaveAndProceed}
              className="inline-flex items-center gap-2 rounded-md bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Save Setup &amp; Open Receipt Printer</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Right 5 Columns: Live Receipt Preview Mat */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Live Output Preview</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {effectivePreviewMode === 'thermal'
                  ? `${config.paper.thermalWidthMm}mm Thermal Roll`
                  : `${dims.label} (${dims.widthMm}×${dims.heightMm}mm)`}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setPreviewOverride('standard')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  effectivePreviewMode === 'standard'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => setPreviewOverride('thermal')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  effectivePreviewMode === 'thermal'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Thermal
              </button>
            </div>
          </div>

          <div className="preview-desk p-4 sm:p-5 overflow-x-auto">
            <ReceiptPreview
              config={config}
              receipt={previewDraft}
              overrideMode={effectivePreviewMode}
              compact
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
