import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral in-memory HMAC signing secret if SHOP_SESSION_SECRET env is not set
const SESSION_SIGNING_SECRET =
  process.env.SHOP_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_STORE_PATH = path.join(DATA_DIR, 'shop-auth.json');
const WORKSPACE_STORE_PATH = path.join(DATA_DIR, 'shop-workspace.json');

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  passwordHash: string;
  claimedAt: string;
}

interface ShopTokenPayload {
  sub: string;
  role: 'shop_owner';
  iat: number;
  exp: number;
}

interface WorkspaceStore {
  credits: Record<string, Record<string, unknown>>;
  bills: Record<string, Record<string, unknown>>;
  inventory: Record<string, Record<string, unknown>>;
  nalavariyam: Record<string, Record<string, unknown>>;
}

interface AuthenticatedShopRequest extends Request {
  shopAdmin?: ShopTokenPayload;
}

// Simple per-IP rate limiter for auth endpoints
const authAttemptBuckets = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 10 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 20;

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = authAttemptBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    authAttemptBuckets.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return true;
  }
  if (bucket.count >= AUTH_MAX_ATTEMPTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readClaimedAdmin(): ClaimedAdminRecord | null {
  try {
    if (!fs.existsSync(AUTH_STORE_PATH)) return null;
    const raw = fs.readFileSync(AUTH_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ClaimedAdminRecord>;
    if (
      typeof parsed.username === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.passwordHash === 'string'
    ) {
      return {
        username: parsed.username,
        salt: parsed.salt,
        passwordHash: parsed.passwordHash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeClaimedAdminExclusive(record: ClaimedAdminRecord): void {
  ensureDataDir();
  fs.writeFileSync(AUTH_STORE_PATH, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
    flag: 'wx',
  });
}

function readWorkspace(): WorkspaceStore {
  try {
    if (!fs.existsSync(WORKSPACE_STORE_PATH)) {
      return { credits: {}, bills: {}, inventory: {}, nalavariyam: {} };
    }
    const raw = fs.readFileSync(WORKSPACE_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<WorkspaceStore>;
    return {
      credits:
        parsed.credits && typeof parsed.credits === 'object' ? parsed.credits : {},
      bills: parsed.bills && typeof parsed.bills === 'object' ? parsed.bills : {},
      inventory:
        parsed.inventory && typeof parsed.inventory === 'object' ? parsed.inventory : {},
      nalavariyam:
        parsed.nalavariyam && typeof parsed.nalavariyam === 'object'
          ? parsed.nalavariyam
          : {},
    };
  } catch {
    return { credits: {}, bills: {}, inventory: {}, nalavariyam: {} };
  }
}

function writeWorkspace(store: WorkspaceStore): void {
  ensureDataDir();
  const tmpPath = `${WORKSPACE_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, WORKSPACE_STORE_PATH);
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyScryptPassword(
  password: string,
  salt: string,
  expectedHex: string
): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signShopToken(username: string): string {
  const now = Date.now();
  const payload: ShopTokenPayload = {
    sub: username,
    role: 'shop_owner',
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyShopToken(token: string): ShopTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<ShopTokenPayload>;
    if (
      payload.role !== 'shop_owner' ||
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Date.now()
    ) {
      return null;
    }
    return payload as ShopTokenPayload;
  } catch {
    return null;
  }
}

function requireShopBearerAuth(
  req: AuthenticatedShopRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Shop authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyShopToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.shopAdmin = payload;
  next();
}

function sanitizeDocKey(raw: string, maxLen = 128): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, maxLen);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---------------------------------------------------------------------------
  // Shop Admin Authentication Routes
  // ---------------------------------------------------------------------------
  app.get('/api/shop-auth/status', (_req, res) => {
    const envUser = (process.env.SHOP_ADMIN_USERNAME ?? '').trim();
    const envPass = process.env.SHOP_ADMIN_PASSWORD ?? '';
    if (envUser.length > 0 && envPass.length > 0) {
      res.json({ configured: true, setupRequired: false, mode: 'env' });
      return;
    }
    const claimed = readClaimedAdmin();
    if (claimed) {
      res.json({ configured: true, setupRequired: false, mode: 'claimed' });
      return;
    }
    res.json({ configured: false, setupRequired: true, mode: 'setup' });
  });

  app.post('/api/shop-auth/setup', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes before trying again.',
      });
      return;
    }

    const envPass = process.env.SHOP_ADMIN_PASSWORD ?? '';
    if (envPass.length > 0) {
      res.status(409).json({
        error: 'Shop credentials are already managed by environment secrets.',
      });
      return;
    }

    if (readClaimedAdmin()) {
      res.status(409).json({
        error: 'Shop admin account has already been claimed. Please sign in instead.',
      });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (username.length < 3 || username.length > 60 || !/^[a-zA-Z0-9_@.-]+$/.test(username)) {
      res.status(400).json({
        error: 'Username must be 3-60 characters (letters, numbers, _, ., -, @).',
      });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({
        error: 'Password must be between 6 and 100 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');

    try {
      writeClaimedAdminExclusive({
        username,
        salt,
        passwordHash,
        claimedAt: new Date().toISOString(),
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'EEXIST'
      ) {
        res.status(409).json({
          error: 'Shop admin account has already been claimed. Please sign in instead.',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to store shop admin credentials.' });
      return;
    }

    const token = signShopToken(username);
    res.status(201).json({ token, username });
  });

  app.post('/api/shop-auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many login attempts. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Please enter both username and password.' });
      return;
    }

    const envUser = (process.env.SHOP_ADMIN_USERNAME ?? '').trim();
    const envPass = process.env.SHOP_ADMIN_PASSWORD ?? '';

    if (envUser.length > 0 && envPass.length > 0) {
      const userOk = safeEqualStrings(username, envUser);
      const passOk = safeEqualStrings(password, envPass);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Incorrect shop username or password.' });
        return;
      }
      const token = signShopToken(envUser);
      res.json({ token, username: envUser });
      return;
    }

    const claimed = readClaimedAdmin();
    if (!claimed) {
      res.status(409).json({
        error: 'Shop admin credentials have not been set up yet.',
        setupRequired: true,
      });
      return;
    }

    const userOk = safeEqualStrings(username, claimed.username);
    const passOk = verifyScryptPassword(password, claimed.salt, claimed.passwordHash);
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Incorrect shop username or password.' });
      return;
    }

    const token = signShopToken(claimed.username);
    res.json({ token, username: claimed.username });
  });

  app.get(
    '/api/shop-auth/me',
    requireShopBearerAuth,
    (req: AuthenticatedShopRequest, res) => {
      res.json({
        authenticated: true,
        username: req.shopAdmin?.sub ?? '',
      });
    }
  );

  // ---------------------------------------------------------------------------
  // Authenticated Shop Workspace Data Routes (Bearer-Protected Fallback Mode)
  // ---------------------------------------------------------------------------
  app.get('/api/shop-data/workspace', requireShopBearerAuth, (_req, res) => {
    const store = readWorkspace();
    res.json({
      credits: store.credits,
      bills: Object.values(store.bills),
      inventory: Object.values(store.inventory),
      nalavariyam: Object.values(store.nalavariyam),
    });
  });

  app.put('/api/shop-data/credits/:phone', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.phone, 20);
    const body = req.body as Record<string, unknown> | undefined;
    if (!key || !body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid credit record.' });
      return;
    }
    const store = readWorkspace();
    store.credits[key] = { ...body, phone: key };
    writeWorkspace(store);
    res.json({ ok: true });
  });

  app.delete('/api/shop-data/credits/:phone', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.phone, 20);
    if (!key) {
      res.status(400).json({ error: 'Invalid phone key.' });
      return;
    }
    const store = readWorkspace();
    delete store.credits[key];
    writeWorkspace(store);
    res.json({ ok: true });
  });

  app.put('/api/shop-data/bills/:billNo', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.billNo, 64);
    const body = req.body as Record<string, unknown> | undefined;
    if (!key || !body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid bill record.' });
      return;
    }
    const store = readWorkspace();
    store.bills[key] = {
      ...body,
      createdAtMillis:
        typeof body.createdAtMillis === 'number' ? body.createdAtMillis : Date.now(),
    };
    writeWorkspace(store);
    res.json({ ok: true });
  });

  app.delete('/api/shop-data/bills/:billNo', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.billNo, 64);
    if (!key) {
      res.status(400).json({ error: 'Invalid bill number.' });
      return;
    }
    const store = readWorkspace();
    delete store.bills[key];
    writeWorkspace(store);
    res.json({ ok: true });
  });

  app.put('/api/shop-data/inventory/:id', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.id, 128);
    const body = req.body as Record<string, unknown> | undefined;
    if (!key || !body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid inventory item.' });
      return;
    }
    const store = readWorkspace();
    store.inventory[key] = {
      ...body,
      id: key,
      createdAtMillis:
        typeof body.createdAtMillis === 'number' ? body.createdAtMillis : Date.now(),
    };
    writeWorkspace(store);
    res.json({ ok: true });
  });

  app.delete('/api/shop-data/inventory/:id', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.id, 128);
    if (!key) {
      res.status(400).json({ error: 'Invalid item id.' });
      return;
    }
    const store = readWorkspace();
    delete store.inventory[key];
    writeWorkspace(store);
    res.json({ ok: true });
  });

  app.put('/api/shop-data/nalavariyam/:id', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.id, 128);
    const body = req.body as Record<string, unknown> | undefined;
    if (!key || !body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid Nalavariyam record.' });
      return;
    }
    const store = readWorkspace();
    store.nalavariyam[key] = {
      ...body,
      id: key,
      createdAtMillis:
        typeof body.createdAtMillis === 'number' ? body.createdAtMillis : Date.now(),
    };
    writeWorkspace(store);
    res.json({ ok: true });
  });

  app.delete('/api/shop-data/nalavariyam/:id', requireShopBearerAuth, (req, res) => {
    const key = sanitizeDocKey(req.params.id, 128);
    if (!key) {
      res.status(400).json({ error: 'Invalid record id.' });
      return;
    }
    const store = readWorkspace();
    delete store.nalavariyam[key];
    writeWorkspace(store);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving (Vite middleware in dev, static dist/ in production)
  // ---------------------------------------------------------------------------
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
