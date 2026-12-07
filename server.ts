import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { AuthManager, type StoredOperator } from './src/server/authStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Store only salted scrypt hashes in local app data directory (never plaintext passwords)
const DATA_DIR = path.resolve(__dirname, '.data');
const AUTH_FILE = path.join(DATA_DIR, 'operators.json');

function loadPersistedOperators(): StoredOperator[] {
  try {
    if (!fs.existsSync(AUTH_FILE)) return [];
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredOperator[]) : [];
  } catch {
    return [];
  }
}

function savePersistedOperators(operators: StoredOperator[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(AUTH_FILE, JSON.stringify(operators, null, 2), { mode: 0o600 });
  } catch {
    // ignore read-only fs errors in restricted environments
  }
}

const auth = new AuthManager({
  envPasscode: process.env.ADMIN_PASSCODE,
  initialOperators: loadPersistedOperators(),
  onPersist: savePersistedOperators,
});

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Auth status (public metadata only: whether first-run setup is needed)
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json(auth.getStatus());
  });

  // One-time first-run admin account claim
  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : username;

    const result = auth.claimFirstAdmin(username, password, displayName);
    if (!result.ok || !result.session) {
      res.status(400).json({ error: result.error || 'Setup failed.' });
      return;
    }

    res.status(201).json({
      token: result.session.token,
      user: {
        username: result.session.username,
        displayName: result.session.displayName,
        role: result.session.role,
      },
    });
  });

  // Operator login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const result = auth.login(username, password);
    if (!result.ok || !result.session) {
      res.status(401).json({ error: result.error || 'Invalid credentials.' });
      return;
    }

    res.json({
      token: result.session.token,
      user: {
        username: result.session.username,
        displayName: result.session.displayName,
        role: result.session.role,
      },
    });
  });

  // Verify active Bearer session
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const session = auth.verifyToken(token);
    if (!session) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({
      user: {
        username: session.username,
        displayName: session.displayName,
        role: session.role,
      },
    });
  });

  // Logout (revokes server-side token)
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    auth.logout(token);
    res.json({ ok: true });
  });

  // Change current operator password
  app.post('/api/auth/change-password', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    const result = auth.changePassword(token, currentPassword, newPassword);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // List local counter operators (authenticated)
  app.get('/api/auth/operators', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const result = auth.listOperators(token);
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json({ operators: result.operators });
  });

  // Add counter operator (admin only)
  app.post('/api/auth/operators', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : username;

    const result = auth.addOperator(token, username, password, displayName);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true });
  });

  // Remove counter operator (admin only)
  app.delete('/api/auth/operators/:username', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const targetUsername = typeof req.params.username === 'string' ? req.params.username : '';
    const result = auth.removeOperator(token, targetUsername);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR !== 'true' ? { server: httpServer } : false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
