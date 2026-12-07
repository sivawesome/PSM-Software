import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import type { AppBranding, AuthStatusInfo } from '../types/receipt';

interface LoginViewProps {
  branding: AppBranding;
  organizationName: string;
  authStatus: AuthStatusInfo;
  isLoading: boolean;
  authError: string;
  onClearError: () => void;
  onSetupFirstAdmin: (username: string, password: string, displayName: string) => Promise<boolean>;
  onLogin: (username: string, password: string) => Promise<boolean>;
}

const INPUT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-700/15 transition-colors';

export function LoginView({
  branding,
  organizationName,
  authStatus,
  isLoading,
  authError,
  onClearError,
  onSetupFirstAdmin,
  onLogin,
}: LoginViewProps) {
  const [username, setUsername] = useState('admin');
  const [displayName, setDisplayName] = useState('Administrator');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isFirstRunSetup = !authStatus.initialized;
  const displayedError = localError || authError;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearError();

    if (!username.trim()) {
      setLocalError('Please enter a username.');
      return;
    }
    if (!password) {
      setLocalError('Please enter a password.');
      return;
    }

    if (isFirstRunSetup) {
      if (password.length < 6) {
        setLocalError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      await onSetupFirstAdmin(username.trim(), password, displayName.trim() || username.trim());
      setSubmitting(false);
      return;
    }

    setSubmitting(true);
    await onLogin(username.trim(), password);
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F3F4F6] text-slate-900 px-4 py-8">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-[440px] rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          {/* Windows Fluent Header Strip */}
          <div className="border-b border-slate-200 bg-slate-50/80 px-6 py-5">
            <div className="flex items-center gap-3">
              <img src="/icon.svg" alt="" className="h-9 w-9 rounded-lg shrink-0" />
              <div className="min-w-0">
                <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 truncate">
                  {branding.appName || 'Automystics'}
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {branding.appSubtitle || 'Trust Receipt & Thermal Printer'}
                </p>
              </div>
            </div>
            {organizationName && (
              <p className="mt-3 text-[11px] font-semibold tracking-tight text-red-700 uppercase truncate">
                {organizationName}
              </p>
            )}
          </div>

          <div className="p-6">
            {isLoading ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Checking operator credentials...
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <div className="flex items-center gap-2 text-slate-900">
                    {isFirstRunSetup ? (
                      <UserPlus className="h-4 w-4 text-red-700" />
                    ) : (
                      <Lock className="h-4 w-4 text-red-700" />
                    )}
                    <h2 className="text-base font-semibold">
                      {isFirstRunSetup
                        ? 'Create First Administrator Account'
                        : branding.loginHeading || 'Operator Sign In'}
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {isFirstRunSetup
                      ? 'Set your local Windows operator credentials to lock receipt printing and setup access.'
                      : branding.loginSubheading ||
                        'Sign in to configure trust settings, manage printers, and issue receipts.'}
                  </p>
                </div>

                {displayedError && (
                  <div
                    role="alert"
                    className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                  >
                    {displayedError}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Operator Username
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin"
                      className={INPUT_CLASS}
                    />
                  </div>

                  {isFirstRunSetup && (
                    <div>
                      <label
                        htmlFor="login-display-name"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Operator Display Name
                      </label>
                      <input
                        id="login-display-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Temple Counter Admin"
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isFirstRunSetup ? 'Create Password (min 6 characters)' : 'Password'}
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isFirstRunSetup ? 'Choose a strong password' : 'Enter password'}
                        className={`${INPUT_CLASS} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {isFirstRunSetup && (
                    <div>
                      <label
                        htmlFor="login-confirm-password"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Confirm Password
                      </label>
                      <input
                        id="login-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {isFirstRunSetup ? (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        <span>{submitting ? 'Creating Account...' : 'Create Admin & Sign In'}</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="h-4 w-4" />
                        <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                      </>
                    )}
                  </button>
                </form>

                {authStatus.envPasscodeActive && (
                  <p className="mt-4 text-[11px] text-slate-500 text-center">
                    Administrator login is active for username <span className="font-mono text-slate-700">admin</span>.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="mt-6 text-center text-[11px] text-slate-500">
        {branding.appName || 'Automystics'} · Standalone Windows &amp; iOS Receipt Studio
      </footer>
    </div>
  );
}
