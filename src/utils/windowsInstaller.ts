import type { AuthStatusInfo, AuthUser } from '../types/receipt';

/**
 * Generates a ready-to-run Windows batch installer script that pins the app
 * to the Windows Desktop and Start Menu as a standalone frameless desktop app
 * using Microsoft Edge or Google Chrome (--app mode).
 */
export function buildWindowsQuickInstallerBat(appUrl: string, appTitle = 'Automystics'): string {
  const safeUrl = (appUrl || 'http://localhost:3000').replace(/["^&|<>%]/g, '');
  const safeTitle = appTitle.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Automystics';

  return [
    '@echo off',
    'setlocal',
    `title ${safeTitle} - Windows Desktop Installer`,
    'echo ==========================================================',
    `echo   Installing ${safeTitle} as a Windows Desktop Application`,
    'echo ==========================================================',
    'echo.',
    'set "BROWSER="',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"',
    '',
    'if not defined BROWSER (',
    '  echo [ERROR] Microsoft Edge or Google Chrome was not found.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    `set "APP_URL=${safeUrl}"`,
    `set "SHORTCUT_NAME=${safeTitle}.lnk"`,
    'set "DESKTOP_DIR=%USERPROFILE%\\Desktop"',
    'set "STARTMENU_DIR=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs"',
    '',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command ^',
    '  "$ws = New-Object -ComObject WScript.Shell; ^',
    '   foreach ($dir in @($env:DESKTOP_DIR, $env:STARTMENU_DIR)) { ^',
    '     if (Test-Path $dir) { ^',
    '       $sc = $ws.CreateShortcut((Join-Path $dir $env:SHORTCUT_NAME)); ^',
    '       $sc.TargetPath = $env:BROWSER; ^',
    '       $sc.Arguments = \'--app=\' + $env:APP_URL; ^',
    `       $sc.Description = '${safeTitle} Trust Receipt & Thermal Printer'; ^`,
    '       $sc.Save(); ^',
    '     } ^',
    '   }"',
    '',
    'echo.',
    `echo [OK] ${safeTitle} Desktop and Start Menu shortcuts created!`,
    `echo Launching ${safeTitle} desktop window...`,
    'start "" "%BROWSER%" "--app=%APP_URL%"',
    'exit /b 0',
  ].join('\r\n');
}

export interface DesktopPrinterEntry {
  name: string;
  displayName: string;
  isDefault: boolean;
  status: number;
}

export interface DesktopAuthBridge {
  status: () => Promise<AuthStatusInfo>;
  setup: (payload: {
    username: string;
    password: string;
    displayName: string;
  }) => Promise<{ ok: boolean; error?: string; token?: string; user?: AuthUser }>;
  login: (payload: {
    username: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; token?: string; user?: AuthUser }>;
  logout: (token: string | null) => Promise<{ ok: boolean }>;
  changePassword: (payload: {
    token: string;
    currentPassword: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  listOperators: (token: string) => Promise<{
    ok: boolean;
    error?: string;
    operators?: AuthUser[];
  }>;
  addOperator: (payload: {
    token: string;
    username: string;
    password: string;
    displayName: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  removeOperator: (payload: {
    token: string;
    username: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export interface DesktopAppBridge {
  isElectron: boolean;
  platform: string;
  setTitle: (title: string) => Promise<void>;
  getPrinters: () => Promise<DesktopPrinterEntry[]>;
  printSilent: (options: {
    silent: boolean;
    deviceName?: string;
    copies?: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  auth: DesktopAuthBridge;
}

export function getDesktopBridge(): DesktopAppBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { desktopApp?: DesktopAppBridge }).desktopApp;
  return bridge?.isElectron ? bridge : null;
}

export function slugifyAppName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'receipt-studio';
}
