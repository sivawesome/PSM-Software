import { Calendar, Download, FilePlus2, Printer, Save, SlidersHorizontal, X } from 'lucide-react';
import type {
  AppConfig,
  ConnectedDeviceInfo,
  OutputMode,
  ReceiptDraft,
  StandardPaperSize,
  ThermalWidthMm,
  ValidationErrors,
} from '../types/receipt';
import { PAYMENT_MODES } from '../utils/defaults';
import { formatTodayDmy, getPaperDimensionsMm } from '../utils/receiptFormat';
import type { VoiceCommandResult } from '../utils/voiceParser';
import { ReceiptPreview } from './ReceiptPreview';
import { VoiceCommandBar } from './VoiceCommandBar';

interface ReceiptWorkspaceProps {
  config: AppConfig;
  draft: ReceiptDraft;
  errors: ValidationErrors;
  connectedDevice: ConnectedDeviceInfo | null;
  actionBanner: string;
  onDismissBanner: () => void;
  onChangeDraft: (next: ReceiptDraft) => void;
  onChangePaperMode: (mode: OutputMode) => void;
  onChangeStandardSize: (size: StandardPaperSize) => void;
  onChangeThermalWidth: (width: ThermalWidthMm) => void;
  onChangeCopies: (copies: number) => void;
  onPrint: () => void;
  onSaveOnly: () => void;
  onNewBlank: () => void;
  onDownloadEscPos: () => void;
  onOpenSetup: () => void;
  voice: {
    isSupported: boolean;
    isListening: boolean;
    continuousMode: boolean;
    speakFeedback: boolean;
    interimTranscript: string;
    lastResult: VoiceCommandResult | null;
    errorMessage: string;
    startListening: () => void;
    stopListening: () => void;
    setContinuousMode: (v: boolean) => void;
    setSpeakFeedback: (v: boolean) => void;
    executePhrase: (p: string) => void;
  };
}

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-700/15 transition-colors';

const AMOUNT_PRESETS = ['500', '1000', '2500', '5000', '10000'];

export function ReceiptWorkspace({
  config,
  draft,
  errors,
  connectedDevice,
  actionBanner,
  onDismissBanner,
  onChangeDraft,
  onChangePaperMode,
  onChangeStandardSize,
  onChangeThermalWidth,
  onChangeCopies,
  onPrint,
  onSaveOnly,
  onNewBlank,
  onDownloadEscPos,
  onOpenSetup,
  voice,
}: ReceiptWorkspaceProps) {
  const dims = getPaperDimensionsMm(config.paper);

  const updateField = <K extends keyof ReceiptDraft>(key: K, val: ReceiptDraft[K]) => {
    onChangeDraft({ ...draft, [key]: val });
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-5 sm:py-7">
      {/* Contextual Top Summary Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs text-slate-500">
            {config.trust.organizationName} · BK.No {config.trust.bookNo} · {dims.label}
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Receipt Generator &amp; Print Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSetup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Edit Setup</span>
          </button>
          <button
            type="button"
            onClick={onNewBlank}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>New Receipt</span>
          </button>
        </div>
      </div>

      {actionBanner && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs sm:text-sm font-medium text-emerald-900"
        >
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={onDismissBanner}
            aria-label="Dismiss notification"
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 Columns: Voice Commands + Donor Entry Form */}
        <div className="lg:col-span-5 space-y-5">
          <VoiceCommandBar
            isSupported={voice.isSupported}
            isListening={voice.isListening}
            continuousMode={voice.continuousMode}
            speakFeedback={voice.speakFeedback}
            interimTranscript={voice.interimTranscript}
            lastResult={voice.lastResult}
            errorMessage={voice.errorMessage}
            onStartListening={voice.startListening}
            onStopListening={voice.stopListening}
            onToggleContinuous={voice.setContinuousMode}
            onToggleSpeakFeedback={voice.setSpeakFeedback}
            onRunPhrase={voice.executePhrase}
          />

          <section
            aria-label="Donation receipt details"
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h2 className="text-base font-semibold text-slate-900">Donor &amp; Payment Details</h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                #{draft.receiptNo || '—'}
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="rcpt-no" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {config.trust.receiptNoLabel || 'Receipt No'} *
                  </label>
                  <input
                    id="rcpt-no"
                    type="text"
                    value={draft.receiptNo}
                    onChange={(e) => updateField('receiptNo', e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums ${
                      errors.receiptNo ? 'border-red-500' : ''
                    }`}
                  />
                  {errors.receiptNo && (
                    <p className="mt-1 text-xs text-red-700">{errors.receiptNo}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="rcpt-date" className="block text-xs font-semibold text-slate-700">
                      {config.trust.receiptDateLabel || 'Receipt Date'} *
                    </label>
                    <button
                      type="button"
                      onClick={() => updateField('receiptDate', formatTodayDmy())}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:text-red-800 cursor-pointer"
                    >
                      <Calendar className="h-3 w-3" />
                      <span>Today</span>
                    </button>
                  </div>
                  <input
                    id="rcpt-date"
                    type="text"
                    value={draft.receiptDate}
                    onChange={(e) => updateField('receiptDate', e.target.value)}
                    placeholder="DD-MM-YYYY"
                    className={`${INPUT_CLASS} font-mono tabular-nums ${
                      errors.receiptDate ? 'border-red-500' : ''
                    }`}
                  />
                  {errors.receiptDate && (
                    <p className="mt-1 text-xs text-red-700">{errors.receiptDate}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="rcpt-donor" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {config.trust.receivedFromLabel || 'Received Thanks From'} (Donor Name) *
                </label>
                <input
                  id="rcpt-donor"
                  type="text"
                  value={draft.donorName}
                  onChange={(e) => updateField('donorName', e.target.value.toUpperCase())}
                  placeholder="e.g. RAJESH"
                  className={`${INPUT_CLASS} uppercase font-medium ${
                    errors.donorName ? 'border-red-500' : ''
                  }`}
                />
                {errors.donorName && (
                  <p className="mt-1 text-xs text-red-700">{errors.donorName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="rcpt-pan" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Donor {config.trust.donorPanLabel || 'PAN'} (Optional)
                  </label>
                  <input
                    id="rcpt-pan"
                    type="text"
                    value={draft.donorPan}
                    onChange={(e) => updateField('donorPan', e.target.value.toUpperCase())}
                    placeholder="e.g. AMTP12345"
                    className={`${INPUT_CLASS} font-mono uppercase tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="rcpt-amount" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Amount ({config.trust.currencyPrefix}) *
                  </label>
                  <input
                    id="rcpt-amount"
                    type="number"
                    min={0}
                    step="0.01"
                    value={draft.amount}
                    onChange={(e) => updateField('amount', e.target.value)}
                    placeholder="2500"
                    className={`${INPUT_CLASS} font-mono font-semibold tabular-nums ${
                      errors.amount ? 'border-red-500' : ''
                    }`}
                  />
                  {errors.amount && <p className="mt-1 text-xs text-red-700">{errors.amount}</p>}
                </div>
              </div>

              {/* Quick INR amount selectors */}
              <div className="flex flex-wrap items-center gap-1.5">
                {AMOUNT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateField('amount', preset)}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                      draft.amount === preset
                        ? 'border-red-700 bg-red-50 text-red-900 font-semibold'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    ₹{Number(preset).toLocaleString('en-IN')}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="rcpt-payment" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Payment Mode ({config.trust.paymentPrefixLabel || 'by'} …) *
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {PAYMENT_MODES.slice(0, 7).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateField('paymentMode', mode)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        draft.paymentMode.toLowerCase() === mode.toLowerCase()
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                <input
                  id="rcpt-payment"
                  type="text"
                  value={draft.paymentMode}
                  onChange={(e) => updateField('paymentMode', e.target.value)}
                  placeholder="ICICI, Cash, UPI, Cheque..."
                  className={`${INPUT_CLASS} ${errors.paymentMode ? 'border-red-500' : ''}`}
                />
                {errors.paymentMode && (
                  <p className="mt-1 text-xs text-red-700">{errors.paymentMode}</p>
                )}
              </div>

              <div>
                <label htmlFor="rcpt-remarks" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Purpose / Remarks (Optional)
                </label>
                <input
                  id="rcpt-remarks"
                  type="text"
                  value={draft.remarks}
                  onChange={(e) => updateField('remarks', e.target.value)}
                  placeholder="e.g. Temple Annadhanam, Festival Donation"
                  className={INPUT_CLASS}
                />
              </div>

              {/* Primary Form Actions */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onPrint}
                  className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>
                    {config.branding.printButtonLabel || 'Print Receipt'} (
                    {config.paper.outputMode === 'thermal' ? 'Thermal' : 'Standard'})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onSaveOnly}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Save className="h-4 w-4 text-slate-600" />
                  <span>Save Only</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right 7 Columns: Live Standard / Thermal Output Desk */}
        <section
          aria-label="Live receipt output preview"
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden"
        >
          {/* Output Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-5 py-3">
            {/* Standard vs Thermal Segmented Switch */}
            <div
              role="group"
              aria-label="Output format switcher"
              className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              <button
                type="button"
                aria-pressed={config.paper.outputMode === 'standard'}
                onClick={() => onChangePaperMode('standard')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  config.paper.outputMode === 'standard'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standard Printout
              </button>
              <button
                type="button"
                aria-pressed={config.paper.outputMode === 'thermal'}
                onClick={() => onChangePaperMode('thermal')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  config.paper.outputMode === 'thermal'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Thermal Roll
              </button>
            </div>

            {/* Paper Size / Width & Copies Quick Selectors */}
            <div className="flex flex-wrap items-center gap-2">
              {config.paper.outputMode === 'standard' ? (
                <select
                  aria-label="Standard paper size"
                  value={config.paper.standardSize}
                  onChange={(e) => onChangeStandardSize(e.target.value as StandardPaperSize)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-red-700 focus:outline-none"
                >
                  <option value="Half-A4">Half-A4</option>
                  <option value="A4">A4</option>
                  <option value="A5">A5</option>
                  <option value="Letter">Letter</option>
                  <option value="Custom">Custom</option>
                </select>
              ) : (
                <select
                  aria-label="Thermal paper width"
                  value={config.paper.thermalWidthMm}
                  onChange={(e) =>
                    onChangeThermalWidth(Number.parseInt(e.target.value, 10) as ThermalWidthMm)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-medium text-slate-800 focus:border-red-700 focus:outline-none"
                >
                  <option value={58}>58mm Roll</option>
                  <option value={80}>80mm Roll</option>
                  <option value={110}>110mm Roll</option>
                </select>
              )}

              <select
                aria-label="Number of print copies"
                value={config.paper.copies}
                onChange={(e) => onChangeCopies(Number.parseInt(e.target.value, 10) || 1)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-medium text-slate-800 tabular-nums focus:border-red-700 focus:outline-none"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Copy' : 'Copies'}
                  </option>
                ))}
              </select>

              {config.paper.outputMode === 'thermal' && (
                <button
                  type="button"
                  onClick={onDownloadEscPos}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>ESC/POS .bin</span>
                </button>
              )}
            </div>
          </div>

          {/* Physical Paper / Thermal Drafting Desk */}
          <div className="preview-desk p-5 sm:p-7 overflow-x-auto min-h-[470px] flex flex-col items-center justify-start gap-6">
            <ReceiptPreview
              config={config}
              receipt={draft}
              copyLabel={config.layout.showDuplicateCopy ? 'DONOR COPY' : undefined}
            />

            {config.layout.showDuplicateCopy && (
              <ReceiptPreview config={config} receipt={draft} copyLabel="OFFICE COPY" />
            )}
          </div>

          {/* Dispatch Status Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 sm:px-5 py-3 text-xs text-slate-600">
            <div className="tabular-nums">
              Printer:{' '}
              <strong className="font-semibold text-slate-900">
                {connectedDevice ? connectedDevice.name : config.connectivity.printerName}
              </strong>{' '}
              · {dims.label} · {config.connectivity.interfaceType.toUpperCase()}
            </div>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 font-semibold text-red-700 hover:text-red-800 whitespace-nowrap cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Dispatch Print Job</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
