import type {
  AppConfig,
  PaperSettings,
  ReceiptDraft,
  ReceiptRecord,
  TrustProfile,
  ValidationErrors,
} from '../types/receipt';

/**
 * Formats a numeric amount using Indian numbering system (e.g., 2500 -> "2,500.00", 125000 -> "1,25,000.00").
 */
export function formatInrAmount(raw: string | number): string {
  const num = typeof raw === 'number' ? raw : parseAmountValue(raw);
  if (!Number.isFinite(num) || num < 0) {
    return '0.00';
  }
  const fixed = num.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  if (intPart.length <= 3) {
    return `${intPart}.${decPart}`;
  }
  const lastThree = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}.${decPart}`;
}

export function parseAmountValue(raw: string | number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const cleaned = String(raw).replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatTodayDmy(date: Date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function getPaperDimensionsMm(paper: PaperSettings): {
  widthMm: number;
  heightMm: number | 'auto';
  label: string;
} {
  if (paper.outputMode === 'thermal') {
    return {
      widthMm: paper.thermalWidthMm,
      heightMm: 'auto',
      label: `${paper.thermalWidthMm}mm Thermal`,
    };
  }

  let baseW = 210;
  let baseH = 297;
  let label = paper.standardSize as string;

  switch (paper.standardSize) {
    case 'A4':
      baseW = 210;
      baseH = 297;
      break;
    case 'A5':
      baseW = 148;
      baseH = 210;
      break;
    case 'Half-A4':
      baseW = 210;
      baseH = 148;
      label = 'Half-A4 Slip';
      break;
    case 'Letter':
      baseW = 216;
      baseH = 279;
      break;
    case 'Custom':
      baseW = Math.max(60, Math.min(420, paper.customWidthMm || 210));
      baseH = Math.max(60, Math.min(420, paper.customHeightMm || 148));
      label = `Custom ${baseW}×${baseH}mm`;
      break;
  }

  if (paper.orientation === 'landscape' && paper.standardSize !== 'Half-A4') {
    return { widthMm: baseH, heightMm: baseW, label: `${label} Landscape` };
  }
  return { widthMm: baseW, heightMm: baseH, label };
}

export function buildPrintPageCss(paper: PaperSettings): string {
  const dims = getPaperDimensionsMm(paper);
  const { top, right, bottom, left } = paper.marginsMm;
  if (paper.outputMode === 'thermal') {
    return `@page { size: ${dims.widthMm}mm auto; margin: 2mm; }`;
  }
  return `@page { size: ${dims.widthMm}mm ${dims.heightMm}mm; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; }`;
}

export function buildQrPayload(trust: TrustProfile, receipt: ReceiptDraft): string {
  const formattedAmt = parseAmountValue(receipt.amount).toFixed(2);
  if (trust.qrMode === 'upi' && trust.upiId.trim()) {
    const params = new URLSearchParams({
      pa: trust.upiId.trim(),
      pn: trust.organizationName.trim(),
      am: formattedAmt,
      cu: 'INR',
      tn: `Receipt ${receipt.receiptNo} - ${receipt.donorName || 'Donor'}`,
    });
    return `upi://pay?${params.toString()}`;
  }

  return [
    `TRUST:${trust.organizationName}`,
    `REG:${trust.regNo}`,
    `BK:${trust.bookNo}`,
    `RCPT:${receipt.receiptNo}`,
    `DATE:${receipt.receiptDate}`,
    `DONOR:${receipt.donorName}`,
    receipt.donorPan ? `PAN:${receipt.donorPan}` : '',
    `AMT:${trust.currencyPrefix}${formatInrAmount(receipt.amount)}`,
    `MODE:${receipt.paymentMode}`,
  ]
    .filter(Boolean)
    .join('|');
}

export function validateConfig(config: AppConfig): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!config.trust.organizationName.trim()) {
    errors.organizationName = 'Organization or trust name is required.';
  }
  if (!config.trust.bookNo.trim()) {
    errors.bookNo = 'Book number (BK.No) is required.';
  }
  if (!config.trust.regNo.trim()) {
    errors.regNo = 'Registration number is required.';
  }

  if (config.paper.outputMode === 'standard' && config.paper.standardSize === 'Custom') {
    if (config.paper.customWidthMm < 60 || config.paper.customWidthMm > 420) {
      errors.customWidthMm = 'Width must be between 60mm and 420mm.';
    }
    if (config.paper.customHeightMm < 60 || config.paper.customHeightMm > 420) {
      errors.customHeightMm = 'Height must be between 60mm and 420mm.';
    }
  }

  if (config.paper.copies < 1 || config.paper.copies > 10) {
    errors.copies = 'Copies must be between 1 and 10.';
  }

  if (config.connectivity.interfaceType === 'network') {
    const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipPattern.test(config.connectivity.networkIp.trim())) {
      errors.networkIp = 'Enter a valid IPv4 printer address (e.g. 192.168.1.100).';
    }
    if (
      !Number.isInteger(config.connectivity.networkPort) ||
      config.connectivity.networkPort < 1 ||
      config.connectivity.networkPort > 65535
    ) {
      errors.networkPort = 'Port must be between 1 and 65535.';
    }
  }

  return errors;
}

export function validateReceiptDraft(draft: ReceiptDraft): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!draft.receiptNo.trim()) {
    errors.receiptNo = 'Receipt number is required.';
  }
  if (!draft.receiptDate.trim()) {
    errors.receiptDate = 'Receipt date is required.';
  }
  if (!draft.donorName.trim()) {
    errors.donorName = 'Donor name is required.';
  }
  const amountNum = parseAmountValue(draft.amount);
  if (amountNum <= 0) {
    errors.amount = 'Enter a valid donation amount greater than 0.';
  }
  if (!draft.paymentMode.trim()) {
    errors.paymentMode = 'Select or enter a payment method.';
  }
  return errors;
}

export function exportHistoryToCsv(records: ReceiptRecord[]): string {
  const headers = [
    'Receipt No',
    'Date',
    'Donor Name',
    'PAN',
    'Amount (INR)',
    'Payment Mode',
    'Print Format',
    'Paper Size',
    'Copies',
    'Remarks',
  ];

  const escapeCsv = (val: string | number): string => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) =>
    [
      r.receiptNo,
      r.receiptDate,
      r.donorName,
      r.donorPan,
      r.amountNumeric.toFixed(2),
      r.paymentMode,
      r.printedMode,
      r.paperLabel,
      r.copiesPrinted,
      r.remarks,
    ]
      .map(escapeCsv)
      .join(','),
  );

  return [headers.join(','), ...rows].join('\n');
}

export function detectClientPlatform(): 'Windows' | 'iOS' | 'macOS' | 'Android' | 'Desktop Web' {
  if (typeof navigator === 'undefined') return 'Desktop Web';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && 'ontouchend' in document)) {
    return 'iOS';
  }
  if (ua.includes('windows')) return 'Windows';
  if (ua.includes('android')) return 'Android';
  if (ua.includes('mac os')) return 'macOS';
  return 'Desktop Web';
}
