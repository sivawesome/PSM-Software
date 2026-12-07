import type { AppConfig, OutputMode, ReceiptDraft } from '../types/receipt';
import { buildQrPayload, formatInrAmount } from '../utils/receiptFormat';
import { QrCodeSvg } from './QrCodeSvg';

interface ReceiptPreviewProps {
  config: AppConfig;
  receipt: ReceiptDraft;
  overrideMode?: OutputMode;
  compact?: boolean;
  copyLabel?: string;
}

export function ReceiptPreview({
  config,
  receipt,
  overrideMode,
  compact = false,
  copyLabel,
}: ReceiptPreviewProps) {
  const activeMode = overrideMode ?? config.paper.outputMode;
  const { trust, paper, layout } = config;
  const formattedAmount = formatInrAmount(receipt.amount);
  const qrPayload = buildQrPayload(trust, receipt);
  const scaleFactor = Math.max(0.85, Math.min(1.2, (paper.fontScale || 100) / 100));

  const bookNoLabel = trust.bookNoLabel || 'BK.No';
  const regNoLabel = trust.regNoLabel || 'REG.No';
  const trustPanLabel = trust.trustPanLabel || 'PAN';
  const receiptNoLabel = trust.receiptNoLabel || 'Receipt No';
  const receiptDateLabel = trust.receiptDateLabel || 'Receipt Date';
  const receivedFromLabel = trust.receivedFromLabel || 'Received Thanks From';
  const donorPanLabel = trust.donorPanLabel || 'PAN';
  const paymentPrefixLabel = trust.paymentPrefixLabel || 'by';
  const amountBoxLabel = trust.amountBoxLabel || 'Amount :';
  const contactHeadingLabel = trust.contactHeadingLabel || 'Contact';
  const signatureLabel = trust.signatureLabel || 'Signature';

  if (activeMode === 'thermal') {
    const widthClass =
      paper.thermalWidthMm === 58
        ? 'max-w-[248px]'
        : paper.thermalWidthMm === 110
          ? 'max-w-[400px]'
          : 'max-w-[324px]';

    const densityClass =
      paper.thermalDensity === 'dark'
        ? 'text-black font-medium'
        : paper.thermalDensity === 'light'
          ? 'text-neutral-700'
          : 'text-neutral-950';

    const textBase = paper.thermalWidthMm === 58 ? 'text-[11px]' : 'text-[12px]';

    return (
      <div
        data-testid="receipt-thermal-preview"
        className={`mx-auto w-full ${widthClass} bg-white shadow-md thermal-edge-bottom print:shadow-none print:max-w-none`}
        style={{ fontSize: `${Math.round(12 * scaleFactor)}px` }}
      >
        <div className={`px-4 py-4 font-mono leading-snug ${densityClass} ${textBase}`}>
          {copyLabel && (
            <div className="mb-1.5 text-center text-[10px] font-semibold tracking-wider uppercase text-neutral-600">
              {copyLabel}
            </div>
          )}

          {layout.showTopBlessing && trust.topBlessing.trim() && (
            <p className="font-tamil text-center text-[10px] font-semibold leading-tight text-black">
              {trust.topBlessing}
            </p>
          )}

          <h2 className="mt-1.5 text-center font-sans text-[13px] font-extrabold tracking-tight text-black uppercase leading-tight">
            {trust.organizationName || 'TRUST NAME'}
          </h2>

          {(trust.addressLine1 || trust.addressLine2) && (
            <div className="mt-1 text-center font-sans text-[10px] leading-tight text-neutral-800">
              {trust.addressLine1 && <p>{trust.addressLine1}</p>}
              {trust.addressLine2 && <p>{trust.addressLine2}</p>}
            </div>
          )}

          <div className="my-2 border-t border-dashed border-black" />

          <div className="space-y-0.5 text-[10px] tabular-nums">
            <div className="flex justify-between gap-2">
              <span className="font-bold">{bookNoLabel} :</span>
              <span>{trust.bookNo}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-bold">{regNoLabel} :</span>
              <span className="truncate">{trust.regNo}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-bold">{trustPanLabel} :</span>
              <span>{trust.trustPan}</span>
            </div>
          </div>

          <div className="my-2 border-y border-black py-1 text-center">
            <span className="font-tamil text-[13px] font-bold text-black">
              {trust.receiptTitle || 'நன்கொடை ரசீது'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] tabular-nums">
            <span>
              {receiptNoLabel}: <strong className="font-bold">{receipt.receiptNo || '-'}</strong>
            </span>
            <span>
              {receiptDateLabel}: <strong className="font-bold">{receipt.receiptDate || '-'}</strong>
            </span>
          </div>

          <div className="my-2 border-t border-dashed border-black" />

          <div className="space-y-1.5 font-sans text-[11px]">
            <div>
              <div className="text-[10px] text-neutral-700">{receivedFromLabel}</div>
              <div className="mt-0.5 border-b border-dotted border-black pb-0.5 text-[12px] font-bold uppercase text-black">
                {receipt.donorName || '—'}
              </div>
            </div>

            {layout.showDonorPan && (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] text-neutral-700">{donorPanLabel} :</span>
                <span className="font-mono text-[11px] font-bold uppercase text-black">
                  {receipt.donorPan || '—'}
                </span>
              </div>
            )}

            <div className="flex items-baseline justify-between gap-2 pt-0.5">
              <span className="text-[11px]">
                {trust.currencyPrefix}{' '}
                <strong className="font-mono font-bold tabular-nums">{formattedAmount}</strong>
              </span>
              <span className="font-semibold text-black">
                {paymentPrefixLabel} {receipt.paymentMode || 'Cash'}.
              </span>
            </div>
          </div>

          <div className="my-2.5 border-y-2 border-black py-1.5 flex items-center justify-between font-sans">
            <span className="text-[12px] font-bold">{amountBoxLabel}</span>
            <span className="font-mono text-[15px] font-extrabold tabular-nums">
              {formattedAmount}
            </span>
          </div>

          {layout.showQrCode && (
            <div className="my-2.5 flex justify-center">
              <QrCodeSvg value={qrPayload} size={paper.thermalWidthMm === 58 ? 80 : 96} />
            </div>
          )}

          {layout.showContacts && (trust.contactPrimary || trust.contactSecondary) && (
            <div className="mt-2 text-center font-sans text-[10px] font-semibold tabular-nums">
              <div>{contactHeadingLabel}</div>
              <div>
                {[trust.contactPrimary, trust.contactSecondary].filter(Boolean).join(' / ')}
              </div>
            </div>
          )}

          {layout.showSignature && (
            <div className="mt-5 flex justify-end">
              <span className="border-t border-dotted border-black pt-0.5 font-sans text-[10px] font-bold">
                {signatureLabel}
              </span>
            </div>
          )}

          {layout.showFooterBlessing && trust.bottomBlessing.trim() && (
            <div className="mt-3 border-t border-dashed border-black pt-2 text-center font-tamil text-[10px] font-bold leading-snug text-black">
              {trust.bottomBlessing}
            </div>
          )}

          {paper.autoCut && (
            <div className="mt-3 border-t border-dashed border-neutral-400 pt-1 text-center text-[9px] tracking-widest text-neutral-500 no-print">
              ✂ AUTO-CUT ({paper.thermalWidthMm}mm · {paper.feedLines} FEED)
            </div>
          )}
        </div>
      </div>
    );
  }

  // Standard Printout matching the exact reference PDF (paathala_9bd1bbfd.pdf)
  const borderClass =
    layout.borderStyle === 'none'
      ? 'border border-transparent'
      : layout.borderStyle === 'double'
        ? 'border-[3px] border-double border-black'
        : layout.borderStyle === 'dashed'
          ? 'border-[1.5px] border-dashed border-black'
          : 'border-[1.75px] border-black';

  return (
    <div
      data-testid="receipt-standard-preview"
      className={`mx-auto w-full bg-white text-black ${
        compact ? 'max-w-[540px] p-3' : 'max-w-[740px] p-6 sm:p-8'
      } shadow-md print:shadow-none print:max-w-none print:p-0`}
    >
      {copyLabel && (
        <div className="mb-1.5 text-right text-[10px] font-semibold tracking-wider uppercase text-neutral-600">
          {copyLabel}
        </div>
      )}

      {/* Outer crisp black border box exactly as in attached reference PDF */}
      <div
        className={`${borderClass} bg-white ${compact ? 'px-3.5 pt-2 pb-3' : 'px-5 sm:px-6 pt-2.5 pb-4'}`}
        style={{ fontSize: `${Math.round(14 * scaleFactor)}px` }}
      >
        {layout.showTopBlessing && trust.topBlessing.trim() && (
          <p
            className={`font-tamil text-center font-bold text-black leading-snug ${
              compact ? 'text-[10px]' : 'text-[12px] sm:text-[13px]'
            }`}
          >
            {trust.topBlessing}
          </p>
        )}

        <h2
          className={`mt-1 text-center font-extrabold tracking-tight uppercase leading-tight ${
            compact ? 'text-[15px]' : 'text-[18px] sm:text-[23px]'
          }`}
          style={{
            color: layout.headerAccentColor || '#C81E1E',
            fontFamily: 'Arial, Helvetica, sans-serif',
          }}
        >
          {trust.organizationName || 'TRUST NAME'}
        </h2>

        <div className="mt-2 grid grid-cols-12 items-start gap-2">
          <div
            className={`col-span-5 space-y-0.5 font-bold text-black tabular-nums leading-snug ${
              compact ? 'text-[9px]' : 'text-[11px] sm:text-[12px]'
            }`}
          >
            <div>
              {bookNoLabel} : {trust.bookNo}
            </div>
            <div className="break-all sm:break-normal">
              {regNoLabel} : {trust.regNo}
            </div>
            <div>
              {trustPanLabel} : {trust.trustPan}
            </div>
          </div>

          <div
            className={`col-span-7 text-center text-black leading-snug pr-2 sm:pr-8 ${
              compact ? 'text-[10px]' : 'text-[12px] sm:text-[14px]'
            }`}
          >
            {trust.addressLine1 && <div>{trust.addressLine1}</div>}
            {trust.addressLine2 && <div>{trust.addressLine2}</div>}
          </div>
        </div>

        <div className="mt-3 flex justify-center">
          <div
            className={`border-[1.5px] border-black font-tamil font-bold text-black text-center ${
              compact ? 'px-6 py-0.5 text-[14px]' : 'px-12 py-1 text-[18px] sm:text-[20px]'
            }`}
          >
            {trust.receiptTitle || 'நன்கொடை ரசீது'}
          </div>
        </div>

        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 ${
            compact ? 'px-4 text-[11px]' : 'px-6 sm:px-14 text-[13px] sm:text-[14px]'
          } tabular-nums`}
        >
          <div className="flex items-center gap-3">
            <span>{receiptNoLabel}</span>
            <span>:</span>
            <strong className="font-bold text-black">{receipt.receiptNo || '—'}</strong>
          </div>
          <div className="flex items-center gap-3">
            <span>{receiptDateLabel}</span>
            <span>:</span>
            <strong className="font-bold text-black">{receipt.receiptDate || '—'}</strong>
          </div>
        </div>

        <div
          className={`mt-4 ${
            compact ? 'pl-4 pr-1 text-[11px]' : 'pl-6 sm:pl-14 pr-2 text-[13px] sm:text-[14px]'
          }`}
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <span className="shrink-0">{receivedFromLabel}</span>
            <span className="min-w-[120px] flex-1 border-b-[1.5px] border-dotted border-black pb-0.5 px-1 font-bold uppercase text-black">
              {receipt.donorName || '\u00A0'}
            </span>
            {layout.showDonorPan && (
              <div className="flex items-baseline gap-1.5 shrink-0">
                <span>{donorPanLabel} :</span>
                <span className="min-w-[96px] border-b-[1.5px] border-dotted border-black pb-0.5 px-1 font-bold uppercase tabular-nums text-black">
                  {receipt.donorPan || '\u00A0'}
                </span>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-start justify-between gap-4">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-2 pt-1 flex-1">
              <span>{trust.currencyPrefix || 'Rs.'}</span>
              <span className="min-w-[110px] sm:min-w-[140px] border-b-[1.5px] border-dotted border-black pb-0.5 px-1 font-bold tabular-nums text-black">
                {formattedAmount}
              </span>
              <span className="font-bold text-black">
                {paymentPrefixLabel} {receipt.paymentMode || 'Cash'}.
              </span>
              {receipt.remarks && (
                <span className="w-full text-[11px] text-neutral-700 mt-1">
                  ({receipt.remarks})
                </span>
              )}
            </div>

            {layout.showQrCode && (
              <div className="shrink-0 pr-4 sm:pr-14">
                <QrCodeSvg value={qrPayload} size={compact ? 68 : 96} />
              </div>
            )}
          </div>
        </div>

        <div
          className={`mt-4 flex flex-wrap items-end justify-between gap-4 ${
            compact ? 'px-2' : 'px-4 sm:px-8'
          }`}
        >
          <div
            className={`border-[1.5px] border-black flex items-center justify-between gap-5 ${
              compact ? 'px-3 py-1.5 min-w-[155px]' : 'px-4 py-2 min-w-[215px]'
            }`}
          >
            <span className={`font-bold text-black ${compact ? 'text-[13px]' : 'text-[17px]'}`}>
              {amountBoxLabel}
            </span>
            <span
              className={`font-normal tabular-nums text-black ${
                compact ? 'text-[13px]' : 'text-[17px]'
              }`}
            >
              {formattedAmount}
            </span>
          </div>

          {layout.showSignature && (
            <div
              className={`pb-1 font-bold text-black ${compact ? 'text-[11px]' : 'text-[13px]'}`}
            >
              {signatureLabel}
            </div>
          )}

          {layout.showContacts && (trust.contactPrimary || trust.contactSecondary) && (
            <div
              className={`text-center font-bold tabular-nums text-black leading-tight ${
                compact ? 'text-[10px]' : 'text-[13px]'
              }`}
            >
              <div>{contactHeadingLabel}</div>
              {trust.contactPrimary && <div>{trust.contactPrimary}</div>}
              {trust.contactSecondary && <div>{trust.contactSecondary}</div>}
            </div>
          )}
        </div>
      </div>

      {layout.showFooterBlessing && trust.bottomBlessing.trim() && (
        <p
          className={`mt-3 text-center font-tamil font-bold text-black ${
            compact ? 'text-[11px]' : 'text-[13px] sm:text-[14px]'
          }`}
        >
          {trust.bottomBlessing}
        </p>
      )}
    </div>
  );
}
