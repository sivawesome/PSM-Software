import { useCallback, useEffect, useState } from 'react';
import type { AuthStatusInfo, AuthUser } from '../types/receipt';
import { getDesktopBridge } from '../utils/windowsInstaller';

export function useAuth() {
  const [status, setStatus] = useState<AuthStatusInfo>({
    initialized: false,
    envPasscodeActive: false,
    operatorCount: 0,
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  // Session token kept strictly in JS/React memory (never persisted to localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const desktopBridge = getDesktopBridge();

  const refreshStatus = useCallback(async () => {
    try {
      if (desktopBridge) {
        const st = await desktopBridge.auth.status();
        setStatus(st);
      } else {
        const res = await fetch('/api/auth/status');
        if (res.ok) {
          const data = (await res.json()) as AuthStatusInfo;
          setStatus(data);
        }
      }
    } catch {
      // keep default state if offline during boot
    } finally {
      setIsLoading(false);
    }
  }, [desktopBridge]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const setupFirstAdmin = useCallback(
    async (username: string, password: string, displayName: string): Promise<boolean> => {
      setError('');
      try {
        if (desktopBridge) {
          const res = await desktopBridge.auth.setup({ username, password, displayName });
          if (!res.ok || !res.token || !res.user) {
            setError(res.error || 'Unable to create administrator account.');
            return false;
          }
          setToken(res.token);
          setUser(res.user);
          await refreshStatus();
          return true;
        }

        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, displayName }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setError(data.error || 'Unable to create administrator account.');
          return false;
        }
        setToken(data.token);
        setUser(data.user);
        await refreshStatus();
        return true;
      } catch {
        setError('Unable to reach authentication service.');
        return false;
      }
    },
    [desktopBridge, refreshStatus],
  );

  const login = useCallback(
    async (username: string, password: string): Promise<boolean> => {
      setError('');
      try {
        if (desktopBridge) {
          const res = await desktopBridge.auth.login({ username, password });
          if (!res.ok || !res.token || !res.user) {
            setError(res.error || 'Invalid username or password.');
            return false;
          }
          setToken(res.token);
          setUser(res.user);
          return true;
        }

        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setError(data.error || 'Invalid username or password.');
          return false;
        }
        setToken(data.token);
        setUser(data.user);
        return true;
      } catch {
        setError('Unable to reach authentication service.');
        return false;
      }
    },
    [desktopBridge],
  );

  const logout = useCallback(async () => {
    const activeToken = token;
    setToken(null);
    setUser(null);
    setError('');
    try {
      if (desktopBridge) {
        await desktopBridge.auth.logout(activeToken);
      } else if (activeToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
        });
      }
    } catch {
      // ignore network errors on logout
    }
    await refreshStatus();
  }, [desktopBridge, refreshStatus, token]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: 'Please sign in first.' };
      try {
        if (desktopBridge) {
          return await desktopBridge.auth.changePassword({ token, currentPassword, newPassword });
        }
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        return res.ok ? { ok: true } : { ok: false, error: data.error || 'Password update failed.' };
      } catch {
        return { ok: false, error: 'Unable to reach authentication service.' };
      }
    },
    [desktopBridge, token],
  );

  const listOperators = useCallback(async (): Promise<AuthUser[]> => {
    if (!token) return [];
    try {
      if (desktopBridge) {
        const res = await desktopBridge.auth.listOperators(token);
        return res.ok && res.operators ? res.operators : [];
      }
      const res = await fetch('/api/auth/operators', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { operators?: AuthUser[] };
      return data.operators || [];
    } catch {
      return [];
    }
  }, [desktopBridge, token]);

  const addOperator = useCallback(
    async (
      username: string,
      password: string,
      displayName: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: 'Authentication required.' };
      try {
        if (desktopBridge) {
          return await desktopBridge.auth.addOperator({ token, username, password, displayName });
        }
        const res = await fetch('/api/auth/operators', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ username, password, displayName }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        return res.ok ? { ok: true } : { ok: false, error: data.error || 'Could not add operator.' };
      } catch {
        return { ok: false, error: 'Unable to reach authentication service.' };
      }
    },
    [desktopBridge, token],
  );

  const removeOperator = useCallback(
    async (username: string): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: 'Authentication required.' };
      try {
        if (desktopBridge) {
          return await desktopBridge.auth.removeOperator({ token, username });
        }
        const res = await fetch(`/api/auth/operators/${encodeURIComponent(username)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        return res.ok
          ? { ok: true }
          : { ok: false, error: data.error || 'Could not remove operator.' };
      } catch {
        return { ok: false, error: 'Unable to reach authentication service.' };
      }
    },
    [desktopBridge, token],
  );

  return {
    status,
    user,
    token,
    isLoading,
    error,
    clearError: () => setError(''),
    setupFirstAdmin,
    login,
    logout,
    changePassword,
    listOperators,
    addOperator,
    removeOperator,
  };
}
