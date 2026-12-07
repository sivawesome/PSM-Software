import crypto from 'crypto';

export interface StoredOperator {
  username: string;
  displayName: string;
  role: 'admin' | 'operator';
  salt: string;
  hash: string;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  username: string;
  displayName: string;
  role: 'admin' | 'operator';
  createdAt: number;
}

export interface AuthStatus {
  initialized: boolean;
  envPasscodeActive: boolean;
  operatorCount: number;
}

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  const candidate = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidate, expectedBuf);
}

export function constantTimeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

/**
 * Pure, deterministic AuthManager used by Express (server.ts) and unit tests.
 * Supports optional env ADMIN_PASSCODE override + first-run admin setup claim +
 * multi-operator management + in-memory Bearer sessions.
 */
export class AuthManager {
  private operators: Map<string, StoredOperator> = new Map();
  private sessions: Map<string, AuthSession> = new Map();
  private readonly envPasscode: string;
  private readonly persistCallback?: (operators: StoredOperator[]) => void;

  constructor(options?: {
    envPasscode?: string;
    initialOperators?: StoredOperator[];
    onPersist?: (operators: StoredOperator[]) => void;
  }) {
    this.envPasscode = (options?.envPasscode || '').trim();
    this.persistCallback = options?.onPersist;
    if (options?.initialOperators) {
      for (const op of options.initialOperators) {
        this.operators.set(normalizeUsername(op.username), op);
      }
    }
  }

  private persist() {
    if (this.persistCallback) {
      this.persistCallback(Array.from(this.operators.values()));
    }
  }

  getStatus(): AuthStatus {
    return {
      initialized: this.envPasscode.length > 0 || this.operators.size > 0,
      envPasscodeActive: this.envPasscode.length > 0,
      operatorCount: this.operators.size,
    };
  }

  /**
   * One-time first-run admin claim. Locked once any operator exists or ADMIN_PASSCODE is set.
   */
  claimFirstAdmin(usernameRaw: string, password: string, displayNameRaw?: string): {
    ok: boolean;
    error?: string;
    session?: AuthSession;
  } {
    if (this.envPasscode.length > 0) {
      return { ok: false, error: 'Admin passcode is managed via environment configuration.' };
    }
    if (this.operators.size > 0) {
      return { ok: false, error: 'Admin account is already initialized. Please sign in.' };
    }

    const username = normalizeUsername(usernameRaw);
    if (username.length < 3 || username.length > 32) {
      return { ok: false, error: 'Username must be 3–32 characters (letters, numbers, ., _, -).' };
    }
    if (!password || password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters long.' };
    }

    const { salt, hash } = hashPassword(password);
    const op: StoredOperator = {
      username,
      displayName: (displayNameRaw || username).trim().slice(0, 48),
      role: 'admin',
      salt,
      hash,
      createdAt: new Date().toISOString(),
    };
    this.operators.set(username, op);
    this.persist();

    const session = this.createSession(op.username, op.displayName, op.role);
    return { ok: true, session };
  }

  login(usernameRaw: string, password: string): {
    ok: boolean;
    error?: string;
    session?: AuthSession;
  } {
    const username = normalizeUsername(usernameRaw);
    if (!username || !password) {
      return { ok: false, error: 'Enter both username and password.' };
    }

    // Environment ADMIN_PASSCODE always overrides fallback claim for 'admin'
    if (this.envPasscode.length > 0 && username === 'admin') {
      if (constantTimeEqualString(password, this.envPasscode)) {
        const session = this.createSession('admin', 'Administrator', 'admin');
        return { ok: true, session };
      }
      return { ok: false, error: 'Invalid username or password.' };
    }

    const op = this.operators.get(username);
    if (!op || !verifyPassword(password, op.salt, op.hash)) {
      return { ok: false, error: 'Invalid username or password.' };
    }

    const session = this.createSession(op.username, op.displayName, op.role);
    return { ok: true, session };
  }

  private createSession(
    username: string,
    displayName: string,
    role: 'admin' | 'operator',
  ): AuthSession {
    const token = crypto.randomBytes(32).toString('hex');
    const session: AuthSession = {
      token,
      username,
      displayName,
      role,
      createdAt: Date.now(),
    };
    this.sessions.set(token, session);
    return session;
  }

  verifyToken(token: string | undefined | null): AuthSession | null {
    if (!token) return null;
    return this.sessions.get(token) ?? null;
  }

  logout(token: string | undefined | null): void {
    if (!token) return;
    this.sessions.delete(token);
  }

  changePassword(
    token: string,
    currentPassword: string,
    newPassword: string,
  ): { ok: boolean; error?: string } {
    const session = this.verifyToken(token);
    if (!session) {
      return { ok: false, error: 'Authentication required.' };
    }
    if (this.envPasscode.length > 0 && session.username === 'admin') {
      return {
        ok: false,
        error: 'Admin passcode is configured via environment secret and cannot be changed in-app.',
      };
    }
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters long.' };
    }
    const op = this.operators.get(session.username);
    if (!op || !verifyPassword(currentPassword, op.salt, op.hash)) {
      return { ok: false, error: 'Current password is incorrect.' };
    }

    const { salt, hash } = hashPassword(newPassword);
    this.operators.set(op.username, { ...op, salt, hash });
    this.persist();
    return { ok: true };
  }

  listOperators(token: string): {
    ok: boolean;
    error?: string;
    operators?: Array<{ username: string; displayName: string; role: 'admin' | 'operator' }>;
  } {
    const session = this.verifyToken(token);
    if (!session) return { ok: false, error: 'Authentication required.' };
    return {
      ok: true,
      operators: Array.from(this.operators.values()).map((op) => ({
        username: op.username,
        displayName: op.displayName,
        role: op.role,
      })),
    };
  }

  addOperator(
    token: string,
    usernameRaw: string,
    password: string,
    displayNameRaw: string,
  ): { ok: boolean; error?: string } {
    const session = this.verifyToken(token);
    if (!session || session.role !== 'admin') {
      return { ok: false, error: 'Only an administrator can add counter operators.' };
    }
    const username = normalizeUsername(usernameRaw);
    if (username.length < 3 || username.length > 32) {
      return { ok: false, error: 'Username must be 3–32 characters.' };
    }
    if (this.envPasscode.length > 0 && username === 'admin') {
      return { ok: false, error: 'The "admin" account is managed via environment configuration.' };
    }
    if (this.operators.has(username)) {
      return { ok: false, error: `Operator "${username}" already exists.` };
    }
    if (!password || password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    const { salt, hash } = hashPassword(password);
    this.operators.set(username, {
      username,
      displayName: (displayNameRaw || username).trim().slice(0, 48),
      role: 'operator',
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });
    this.persist();
    return { ok: true };
  }

  removeOperator(token: string, usernameRaw: string): { ok: boolean; error?: string } {
    const session = this.verifyToken(token);
    if (!session || session.role !== 'admin') {
      return { ok: false, error: 'Only an administrator can remove operators.' };
    }
    const username = normalizeUsername(usernameRaw);
    if (username === session.username) {
      return { ok: false, error: 'You cannot remove the currently signed-in account.' };
    }
    if (!this.operators.has(username)) {
      return { ok: false, error: 'Operator not found.' };
    }
    this.operators.delete(username);
    // Revoke active sessions for removed user
    for (const [tok, sess] of this.sessions.entries()) {
      if (sess.username === username) {
        this.sessions.delete(tok);
      }
    }
    this.persist();
    return { ok: true };
  }
}
