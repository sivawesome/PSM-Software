export type OutputMode = 'standard' | 'thermal';

export type StandardPaperSize = 'A4' | 'A5' | 'Half-A4' | 'Letter' | 'Custom';

export type ThermalWidthMm = 58 | 80 | 110;

export type PageOrientation = 'portrait' | 'landscape';

export type ThermalDensity = 'light' | 'normal' | 'dark';

export type BorderStyle = 'classic' | 'double' | 'dashed' | 'none';

export type PlatformTarget = 'auto' | 'windows' | 'ios';

export type ConnectionInterface = 'system' | 'bluetooth' | 'usb' | 'network';

export type NetworkProtocol = 'escpos-raw' | 'airprint-ipp';

export type EscPosEncoding = 'UTF-8' | 'CP437' | 'RASTER';

export type QrPayloadMode = 'verification' | 'upi';

export type AppView = 'setup' | 'workspace' | 'history' | 'devices';

export interface AppBranding {
  appName: string;
  appSubtitle: string;
  loginHeading: string;
  loginSubheading: string;
  printButtonLabel: string;
  setupNavLabel: string;
  workspaceNavLabel: string;
  historyNavLabel: string;
  devicesNavLabel: string;
}

export interface TrustProfile {
  topBlessing: string;
  organizationName: string;
  receiptTitle: string;
  bottomBlessing: string;
  bookNo: string;
  regNo: string;
  trustPan: string;
  addressLine1: string;
  addressLine2: string;
  contactPrimary: string;
  contactSecondary: string;
  currencyPrefix: string;
  qrMode: QrPayloadMode;
  upiId: string;
  // Editable receipt field labels so every visible label can be customized in Setup
  bookNoLabel: string;
  regNoLabel: string;
  trustPanLabel: string;
  receiptNoLabel: string;
  receiptDateLabel: string;
  receivedFromLabel: string;
  donorPanLabel: string;
  paymentPrefixLabel: string;
  amountBoxLabel: string;
  contactHeadingLabel: string;
  signatureLabel: string;
}

export interface PageMarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PaperSettings {
  outputMode: OutputMode;
  standardSize: StandardPaperSize;
  thermalWidthMm: ThermalWidthMm;
  customWidthMm: number;
  customHeightMm: number;
  orientation: PageOrientation;
  marginsMm: PageMarginsMm;
  copies: number;
  fontScale: number;
  thermalDensity: ThermalDensity;
  autoCut: boolean;
  feedLines: number;
  openCashDrawer: boolean;
}

export interface LayoutSettings {
  borderStyle: BorderStyle;
  headerAccentColor: string;
  showTopBlessing: boolean;
  showQrCode: boolean;
  showDonorPan: boolean;
  showSignature: boolean;
  showContacts: boolean;
  showFooterBlessing: boolean;
  showDuplicateCopy: boolean;
  autoIncrementReceiptNo: boolean;
}

export interface ConnectivitySettings {
  platform: PlatformTarget;
  interfaceType: ConnectionInterface;
  printerName: string;
  bluetoothServiceUuid: string;
  bluetoothCharUuid: string;
  usbBaudRate: number;
  usbVendorId: string;
  usbProductId: string;
  networkIp: string;
  networkPort: number;
  networkProtocol: NetworkProtocol;
  encoding: EscPosEncoding;
  timeoutMs: number;
}

export interface AppConfig {
  branding: AppBranding;
  trust: TrustProfile;
  paper: PaperSettings;
  layout: LayoutSettings;
  connectivity: ConnectivitySettings;
  setupCompleted: boolean;
  nextReceiptNo: number;
}

export interface ReceiptDraft {
  receiptNo: string;
  receiptDate: string; // DD-MM-YYYY
  donorName: string;
  donorPan: string;
  amount: string;
  paymentMode: string;
  remarks: string;
}

export interface ReceiptRecord extends ReceiptDraft {
  id: string;
  amountNumeric: number;
  printedMode: OutputMode;
  paperLabel: string;
  copiesPrinted: number;
  createdAt: string;
}

export interface ValidationErrors {
  [field: string]: string;
}

export interface ConnectedDeviceInfo {
  interfaceType: ConnectionInterface;
  name: string;
  detail: string;
  connectedAt: string;
}

export interface AuthUser {
  username: string;
  displayName: string;
  role: 'admin' | 'operator';
}

export interface AuthStatusInfo {
  initialized: boolean;
  envPasscodeActive: boolean;
  operatorCount: number;
}
