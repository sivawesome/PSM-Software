import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, REFERENCE_RECEIPT_DRAFT, SEED_HISTORY } from './defaults';
import {
  buildPrintPageCss,
  buildQrPayload,
  exportHistoryToCsv,
  formatInrAmount,
  getPaperDimensionsMm,
  validateConfig,
  validateReceiptDraft,
} from './receiptFormat';
import { buildEscPosBytes, buildThermalPlainText, getThermalColumns } from './escpos';
import { parseVoiceCommand, wordsToNumber } from './voiceParser';
import { buildWindowsQuickInstallerBat } from './windowsInstaller';

test('formatInrAmount formats Indian currency commas and decimals cleanly', () => {
  assert.equal(formatInrAmount(2500), '2,500.00');
  assert.equal(formatInrAmount('125000.5'), '1,25,000.50');
  assert.equal(formatInrAmount('750'), '750.00');
  assert.equal(formatInrAmount('invalid'), '0.00');
});

test('getPaperDimensionsMm and buildPrintPageCss compute accurate print dimensions', () => {
  const thermalDims = getPaperDimensionsMm({
    ...DEFAULT_CONFIG.paper,
    outputMode: 'thermal',
    thermalWidthMm: 58,
  });
  assert.equal(thermalDims.widthMm, 58);
  assert.equal(thermalDims.heightMm, 'auto');

  const css = buildPrintPageCss({
    ...DEFAULT_CONFIG.paper,
    outputMode: 'standard',
    standardSize: 'A5',
    orientation: 'landscape',
  });
  assert.match(css, /size: 210mm 148mm/);
});

test('buildQrPayload generates verification string and UPI URI accurately', () => {
  const verification = buildQrPayload(DEFAULT_CONFIG.trust, REFERENCE_RECEIPT_DRAFT);
  assert.match(verification, /PAATHALA SEMBU MURUGAN CHARITABLE TRUST/);
  assert.match(verification, /DONOR:RAJESH/);
  assert.match(verification, /AMT:Rs\.2,500\.00/);

  const upi = buildQrPayload(
    { ...DEFAULT_CONFIG.trust, qrMode: 'upi', upiId: 'temple@icici' },
    REFERENCE_RECEIPT_DRAFT,
  );
  assert.match(upi, /^upi:\/\/pay\?/);
  assert.match(upi, /pa=temple%40icici/);
  assert.match(upi, /am=2500\.00/);
});

test('validateConfig catches empty trust name and invalid network IP', () => {
  const valid = validateConfig(DEFAULT_CONFIG);
  assert.deepEqual(valid, {});

  const invalid = validateConfig({
    ...DEFAULT_CONFIG,
    trust: { ...DEFAULT_CONFIG.trust, organizationName: '   ' },
    connectivity: {
      ...DEFAULT_CONFIG.connectivity,
      interfaceType: 'network',
      networkIp: 'not-an-ip',
      networkPort: 99999,
    },
  });
  assert.ok(invalid.organizationName);
  assert.ok(invalid.networkIp);
  assert.ok(invalid.networkPort);
});

test('validateReceiptDraft rejects empty donor or zero amount', () => {
  assert.deepEqual(validateReceiptDraft(REFERENCE_RECEIPT_DRAFT), {});

  const invalid = validateReceiptDraft({
    ...REFERENCE_RECEIPT_DRAFT,
    donorName: '',
    amount: '0',
  });
  assert.ok(invalid.donorName);
  assert.ok(invalid.amount);
});

test('buildEscPosBytes emits valid ESC/POS init, QR, feed, and cut commands', () => {
  assert.equal(getThermalColumns(58), 32);
  assert.equal(getThermalColumns(80), 48);
  assert.equal(getThermalColumns(110), 64);

  const bytes = buildEscPosBytes(DEFAULT_CONFIG, REFERENCE_RECEIPT_DRAFT);
  // Starts with ESC @ (0x1B 0x40)
  assert.equal(bytes[0], 0x1b);
  assert.equal(bytes[1], 0x40);
  // Ends with partial cut GS V 66 0 (0x1D 0x56 0x42 0x00)
  assert.equal(bytes[bytes.length - 4], 0x1d);
  assert.equal(bytes[bytes.length - 3], 0x56);
  assert.equal(bytes[bytes.length - 2], 0x42);
  assert.equal(bytes[bytes.length - 1], 0x00);

  const text = buildThermalPlainText(DEFAULT_CONFIG, REFERENCE_RECEIPT_DRAFT);
  assert.match(text, /PAATHALA SEMBU MURUGAN CHARITABLE TRUST/);
  assert.match(text, /RAJESH/);
  assert.match(text, /2,500\.00/);
});

test('voiceParser parses full hands-free receipt command with numeric amount and print action', () => {
  const parsed = parseVoiceCommand(
    'Donor Lakshmi Narayanan, amount 5000, PAN ABCDE1234F, by UPI, switch to 80mm thermal, print receipt',
  );
  assert.equal(parsed.donorName, 'LAKSHMI NARAYANAN');
  assert.equal(parsed.amount, '5000');
  assert.equal(parsed.donorPan, 'ABCDE1234F');
  assert.equal(parsed.paymentMode, 'UPI');
  assert.equal(parsed.outputMode, 'thermal');
  assert.equal(parsed.thermalWidthMm, 80);
  assert.equal(parsed.action, 'print');
});

test('voiceParser converts spoken English numbers and mode switches', () => {
  assert.equal(wordsToNumber('two thousand five hundred'), 2500);
  assert.equal(wordsToNumber('one lakh ten thousand'), 110000);

  const parsed = parseVoiceCommand(
    'Received from Karthik amount two thousand five hundred rupees by ICICI switch to A4 printout 2 copies',
  );
  assert.equal(parsed.donorName, 'KARTHIK');
  assert.equal(parsed.amount, '2500');
  assert.equal(parsed.paymentMode, 'ICICI');
  assert.equal(parsed.outputMode, 'standard');
  assert.equal(parsed.standardSize, 'A4');
  assert.equal(parsed.copies, 2);
  assert.equal(parsed.action, 'none');
});

test('exportHistoryToCsv outputs valid CSV rows', () => {
  const csv = exportHistoryToCsv(SEED_HISTORY);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^Receipt No,Date,Donor Name/);
  assert.match(lines[2], /RAJESH,AMTP12345,2500\.00,ICICI/);
});

test('buildWindowsQuickInstallerBat creates valid CRLF batch script with Edge/Chrome shortcut creation', () => {
  const bat = buildWindowsQuickInstallerBat('https://example.com/app', 'MudraPrint');
  assert.match(bat, /@echo off\r\n/);
  assert.match(bat, /set "APP_URL=https:\/\/example\.com\/app"/);
  assert.match(bat, /msedge\.exe/);
  assert.match(bat, /CreateShortcut/);
  assert.match(bat, /--app=/);
});
