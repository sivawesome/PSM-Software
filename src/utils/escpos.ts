import type { AppConfig, ReceiptDraft, ThermalWidthMm } from '../types/receipt';
import { buildQrPayload, formatInrAmount } from './receiptFormat';

export function getThermalColumns(widthMm: ThermalWidthMm): number {
  switch (widthMm) {
    case 58:
      return 32;
    case 110:
      return 64;
    case 80:
    default:
      return 48;
  }
}

function centerLine(text: string, cols: number): string {
  const trimmed = text.trim();
  if (trimmed.length >= cols) return trimmed.slice(0, cols);
  const pad = Math.floor((cols - trimmed.length) / 2);
  return ' '.repeat(pad) + trimmed;
}

function twoColLine(left: string, right: string, cols: number): string {
  const space = cols - left.length - right.length;
  if (space >= 1) {
    return `${left}${' '.repeat(space)}${right}`;
  }
  return `${left}\n${right.padStart(cols)}`;
}

/**
 * Builds a clean monospaced preview string representing thermal roll output.
 */
export function buildThermalPlainText(config: AppConfig, receipt: ReceiptDraft): string {
  const cols = getThermalColumns(config.paper.thermalWidthMm);
  const rule = '-'.repeat(cols);
  const doubleRule = '='.repeat(cols);
  const lines: string[] = [];
  const t = config.trust;

  if (config.layout.showTopBlessing && t.topBlessing.trim()) {
    lines.push(t.topBlessing.trim());
  }

  lines.push(centerLine(t.organizationName, cols));
  if (t.addressLine1.trim()) {
    lines.push(centerLine(t.addressLine1, cols));
  }
  if (t.addressLine2.trim()) {
    lines.push(centerLine(t.addressLine2, cols));
  }
  lines.push(rule);
  lines.push(`${t.bookNoLabel || 'BK.No'}  : ${t.bookNo}`);
  lines.push(`${t.regNoLabel || 'REG.No'} : ${t.regNo}`);
  lines.push(`${t.trustPanLabel || 'PAN'}    : ${t.trustPan}`);
  lines.push(doubleRule);
  lines.push(centerLine(t.receiptTitle || 'DONATION RECEIPT', cols));
  lines.push(doubleRule);

  lines.push(
    twoColLine(
      `${t.receiptNoLabel || 'Receipt No'}: ${receipt.receiptNo}`,
      `${t.receiptDateLabel || 'Date'}: ${receipt.receiptDate}`,
      cols,
    ),
  );
  lines.push(rule);
  lines.push(`${t.receivedFromLabel || 'Received Thanks From'}:`);
  lines.push(`  ${receipt.donorName || '-'}`);
  if (config.layout.showDonorPan && receipt.donorPan.trim()) {
    lines.push(`${t.donorPanLabel || 'PAN'} : ${receipt.donorPan}`);
  }
  lines.push(
    twoColLine(
      `${t.currencyPrefix} ${formatInrAmount(receipt.amount)}`,
      `${t.paymentPrefixLabel || 'by'} ${receipt.paymentMode}.`,
      cols,
    ),
  );
  lines.push(doubleRule);
  lines.push(
    twoColLine(t.amountBoxLabel || 'Amount :', `${t.currencyPrefix} ${formatInrAmount(receipt.amount)}`, cols),
  );
  lines.push(doubleRule);

  if (config.layout.showQrCode) {
    lines.push(centerLine('[ QR VERIFICATION CODE ]', cols));
  }

  if (config.layout.showContacts) {
    const phones = [t.contactPrimary, t.contactSecondary].filter(Boolean).join(' / ');
    if (phones) {
      lines.push(centerLine(`${t.contactHeadingLabel || 'Contact'}: ${phones}`, cols));
    }
  }

  if (config.layout.showSignature) {
    lines.push('');
    lines.push(twoColLine('', t.signatureLabel || 'Signature', cols));
  }

  if (config.layout.showFooterBlessing && t.bottomBlessing.trim()) {
    lines.push(rule);
    lines.push(t.bottomBlessing.trim());
  }

  return lines.join('\n');
}

/**
 * Generates authentic ESC/POS command bytes for 58mm / 80mm / 110mm thermal printers.
 */
export function buildEscPosBytes(config: AppConfig, receipt: ReceiptDraft): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: number[] = [];
  const t = config.trust;

  const pushBytes = (...bytes: number[]) => {
    for (const b of bytes) chunks.push(b & 0xff);
  };
  const pushText = (str: string) => {
    const encoded = encoder.encode(str);
    for (const b of encoded) chunks.push(b);
  };
  const pushLine = (str = '') => {
    pushText(str);
    pushBytes(0x0a); // LF
  };

  const cols = getThermalColumns(config.paper.thermalWidthMm);
  const rule = '-'.repeat(cols);

  // ESC @ - Initialize printer
  pushBytes(0x1b, 0x40);

  if (config.paper.thermalDensity === 'dark') {
    pushBytes(0x1b, 0x47, 0x01);
  }

  pushBytes(0x1b, 0x61, 0x01);
  pushBytes(0x1b, 0x45, 0x01);
  pushLine(t.organizationName);
  pushBytes(0x1b, 0x45, 0x00);

  if (t.addressLine1.trim()) pushLine(t.addressLine1.trim());
  if (t.addressLine2.trim()) pushLine(t.addressLine2.trim());
  pushLine(rule);

  pushBytes(0x1b, 0x61, 0x00);
  pushLine(`${t.bookNoLabel || 'BK.No'}  : ${t.bookNo}`);
  pushLine(`${t.regNoLabel || 'REG.No'} : ${t.regNo}`);
  pushLine(`${t.trustPanLabel || 'PAN'}    : ${t.trustPan}`);
  pushLine(rule);

  pushBytes(0x1b, 0x61, 0x01, 0x1b, 0x45, 0x01);
  pushLine(t.receiptTitle || 'DONATION RECEIPT');
  pushBytes(0x1b, 0x45, 0x00, 0x1b, 0x61, 0x00);
  pushLine(rule);

  pushLine(
    twoColLine(
      `${t.receiptNoLabel || 'Receipt No'}: ${receipt.receiptNo}`,
      `${t.receiptDateLabel || 'Date'}: ${receipt.receiptDate}`,
      cols,
    ),
  );
  pushLine(`${t.receivedFromLabel || 'Received Thanks From'}: ${receipt.donorName}`);
  if (config.layout.showDonorPan && receipt.donorPan.trim()) {
    pushLine(`${t.donorPanLabel || 'PAN'} : ${receipt.donorPan}`);
  }
  pushLine(
    `${t.currencyPrefix} ${formatInrAmount(receipt.amount)} ${t.paymentPrefixLabel || 'by'} ${receipt.paymentMode}.`,
  );
  pushLine(rule);

  pushBytes(0x1b, 0x45, 0x01, 0x1d, 0x21, 0x01);
  pushLine(`${t.amountBoxLabel || 'Amount :'} ${t.currencyPrefix} ${formatInrAmount(receipt.amount)}`);
  pushBytes(0x1d, 0x21, 0x00, 0x1b, 0x45, 0x00);
  pushLine(rule);

  if (config.layout.showQrCode) {
    const qrData = encoder.encode(buildQrPayload(t, receipt));
    const storeLen = qrData.length + 3;
    const pL = storeLen & 0xff;
    const pH = (storeLen >> 8) & 0xff;

    pushBytes(0x1b, 0x61, 0x01);
    pushBytes(0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
    pushBytes(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05);
    pushBytes(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
    pushBytes(0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30);
    for (const b of qrData) chunks.push(b);
    pushBytes(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
    pushBytes(0x0a);
  }

  if (config.layout.showContacts) {
    pushBytes(0x1b, 0x61, 0x01);
    const contacts = [t.contactPrimary, t.contactSecondary].filter(Boolean).join(' / ');
    if (contacts) pushLine(`${t.contactHeadingLabel || 'Contact'}: ${contacts}`);
  }

  if (config.layout.showFooterBlessing && t.bottomBlessing.trim()) {
    pushLine(t.bottomBlessing.trim());
  }

  const feed = Math.max(1, Math.min(8, config.paper.feedLines));
  pushBytes(0x1b, 0x64, feed);

  if (config.paper.openCashDrawer) {
    pushBytes(0x1b, 0x70, 0x00, 0x19, 0xfa);
  }

  if (config.paper.autoCut) {
    pushBytes(0x1d, 0x56, 0x42, 0x00);
  }

  return new Uint8Array(chunks);
}

export function formatHexPreview(bytes: Uint8Array, maxBytes = 64): string {
  const slice = bytes.slice(0, maxBytes);
  const hex = Array.from(slice)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
  return bytes.length > maxBytes ? `${hex} ... (${bytes.length} bytes total)` : hex;
}
