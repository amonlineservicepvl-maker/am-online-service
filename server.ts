import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral in-memory HMAC signing secret if SHOP_SESSION_SECRET env is not set
const SESSION_SIGNING_SECRET =
  process.env.SHOP_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function resolveWritableDataDir(): string {
  const candidates = [
    process.env.SHOP_DATA_DIR?.trim(),
    path.resolve(process.cwd(), '.data'),
    path.join(os.tmpdir(), 'am-designs-shop-data'),
  ].filter((value): value is string => Boolean(value));

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next fallback directory
    }
  }
  return path.join(os.tmpdir(), 'am-designs-shop-data');
}

const DATA_DIR = resolveWritableDataDir();
const AUTH_STORE_PATH = path.join(DATA_DIR, 'shop-auth.json');
const STAFF_STORE_PATH = path.join(DATA_DIR, 'staff-accounts.json');
const CUSTOMER_STORE_PATH = path.join(DATA_DIR, 'customer-accounts.json');
const PASSWORD_RESET_STORE_PATH = path.join(DATA_DIR, 'password-resets.json');
const WORKSPACE_STORE_PATH = path.join(DATA_DIR, 'shop-workspace.json');

const SHOP_OWNER_EMAIL = 'amonlineservicepvl@gmail.com';
const INITIAL_ADMIN_USERNAME = 'admin2026';
const INITIAL_ADMIN_SALT = 'dcf81a493690c3648d7e0534df0673a3';
const INITIAL_ADMIN_PASSWORD_HASH =
  '1c8f465c65a61f6df1e0beee1dcb5dd56a4a20c4914b0bc110f2e4b805205363695b957f1c1bfbd87b5b6a2b1308306f6e1b6e150ae32e91f94eff424c6beab5';

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: string;
      };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Ignore read errors
  }
  return '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

export type ShopUserRole = 'admin' | 'staff';

interface CustomerAccountRecord {
  id: string;
  firstName?: string;
  lastName?: string;
  name: string;
  phone: string;
  email?: string;
  village?: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface CustomerTokenPayload {
  kind: 'customer';
  sub: string;
  phone: string;
  email?: string;
  name: string;
  iat: number;
  exp: number;
}

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  passwordHash: string;
  claimedAt: string;
  resetByOwner?: boolean;
  resetAt?: string;
}

interface PasswordResetRecord {
  id: string;
  tokenHash: string;
  accountType: 'customer' | 'admin';
  targetId: string;
  email: string;
  expiresAt: number;
  used: boolean;
  createdAt: string;
}

interface StaffAccountRecord {
  username: string;
  fullName: string;
  phone?: string;
  designation?: string;
  baseSalary?: number;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface ShopTokenPayload {
  sub: string;
  role: ShopUserRole;
  fullName?: string;
  iat: number;
  exp: number;
}

export type AttendanceStatus = 'Present' | 'Half Day' | 'Leave' | 'Absent';

export interface StaffAttendanceRecord {
  id: string;
  staffUsername: string;
  staffName: string;
  date: string;
  checkInTime: string;
  checkOutTime: string;
  status: AttendanceStatus;
  notes: string;
  markedBy: 'staff' | 'admin';
  updatedAt: string;
  createdAtMillis: number;
}

export interface StaffPayslipRecord {
  id: string;
  payslipNo: string;
  staffUsername: string;
  staffName: string;
  designation: string;
  month: string;
  workedDays: number;
  halfDays: number;
  leaveDays: number;
  totalWorkingDays: number;
  basicSalary: number;
  bonusAllowance: number;
  deductions: number;
  netSalary: number;
  paymentStatus: 'Paid' | 'Pending';
  paymentMode: string;
  paymentDate: string;
  remarks: string;
  issuedBy: string;
  updatedAt: string;
  createdAtMillis: number;
}

interface WorkspaceStore {
  credits: Record<string, Record<string, unknown>>;
  bills: Record<string, Record<string, unknown>>;
  inventory: Record<string, Record<string, unknown>>;
  nalavariyam: Record<string, Record<string, unknown>>;
  attendance: Record<string, StaffAttendanceRecord>;
  payslips: Record<string, StaffPayslipRecord>;
}

interface AuthenticatedShopRequest extends Request {
  shopUser?: ShopTokenPayload;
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
        resetByOwner: parsed.resetByOwner === true,
        resetAt: typeof parsed.resetAt === 'string' ? parsed.resetAt : undefined,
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

function writeAdminResetRecord(record: ClaimedAdminRecord): void {
  ensureDataDir();
  const tmpPath = `${AUTH_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, AUTH_STORE_PATH);
}

function readStaffAccounts(): StaffAccountRecord[] {
  try {
    if (!fs.existsSync(STAFF_STORE_PATH)) return [];
    const raw = fs.readFileSync(STAFF_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StaffAccountRecord =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.username === 'string' &&
          typeof item.fullName === 'string' &&
          typeof item.salt === 'string' &&
          typeof item.passwordHash === 'string' &&
          typeof item.createdAt === 'string'
      )
      .map((item) => ({
        ...item,
        phone: typeof item.phone === 'string' ? item.phone : '',
        designation:
          typeof item.designation === 'string' ? item.designation : 'Counter Staff',
        baseSalary:
          typeof item.baseSalary === 'number' && Number.isFinite(item.baseSalary)
            ? item.baseSalary
            : 0,
      }));
  } catch {
    return [];
  }
}

function writeStaffAccounts(accounts: StaffAccountRecord[]): void {
  ensureDataDir();
  const tmpPath = `${STAFF_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(accounts, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, STAFF_STORE_PATH);
}

function readCustomerAccounts(): CustomerAccountRecord[] {
  try {
    if (!fs.existsSync(CUSTOMER_STORE_PATH)) return [];
    const raw = fs.readFileSync(CUSTOMER_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomerAccountRecord =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.phone === 'string' &&
        typeof item.salt === 'string' &&
        typeof item.passwordHash === 'string' &&
        typeof item.createdAt === 'string'
    );
  } catch {
    return [];
  }
}

function writeCustomerAccounts(accounts: CustomerAccountRecord[]): void {
  ensureDataDir();
  const tmpPath = `${CUSTOMER_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(accounts, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, CUSTOMER_STORE_PATH);
}

function readPasswordResetRecords(): PasswordResetRecord[] {
  try {
    if (!fs.existsSync(PASSWORD_RESET_STORE_PATH)) return [];
    const raw = fs.readFileSync(PASSWORD_RESET_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PasswordResetRecord =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.tokenHash === 'string' &&
        (item.accountType === 'customer' || item.accountType === 'admin') &&
        typeof item.targetId === 'string' &&
        typeof item.email === 'string' &&
        typeof item.expiresAt === 'number' &&
        typeof item.used === 'boolean'
    );
  } catch {
    return [];
  }
}

function writePasswordResetRecords(records: PasswordResetRecord[]): void {
  ensureDataDir();
  const now = Date.now();
  const active = records
    .filter((r) => !r.used && r.expiresAt > now - 60 * 60 * 1000)
    .slice(0, 100);
  const tmpPath = `${PASSWORD_RESET_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(active, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, PASSWORD_RESET_STORE_PATH);
}

function normalizeServerIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function resolveSafeAppOrigin(req: Request): string {
  const envUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (envUrl.startsWith('https://') || envUrl.startsWith('http://')) {
    return envUrl;
  }
  const proto = req.protocol === 'https' ? 'https' : 'http';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function isEmailProviderConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY ?? '').trim());
}

async function sendPasswordResetEmail(params: {
  toEmail: string;
  recipientName: string;
  resetUrl: string;
  accountType: 'customer' | 'admin';
}): Promise<'sent' | 'preview'> {
  const resendKey = (process.env.RESEND_API_KEY ?? '').trim();
  const fromAddress =
    (process.env.SMTP_FROM ?? '').trim() ||
    'AM Designs & Online Services <onboarding@resend.dev>';

  if (!resendKey) {
    return 'preview';
  }

  const subject =
    params.accountType === 'admin'
      ? 'Admin Portal Password Reset — AM Designs & Online Service Centre'
      : 'Reset Your Password — AM Designs & Online Service Centre';

  const textBody = [
    `Hello ${params.recipientName},`,
    '',
    'We received a request to reset your password for AM Designs & Online Service Centre.',
    'Open the verified link below to set a New Password and Confirm Password (valid for 15 minutes):',
    params.resetUrl,
    '',
    'If you did not request this reset, please ignore this email.',
  ].join('\n');

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.toEmail],
        subject,
        text: textBody,
      }),
    });
    return res.ok ? 'sent' : 'preview';
  } catch {
    return 'preview';
  }
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAt > Date.now()) {
    return cachedGoogleCerts.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }
  const certs = (await res.json()) as Record<string, string>;
  cachedGoogleCerts = {
    certs,
    expiresAt: Date.now() + 30 * 60 * 1000,
  };
  return certs;
}

async function verifyFirebaseOwnerIdToken(
  idToken: string
): Promise<{ email: string } | null> {
  if (!FIREBASE_PROJECT_ID || !idToken) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8')
    ) as { alg?: string; kid?: string };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGoogleSecureTokenCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigBuffer = Buffer.from(sigB64, 'base64url');
    if (!verifier.verify(certPem, sigBuffer)) return null;

    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as {
      aud?: string;
      iss?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      payload.email_verified !== true ||
      typeof payload.email !== 'string' ||
      payload.email.trim().toLowerCase() !== SHOP_OWNER_EMAIL
    ) {
      return null;
    }

    return { email: payload.email.trim().toLowerCase() };
  } catch {
    return null;
  }
}

async function dispatchStaffCredentialSms(params: {
  phone: string;
  staffName: string;
  username: string;
  password: string;
  portalUrl: string;
}): Promise<'sent' | 'manual'> {
  if (!/^[6-9]\d{9}$/.test(params.phone)) return 'manual';
  const messageText = `AM Designs Staff Login: Name: ${params.staffName} | Staff ID: ${params.username} | Password: ${params.password} | Portal: ${params.portalUrl}`;

  const fast2SmsKey = (process.env.FAST2SMS_API_KEY ?? '').trim();
  if (fast2SmsKey) {
    try {
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: messageText,
          numbers: params.phone,
        }),
      });
      if (res.ok) return 'sent';
    } catch {
      // Fallback to manual SMS/WhatsApp dispatch
    }
  }

  const webhookUrl = (process.env.SMS_WEBHOOK_URL ?? '').trim();
  if (webhookUrl.startsWith('https://')) {
    try {
      const parsed = new URL(webhookUrl);
      const host = parsed.hostname.toLowerCase();
      if (
        host !== 'localhost' &&
        host !== '127.0.0.1' &&
        host !== '169.254.169.254' &&
        !host.startsWith('10.') &&
        !host.startsWith('192.168.')
      ) {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: `+91${params.phone}`,
            message: messageText,
          }),
        });
        if (res.ok) return 'sent';
      }
    } catch {
      // Fallback to manual SMS/WhatsApp dispatch
    }
  }

  return 'manual';
}

function readWorkspace(): WorkspaceStore {
  try {
    if (!fs.existsSync(WORKSPACE_STORE_PATH)) {
      return {
        credits: {},
        bills: {},
        inventory: {},
        nalavariyam: {},
        attendance: {},
        payslips: {},
      };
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
      attendance:
        parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
      payslips:
        parsed.payslips && typeof parsed.payslips === 'object' ? parsed.payslips : {},
    };
  } catch {
    return {
      credits: {},
      bills: {},
      inventory: {},
      nalavariyam: {},
      attendance: {},
      payslips: {},
    };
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

function signShopToken(
  username: string,
  role: ShopUserRole,
  fullName?: string
): string {
  const now = Date.now();
  const payload: ShopTokenPayload = {
    sub: username,
    role,
    ...(fullName ? { fullName } : {}),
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

function signCustomerToken(account: CustomerAccountRecord): string {
  const now = Date.now();
  const payload: CustomerTokenPayload = {
    kind: 'customer',
    sub: account.id,
    phone: account.phone,
    ...(account.email ? { email: account.email } : {}),
    name: account.name,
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
    ) as Partial<ShopTokenPayload & { kind?: string }>;
    if (
      payload.kind === 'customer' ||
      (payload.role !== 'admin' && payload.role !== 'staff') ||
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
  req.shopUser = payload;
  next();
}

function requireAdminOnly(
  req: AuthenticatedShopRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.shopUser?.role !== 'admin') {
    res.status(403).json({ error: 'Admin Portal access required for this action.' });
    return;
  }
  next();
}

function sanitizeDocKey(raw: string, maxLen = 128): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, maxLen);
}

function getTodayIstDate(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function getNowIstTime(): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date());
}

function resolveStaffMetadata(username: string): {
  username: string;
  fullName: string;
  designation: string;
  baseSalary: number;
} {
  const clean = username.trim();
  const accounts = readStaffAccounts();
  const found = accounts.find(
    (acc) => acc.username.toLowerCase() === clean.toLowerCase()
  );
  if (found) {
    return {
      username: found.username,
      fullName: found.fullName,
      designation: found.designation || 'Counter Staff',
      baseSalary:
        typeof found.baseSalary === 'number' && Number.isFinite(found.baseSalary)
          ? found.baseSalary
          : 0,
    };
  }
  return {
    username: clean,
    fullName: clean,
    designation: 'Counter Staff',
    baseSalary: 0,
  };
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
    res.setHeader('Cache-Control', 'no-store');
    const envStaffUser = (process.env.SHOP_STAFF_USERNAME ?? '').trim();
    const envStaffPass = process.env.SHOP_STAFF_PASSWORD ?? '';
    const staffConfigured =
      (envStaffUser.length > 0 && envStaffPass.length > 0) ||
      readStaffAccounts().length > 0;
    const claimed = readClaimedAdmin();
    const emailDeliveryConfigured = isEmailProviderConfigured();

    res.json({
      configured: true,
      setupRequired: false,
      mode: claimed ? 'claimed' : 'claimed',
      staffConfigured,
      adminEmail: SHOP_OWNER_EMAIL,
      emailDeliveryConfigured,
    });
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

    const token = signShopToken(username, 'admin');
    res.status(201).json({ token, username, role: 'admin' });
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

    const claimed = readClaimedAdmin();
    if (claimed) {
      const userOk = safeEqualStrings(username, claimed.username);
      const passOk = verifyScryptPassword(password, claimed.salt, claimed.passwordHash);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Incorrect admin username or password.' });
        return;
      }

      const token = signShopToken(claimed.username, 'admin');
      res.json({ token, username: claimed.username, role: 'admin' });
      return;
    }

    const userOk = safeEqualStrings(username, INITIAL_ADMIN_USERNAME);
    const passOk = verifyScryptPassword(
      password,
      INITIAL_ADMIN_SALT,
      INITIAL_ADMIN_PASSWORD_HASH
    );
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Incorrect admin username or password.' });
      return;
    }

    const token = signShopToken(INITIAL_ADMIN_USERNAME, 'admin');
    res.json({ token, username: INITIAL_ADMIN_USERNAME, role: 'admin' });
  });

  app.post('/api/shop-auth/forgot-password', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many reset requests. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as
      | { email?: unknown; firebaseIdToken?: unknown }
      | undefined;
    const email = typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
    const firebaseIdToken =
      typeof body?.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';

    if (email !== SHOP_OWNER_EMAIL) {
      res.status(403).json({
        error: `Please enter the verified Shop Owner email address (${SHOP_OWNER_EMAIL}).`,
      });
      return;
    }

    const claimed = readClaimedAdmin();
    const targetAdminUsername = claimed?.username || INITIAL_ADMIN_USERNAME;

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const origin = resolveSafeAppOrigin(req);
    const resetUrl = `${origin}/?resetToken=${rawToken}&type=admin`;

    // Path 1: Cryptographic Google Owner verification via Firebase ID token
    if (firebaseIdToken) {
      const verifiedOwner = await verifyFirebaseOwnerIdToken(firebaseIdToken);
      if (!verifiedOwner) {
        res.status(403).json({
          error: `Google verification failed. Sign in with ${SHOP_OWNER_EMAIL} to verify ownership.`,
        });
        return;
      }

      const records = readPasswordResetRecords();
      writePasswordResetRecords([
        {
          id: crypto.randomUUID(),
          tokenHash,
          accountType: 'admin',
          targetId: targetAdminUsername,
          email: SHOP_OWNER_EMAIL,
          expiresAt: Date.now() + 15 * 60 * 1000,
          used: false,
          createdAt: new Date().toISOString(),
        },
        ...records,
      ]);

      res.json({
        ok: true,
        delivery: 'verified-google',
        maskedEmail: maskEmailAddress(SHOP_OWNER_EMAIL),
        resetToken: rawToken,
        expiresInMinutes: 15,
      });
      return;
    }

    // Path 2: Real Email delivery via RESEND_API_KEY
    if (isEmailProviderConfigured()) {
      const records = readPasswordResetRecords();
      writePasswordResetRecords([
        {
          id: crypto.randomUUID(),
          tokenHash,
          accountType: 'admin',
          targetId: targetAdminUsername,
          email: SHOP_OWNER_EMAIL,
          expiresAt: Date.now() + 15 * 60 * 1000,
          used: false,
          createdAt: new Date().toISOString(),
        },
        ...records,
      ]);

      const delivered = await sendPasswordResetEmail({
        toEmail: SHOP_OWNER_EMAIL,
        recipientName: 'Shop Admin',
        resetUrl,
        accountType: 'admin',
      });
      if (delivered === 'sent') {
        res.json({
          ok: true,
          delivery: 'email',
          maskedEmail: maskEmailAddress(SHOP_OWNER_EMAIL),
          expiresInMinutes: 15,
        });
        return;
      }
    }

    res.status(403).json({
      error: `Verify Shop Owner identity by clicking "Verify Owner Email via Google (${SHOP_OWNER_EMAIL})" below before issuing an Admin reset link.`,
      requiresGoogleVerification: true,
    });
  });

  app.post('/api/shop-auth/reset-password', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as
      | {
          token?: unknown;
          newUsername?: unknown;
          newPassword?: unknown;
          confirmPassword?: unknown;
        }
      | undefined;
    const rawToken = typeof body?.token === 'string' ? body.token.trim() : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';
    const newUsernameRaw =
      typeof body?.newUsername === 'string' ? body.newUsername.trim() : '';

    if (!rawToken) {
      res.status(400).json({ error: 'Password reset token is missing.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({ error: 'New password must be between 6 and 100 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirm password do not match.' });
      return;
    }

    const tokenHash = hashResetToken(rawToken);
    const records = readPasswordResetRecords();
    const match = records.find(
      (rec) =>
        rec.accountType === 'admin' &&
        !rec.used &&
        rec.expiresAt > Date.now() &&
        safeEqualStrings(rec.tokenHash, tokenHash)
    );

    if (!match) {
      res.status(400).json({
        error: 'This Admin password reset link is invalid or has expired. Please request a new reset link.',
      });
      return;
    }

    const targetUsername =
      newUsernameRaw.length >= 3 && /^[a-zA-Z0-9_@.-]+$/.test(newUsernameRaw)
        ? newUsernameRaw
        : match.targetId || INITIAL_ADMIN_USERNAME;

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
    const nowIso = new Date().toISOString();
    const previousClaimed = readClaimedAdmin();

    writeAdminResetRecord({
      username: targetUsername,
      salt,
      passwordHash,
      claimedAt: previousClaimed?.claimedAt || nowIso,
      resetByOwner: true,
      resetAt: nowIso,
    });

    writePasswordResetRecords(
      records.map((rec) => (rec.id === match.id ? { ...rec, used: true } : rec))
    );

    res.json({
      ok: true,
      username: targetUsername,
    });
  });

  app.post('/api/shop-auth/change-password', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as
      | {
          currentUsername?: unknown;
          currentPassword?: unknown;
          newUsername?: unknown;
          newPassword?: unknown;
          confirmPassword?: unknown;
        }
      | undefined;

    const authHeader = req.headers.authorization;
    const bearerPayload =
      authHeader && authHeader.startsWith('Bearer ')
        ? verifyShopToken(authHeader.slice('Bearer '.length).trim())
        : null;
    const isBearerAdmin = bearerPayload?.role === 'admin';

    const currentUsername =
      typeof body?.currentUsername === 'string' && body.currentUsername.trim()
        ? body.currentUsername.trim()
        : isBearerAdmin
          ? bearerPayload.sub
          : '';
    const currentPassword =
      typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newUsernameRaw =
      typeof body?.newUsername === 'string' ? body.newUsername.trim() : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!currentUsername || !currentPassword) {
      res.status(400).json({
        error: 'Please enter your current Admin username and current password.',
      });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({ error: 'New password must be between 6 and 100 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirm password do not match.' });
      return;
    }
    if (
      newUsernameRaw &&
      (newUsernameRaw.length < 3 ||
        newUsernameRaw.length > 60 ||
        !/^[a-zA-Z0-9_@.-]+$/.test(newUsernameRaw))
    ) {
      res.status(400).json({
        error: 'Admin username must be 3-60 characters (letters, numbers, _, ., -, @).',
      });
      return;
    }

    const claimed = readClaimedAdmin();

    let activeUsername = INITIAL_ADMIN_USERNAME;
    let verified = false;

    if (claimed) {
      activeUsername = claimed.username;
      verified =
        safeEqualStrings(currentUsername, claimed.username) &&
        verifyScryptPassword(currentPassword, claimed.salt, claimed.passwordHash);
    } else {
      activeUsername = INITIAL_ADMIN_USERNAME;
      verified =
        safeEqualStrings(currentUsername, INITIAL_ADMIN_USERNAME) &&
        verifyScryptPassword(
          currentPassword,
          INITIAL_ADMIN_SALT,
          INITIAL_ADMIN_PASSWORD_HASH
        );
    }

    if (!verified) {
      res.status(401).json({
        error: 'Current Admin username or current password is incorrect.',
      });
      return;
    }

    const targetUsername = newUsernameRaw || activeUsername;
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
    const nowIso = new Date().toISOString();

    writeAdminResetRecord({
      username: targetUsername,
      salt,
      passwordHash,
      claimedAt: claimed?.claimedAt || nowIso,
      resetByOwner: true,
      resetAt: nowIso,
    });

    const token = isBearerAdmin ? signShopToken(targetUsername, 'admin') : undefined;
    res.json({
      ok: true,
      username: targetUsername,
      ...(token ? { token } : {}),
    });
  });

  app.post('/api/shop-auth/staff-login', (req, res) => {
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
      res.status(400).json({ error: 'Please enter staff username and password.' });
      return;
    }

    const envStaffUser = (process.env.SHOP_STAFF_USERNAME ?? '').trim();
    const envStaffPass = process.env.SHOP_STAFF_PASSWORD ?? '';
    const staffAccounts = readStaffAccounts();

    if (envStaffUser.length === 0 && staffAccounts.length === 0) {
      res.status(409).json({
        error:
          'No staff account is created yet. Ask the Shop Admin to sign in to Admin Portal and add a staff account.',
        staffSetupRequired: true,
      });
      return;
    }

    if (envStaffUser.length > 0 && envStaffPass.length > 0) {
      if (
        safeEqualStrings(username, envStaffUser) &&
        safeEqualStrings(password, envStaffPass)
      ) {
        const token = signShopToken(envStaffUser, 'staff', envStaffUser);
        res.json({ token, username: envStaffUser, fullName: envStaffUser, role: 'staff' });
        return;
      }
    }

    const matched = staffAccounts.find((acc) =>
      safeEqualStrings(username.toLowerCase(), acc.username.toLowerCase())
    );
    if (!matched || !verifyScryptPassword(password, matched.salt, matched.passwordHash)) {
      res.status(401).json({ error: 'Incorrect staff username or password.' });
      return;
    }

    const token = signShopToken(matched.username, 'staff', matched.fullName);
    res.json({
      token,
      username: matched.username,
      fullName: matched.fullName,
      role: 'staff',
    });
  });

  app.get(
    '/api/shop-auth/staff-accounts',
    requireShopBearerAuth,
    requireAdminOnly,
    (_req, res) => {
      const envStaffUser = (process.env.SHOP_STAFF_USERNAME ?? '').trim();
      const envStaffPass = process.env.SHOP_STAFF_PASSWORD ?? '';
      const accounts = readStaffAccounts().map(
        ({ username, fullName, phone, designation, baseSalary, createdAt }) => ({
          username,
          fullName,
          phone: phone || '',
          designation: designation || 'Counter Staff',
          baseSalary: typeof baseSalary === 'number' ? baseSalary : 0,
          createdAt,
        })
      );
      res.json({
        accounts,
        envStaffUsername:
          envStaffUser.length > 0 && envStaffPass.length > 0 ? envStaffUser : null,
      });
    }
  );

  app.post(
    '/api/shop-auth/staff-accounts',
    requireShopBearerAuth,
    requireAdminOnly,
    async (req, res) => {
      const body = req.body as
        | {
            username?: unknown;
            fullName?: unknown;
            phone?: unknown;
            password?: unknown;
            designation?: unknown;
            baseSalary?: unknown;
          }
        | undefined;
      const username = typeof body?.username === 'string' ? body.username.trim() : '';
      const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
      const rawPhone = typeof body?.phone === 'string' ? normalizeServerIndianPhone(body.phone) : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      const designationRaw =
        typeof body?.designation === 'string' ? body.designation.trim() : '';
      const designation = (designationRaw || 'Counter Staff').slice(0, 60);
      const parsedBaseSalary =
        typeof body?.baseSalary === 'number'
          ? body.baseSalary
          : typeof body?.baseSalary === 'string'
            ? Number.parseFloat(body.baseSalary)
            : 0;
      const baseSalary =
        Number.isFinite(parsedBaseSalary) && parsedBaseSalary >= 0
          ? Math.round(parsedBaseSalary)
          : 0;

      if (username.length < 3 || username.length > 60 || !/^[a-zA-Z0-9_@.-]+$/.test(username)) {
        res.status(400).json({
          error: 'Staff username must be 3-60 characters (letters, numbers, _, ., -, @).',
        });
        return;
      }
      if (fullName.length < 2 || fullName.length > 60) {
        res.status(400).json({
          error: 'Staff display name must be between 2 and 60 characters.',
        });
        return;
      }

      const allExisting = readStaffAccounts();
      const existingMatch = allExisting.find(
        (acc) => acc.username.toLowerCase() === username.toLowerCase()
      );
      const effectivePhone = rawPhone || existingMatch?.phone || '';
      if (!/^[6-9]\d{9}$/.test(effectivePhone)) {
        res.status(400).json({
          error: 'Please enter a valid 10-digit Indian mobile number for the staff member.',
        });
        return;
      }

      if (!existingMatch && (password.length < 6 || password.length > 100)) {
        res.status(400).json({
          error: 'Staff password must be between 6 and 100 characters.',
        });
        return;
      }
      if (existingMatch && password.length > 0 && (password.length < 6 || password.length > 100)) {
        res.status(400).json({
          error: 'New staff password must be between 6 and 100 characters.',
        });
        return;
      }

      let salt = existingMatch?.salt ?? '';
      let passwordHash = existingMatch?.passwordHash ?? '';
      if (password.length > 0 || !existingMatch) {
        salt = crypto.randomBytes(16).toString('hex');
        passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
      }

      const remaining = allExisting.filter(
        (acc) => acc.username.toLowerCase() !== username.toLowerCase()
      );
      const nextRecord: StaffAccountRecord = {
        username: existingMatch?.username ?? username,
        fullName,
        phone: effectivePhone,
        designation,
        baseSalary,
        salt,
        passwordHash,
        createdAt: existingMatch?.createdAt ?? new Date().toISOString(),
      };
      writeStaffAccounts([nextRecord, ...remaining]);

      let smsDelivery: 'sent' | 'manual' | 'unchanged' = 'unchanged';
      if (password.length > 0) {
        smsDelivery = await dispatchStaffCredentialSms({
          phone: effectivePhone,
          staffName: fullName,
          username: nextRecord.username,
          password,
          portalUrl: resolveSafeAppOrigin(req),
        });
      }

      res.status(201).json({
        account: {
          username: nextRecord.username,
          fullName: nextRecord.fullName,
          phone: nextRecord.phone ?? '',
          designation: nextRecord.designation ?? 'Counter Staff',
          baseSalary: nextRecord.baseSalary ?? 0,
          createdAt: nextRecord.createdAt,
        },
        smsDelivery,
      });
    }
  );

  app.delete(
    '/api/shop-auth/staff-accounts/:username',
    requireShopBearerAuth,
    requireAdminOnly,
    (req, res) => {
      const target = decodeURIComponent(req.params.username || '').trim().toLowerCase();
      if (!target) {
        res.status(400).json({ error: 'Invalid staff username.' });
        return;
      }
      const next = readStaffAccounts().filter(
        (acc) => acc.username.toLowerCase() !== target
      );
      writeStaffAccounts(next);
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/shop-auth/me',
    requireShopBearerAuth,
    (req: AuthenticatedShopRequest, res) => {
      res.json({
        authenticated: true,
        username: req.shopUser?.sub ?? '',
        fullName: req.shopUser?.fullName ?? req.shopUser?.sub ?? '',
        role: req.shopUser?.role ?? 'staff',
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

  app.delete(
    '/api/shop-data/credits/:phone',
    requireShopBearerAuth,
    requireAdminOnly,
    (req, res) => {
      const key = sanitizeDocKey(req.params.phone, 20);
      if (!key) {
        res.status(400).json({ error: 'Invalid phone key.' });
        return;
      }
      const store = readWorkspace();
      delete store.credits[key];
      writeWorkspace(store);
      res.json({ ok: true });
    }
  );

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

  app.delete(
    '/api/shop-data/bills/:billNo',
    requireShopBearerAuth,
    requireAdminOnly,
    (req, res) => {
      const key = sanitizeDocKey(req.params.billNo, 64);
      if (!key) {
        res.status(400).json({ error: 'Invalid bill number.' });
        return;
      }
      const store = readWorkspace();
      delete store.bills[key];
      writeWorkspace(store);
      res.json({ ok: true });
    }
  );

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
  // Staff Self-Service Attendance & Payslip Portal Routes
  // ---------------------------------------------------------------------------
  app.get(
    '/api/staff/portal-data',
    requireShopBearerAuth,
    (req: AuthenticatedShopRequest, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const store = readWorkspace();
      const username = req.shopUser?.sub ?? '';
      const role = req.shopUser?.role ?? 'staff';
      const staffProfile = resolveStaffMetadata(username);

      const allAttendance = Object.values(store.attendance);
      const allPayslips = Object.values(store.payslips);

      const attendance = (
        role === 'admin'
          ? allAttendance
          : allAttendance.filter(
              (rec) => rec.staffUsername.toLowerCase() === username.toLowerCase()
            )
      ).sort((a, b) => (b.date.localeCompare(a.date) || b.createdAtMillis - a.createdAtMillis));

      const payslips = (
        role === 'admin'
          ? allPayslips
          : allPayslips.filter(
              (slip) => slip.staffUsername.toLowerCase() === username.toLowerCase()
            )
      ).sort((a, b) => (b.month.localeCompare(a.month) || b.createdAtMillis - a.createdAtMillis));

      res.json({
        todayIst: getTodayIstDate(),
        staffProfile,
        attendance,
        payslips,
      });
    }
  );

  app.post(
    '/api/staff/attendance/check-in',
    requireShopBearerAuth,
    (req: AuthenticatedShopRequest, res) => {
      const username = req.shopUser?.sub ?? '';
      if (!username) {
        res.status(401).json({ error: 'Staff session missing.' });
        return;
      }

      const body = req.body as
        | { status?: unknown; notes?: unknown; date?: unknown }
        | undefined;
      const allowedStaffStatuses: AttendanceStatus[] = [
        'Present',
        'Absent',
        'Half Day',
        'Leave',
      ];
      const requestedStatus: AttendanceStatus = allowedStaffStatuses.includes(
        body?.status as AttendanceStatus
      )
        ? (body?.status as AttendanceStatus)
        : 'Present';
      const notes =
        typeof body?.notes === 'string' ? body.notes.trim().slice(0, 240) : '';

      const today = getTodayIstDate();
      const requestedDate =
        typeof body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())
          ? body.date.trim()
          : today;

      if (requestedDate > today) {
        res.status(400).json({
          error: 'Cannot mark attendance for a future date.',
        });
        return;
      }

      const nowTime = getNowIstTime();
      const staffMeta = resolveStaffMetadata(username);
      const docId = sanitizeDocKey(`${staffMeta.username}__${requestedDate}`, 128);

      const store = readWorkspace();
      const existing = store.attendance[docId];
      if (existing && existing.markedBy === 'admin' && req.shopUser?.role !== 'admin') {
        res.status(409).json({
          error: `Attendance for ${requestedDate} (${existing.status}) was already finalized by Admin.`,
        });
        return;
      }

      const isPresentDay =
        requestedStatus === 'Present' || requestedStatus === 'Half Day';

      const record: StaffAttendanceRecord = {
        id: docId,
        staffUsername: staffMeta.username,
        staffName: staffMeta.fullName,
        date: requestedDate,
        checkInTime: isPresentDay
          ? existing?.checkInTime || (requestedDate === today ? nowTime : '09:30 AM')
          : '',
        checkOutTime: isPresentDay ? existing?.checkOutTime || '' : '',
        status: requestedStatus,
        notes: notes || existing?.notes || '',
        markedBy: existing?.markedBy === 'admin' ? 'admin' : 'staff',
        updatedAt: new Date().toISOString(),
        createdAtMillis: existing?.createdAtMillis ?? Date.now(),
      };

      store.attendance[docId] = record;
      writeWorkspace(store);
      res.status(201).json({ record });
    }
  );

  app.post(
    '/api/staff/attendance/check-out',
    requireShopBearerAuth,
    (req: AuthenticatedShopRequest, res) => {
      const username = req.shopUser?.sub ?? '';
      if (!username) {
        res.status(401).json({ error: 'Staff session missing.' });
        return;
      }

      const body = req.body as { notes?: unknown } | undefined;
      const notes =
        typeof body?.notes === 'string' ? body.notes.trim().slice(0, 240) : '';

      const today = getTodayIstDate();
      const nowTime = getNowIstTime();
      const staffMeta = resolveStaffMetadata(username);
      const docId = sanitizeDocKey(`${staffMeta.username}__${today}`, 128);

      const store = readWorkspace();
      const existing = store.attendance[docId];
      if (!existing) {
        res.status(400).json({
          error: 'Please mark Check-In first before marking Check-Out.',
        });
        return;
      }

      const updated: StaffAttendanceRecord = {
        ...existing,
        checkOutTime: nowTime,
        notes: notes || existing.notes,
        updatedAt: new Date().toISOString(),
      };
      store.attendance[docId] = updated;
      writeWorkspace(store);
      res.json({ record: updated });
    }
  );

  // ---------------------------------------------------------------------------
  // Admin Staff Attendance & Salary / Payslip Management Routes
  // ---------------------------------------------------------------------------
  app.get(
    '/api/admin/payroll-overview',
    requireShopBearerAuth,
    requireAdminOnly,
    (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const envStaffUser = (process.env.SHOP_STAFF_USERNAME ?? '').trim();
      const envStaffPass = process.env.SHOP_STAFF_PASSWORD ?? '';
      const staffAccounts = readStaffAccounts().map(
        ({ username, fullName, phone, designation, baseSalary, createdAt }) => ({
          username,
          fullName,
          phone: phone || '',
          designation: designation || 'Counter Staff',
          baseSalary: typeof baseSalary === 'number' ? baseSalary : 0,
          createdAt,
        })
      );

      const store = readWorkspace();
      const attendance = Object.values(store.attendance).sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAtMillis - a.createdAtMillis
      );
      const payslips = Object.values(store.payslips).sort(
        (a, b) => b.month.localeCompare(a.month) || b.createdAtMillis - a.createdAtMillis
      );

      res.json({
        todayIst: getTodayIstDate(),
        staffAccounts,
        envStaffUsername:
          envStaffUser.length > 0 && envStaffPass.length > 0 ? envStaffUser : null,
        attendance,
        payslips,
      });
    }
  );

  app.put(
    '/api/admin/attendance/:id',
    requireShopBearerAuth,
    requireAdminOnly,
    (req, res) => {
      const body = req.body as Partial<StaffAttendanceRecord> | undefined;
      const staffUsername =
        typeof body?.staffUsername === 'string' ? body.staffUsername.trim() : '';
      const date = typeof body?.date === 'string' ? body.date.trim() : '';
      const allowedStatuses: AttendanceStatus[] = ['Present', 'Half Day', 'Leave', 'Absent'];
      const status: AttendanceStatus = allowedStatuses.includes(
        body?.status as AttendanceStatus
      )
        ? (body?.status as AttendanceStatus)
        : 'Present';

      if (!staffUsername || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({
          error: 'Valid staff username and date (YYYY-MM-DD) are required.',
        });
        return;
      }

      const staffMeta = resolveStaffMetadata(staffUsername);
      const docId =
        sanitizeDocKey(req.params.id || `${staffMeta.username}__${date}`, 128) ||
        sanitizeDocKey(`${staffMeta.username}__${date}`, 128);

      const store = readWorkspace();
      const existing = store.attendance[docId];
      const record: StaffAttendanceRecord = {
        id: docId,
        staffUsername: staffMeta.username,
        staffName:
          typeof body?.staffName === 'string' && body.staffName.trim()
            ? body.staffName.trim().slice(0, 80)
            : staffMeta.fullName,
        date,
        checkInTime:
          typeof body?.checkInTime === 'string' ? body.checkInTime.trim().slice(0, 32) : '',
        checkOutTime:
          typeof body?.checkOutTime === 'string'
            ? body.checkOutTime.trim().slice(0, 32)
            : '',
        status,
        notes: typeof body?.notes === 'string' ? body.notes.trim().slice(0, 240) : '',
        markedBy: 'admin',
        updatedAt: new Date().toISOString(),
        createdAtMillis: existing?.createdAtMillis ?? Date.now(),
      };

      store.attendance[docId] = record;
      writeWorkspace(store);
      res.json({ record });
    }
  );

  app.delete(
    '/api/admin/attendance/:id',
    requireShopBearerAuth,
    requireAdminOnly,
    (req, res) => {
      const key = sanitizeDocKey(req.params.id, 128);
      if (!key) {
        res.status(400).json({ error: 'Invalid attendance record id.' });
        return;
      }
      const store = readWorkspace();
      delete store.attendance[key];
      writeWorkspace(store);
      res.json({ ok: true });
    }
  );

  app.put(
    '/api/admin/payslips/:id',
    requireShopBearerAuth,
    requireAdminOnly,
    (req: AuthenticatedShopRequest, res) => {
      const key = sanitizeDocKey(req.params.id, 128);
      const body = req.body as Partial<StaffPayslipRecord> | undefined;
      const staffUsername =
        typeof body?.staffUsername === 'string' ? body.staffUsername.trim() : '';
      const month = typeof body?.month === 'string' ? body.month.trim() : '';

      if (!key || !staffUsername || !/^\d{4}-\d{2}$/.test(month)) {
        res.status(400).json({
          error: 'Payslip ID, staff username, and month (YYYY-MM) are required.',
        });
        return;
      }

      const toSafeNum = (val: unknown, fallback = 0): number => {
        const parsed = typeof val === 'number' ? val : Number(val);
        return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : fallback;
      };

      const staffMeta = resolveStaffMetadata(staffUsername);
      const basicSalary = toSafeNum(body?.basicSalary);
      const bonusAllowance = toSafeNum(body?.bonusAllowance);
      const deductions = toSafeNum(body?.deductions);
      const netSalary = Math.max(
        0,
        Math.round((basicSalary + bonusAllowance - deductions) * 100) / 100
      );

      const store = readWorkspace();
      const existing = store.payslips[key];
      const record: StaffPayslipRecord = {
        id: key,
        payslipNo:
          typeof body?.payslipNo === 'string' && body.payslipNo.trim()
            ? body.payslipNo.trim().slice(0, 40)
            : key,
        staffUsername: staffMeta.username,
        staffName:
          typeof body?.staffName === 'string' && body.staffName.trim()
            ? body.staffName.trim().slice(0, 80)
            : staffMeta.fullName,
        designation:
          typeof body?.designation === 'string' && body.designation.trim()
            ? body.designation.trim().slice(0, 60)
            : staffMeta.designation,
        month,
        workedDays: toSafeNum(body?.workedDays),
        halfDays: toSafeNum(body?.halfDays),
        leaveDays: toSafeNum(body?.leaveDays),
        totalWorkingDays: Math.max(1, Math.round(toSafeNum(body?.totalWorkingDays, 26))),
        basicSalary,
        bonusAllowance,
        deductions,
        netSalary,
        paymentStatus: body?.paymentStatus === 'Pending' ? 'Pending' : 'Paid',
        paymentMode:
          typeof body?.paymentMode === 'string' && body.paymentMode.trim()
            ? body.paymentMode.trim().slice(0, 60)
            : 'Cash at Counter',
        paymentDate:
          typeof body?.paymentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.paymentDate)
            ? body.paymentDate
            : getTodayIstDate(),
        remarks:
          typeof body?.remarks === 'string' ? body.remarks.trim().slice(0, 240) : '',
        issuedBy: req.shopUser?.sub ?? 'Admin',
        updatedAt: new Date().toISOString(),
        createdAtMillis: existing?.createdAtMillis ?? Date.now(),
      };

      store.payslips[key] = record;
      writeWorkspace(store);
      res.json({ record });
    }
  );

  app.delete(
    '/api/admin/payslips/:id',
    requireShopBearerAuth,
    requireAdminOnly,
    (req, res) => {
      const key = sanitizeDocKey(req.params.id, 128);
      if (!key) {
        res.status(400).json({ error: 'Invalid payslip id.' });
        return;
      }
      const store = readWorkspace();
      delete store.payslips[key];
      writeWorkspace(store);
      res.json({ ok: true });
    }
  );

  // ---------------------------------------------------------------------------
  // Customer Sign Up, Login & Email Password Reset Routes
  // ---------------------------------------------------------------------------
  app.post('/api/customer-auth/signup', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as
      | {
          firstName?: unknown;
          lastName?: unknown;
          name?: unknown;
          phone?: unknown;
          email?: unknown;
          password?: unknown;
        }
      | undefined;

    const firstName =
      typeof body?.firstName === 'string' ? body.firstName.trim().slice(0, 50) : '';
    const lastName =
      typeof body?.lastName === 'string' ? body.lastName.trim().slice(0, 50) : '';
    const legacyName =
      typeof body?.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const fullName = firstName
      ? `${firstName}${lastName ? ` ${lastName}` : ''}`.trim()
      : legacyName;

    const phone =
      typeof body?.phone === 'string' ? normalizeServerIndianPhone(body.phone) : '';
    const email = typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (firstName ? firstName.length < 2 : fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your first name (minimum 2 letters).' });
      return;
    }
    if (firstName && lastName.length < 1) {
      res.status(400).json({ error: 'Please enter your last name.' });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid Email ID.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({
        error: 'Password must be between 6 and 100 characters.',
      });
      return;
    }

    const existing = readCustomerAccounts();
    if (existing.some((acc) => acc.phone === phone)) {
      res.status(409).json({
        error: 'An account with this mobile number already exists. Please use Login instead.',
        alreadyExists: true,
      });
      return;
    }
    if (existing.some((acc) => (acc.email ?? '').toLowerCase() === email)) {
      res.status(409).json({
        error: 'An account with this Email ID already exists. Please use Login instead.',
        alreadyExists: true,
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
    const createdAt = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());

    const record: CustomerAccountRecord = {
      id: `cust-${phone}`,
      firstName: firstName || fullName,
      lastName,
      name: fullName,
      phone,
      email,
      village: '',
      salt,
      passwordHash,
      createdAt,
    };

    writeCustomerAccounts([record, ...existing]);
    res.status(201).json({
      ok: true,
      customer: {
        id: record.id,
        firstName: record.firstName,
        lastName: record.lastName,
        name: record.name,
        phone: record.phone,
        email: record.email,
        createdAt: record.createdAt,
      },
    });
  });

  app.post('/api/customer-auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many login attempts. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as
      | { identifier?: unknown; phone?: unknown; email?: unknown; password?: unknown }
      | undefined;

    const rawIdentifier =
      typeof body?.identifier === 'string'
        ? body.identifier.trim()
        : typeof body?.phone === 'string'
          ? body.phone.trim()
          : typeof body?.email === 'string'
            ? body.email.trim()
            : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!rawIdentifier || !password) {
      res.status(400).json({
        error: 'Please enter your Mobile Number or Email ID and password.',
      });
      return;
    }

    const looksLikeEmail = rawIdentifier.includes('@');
    const cleanEmail = normalizeEmail(rawIdentifier);
    const cleanPhone = normalizeServerIndianPhone(rawIdentifier);

    if (looksLikeEmail && !isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid Email ID or 10-digit mobile number.' });
      return;
    }
    if (!looksLikeEmail && !/^[6-9]\d{9}$/.test(cleanPhone)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number or Email ID.' });
      return;
    }

    const accounts = readCustomerAccounts();
    const matched = accounts.find((acc) =>
      looksLikeEmail
        ? (acc.email ?? '').toLowerCase() === cleanEmail
        : acc.phone === cleanPhone
    );
    if (!matched || !verifyScryptPassword(password, matched.salt, matched.passwordHash)) {
      res.status(401).json({ error: 'Invalid Mobile Number / Email ID or password.' });
      return;
    }

    const token = signCustomerToken(matched);
    res.json({
      token,
      customer: {
        id: matched.id,
        firstName: matched.firstName ?? matched.name,
        lastName: matched.lastName ?? '',
        name: matched.name,
        phone: matched.phone,
        email: matched.email ?? '',
        village: matched.village ?? '',
        createdAt: matched.createdAt,
      },
    });
  });

  app.post('/api/customer-auth/forgot-password', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many reset requests. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as { email?: unknown; phone?: unknown } | undefined;
    const email = typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
    const phone =
      typeof body?.phone === 'string' ? normalizeServerIndianPhone(body.phone) : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter your registered Email ID to verify.' });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      res.status(400).json({
        error: 'Please enter your registered 10-digit mobile number along with your Email ID.',
      });
      return;
    }

    const accounts = readCustomerAccounts();
    const matched = accounts.find(
      (acc) => (acc.email ?? '').toLowerCase() === email && acc.phone === phone
    );
    if (!matched) {
      res.status(404).json({
        error: 'Email ID and Mobile Number could not be verified against any registered account.',
      });
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const origin = resolveSafeAppOrigin(req);
    const resetUrl = `${origin}/?resetToken=${rawToken}&type=customer`;

    const existingResets = readPasswordResetRecords();
    writePasswordResetRecords([
      {
        id: crypto.randomUUID(),
        tokenHash,
        accountType: 'customer',
        targetId: matched.id,
        email,
        expiresAt: Date.now() + 15 * 60 * 1000,
        used: false,
        createdAt: new Date().toISOString(),
      },
      ...existingResets,
    ]);

    const delivery = await sendPasswordResetEmail({
      toEmail: email,
      recipientName: matched.name,
      resetUrl,
      accountType: 'customer',
    });

    if (delivery === 'sent') {
      res.json({
        ok: true,
        delivery: 'email',
        maskedEmail: maskEmailAddress(email),
        expiresInMinutes: 15,
      });
      return;
    }

    res.json({
      ok: true,
      delivery: 'preview',
      maskedEmail: maskEmailAddress(email),
      resetToken: rawToken,
      expiresInMinutes: 15,
    });
  });

  app.get('/api/auth/verify-reset-token', (req, res) => {
    const rawToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const typeParam = req.query.type === 'admin' ? 'admin' : 'customer';

    if (!rawToken) {
      res.status(400).json({ valid: false, error: 'Missing password reset token.' });
      return;
    }

    const tokenHash = hashResetToken(rawToken);
    const records = readPasswordResetRecords();
    const match = records.find(
      (rec) =>
        rec.accountType === typeParam &&
        !rec.used &&
        rec.expiresAt > Date.now() &&
        safeEqualStrings(rec.tokenHash, tokenHash)
    );

    if (!match) {
      res.status(404).json({
        valid: false,
        error: 'This password reset link has expired or already been used.',
      });
      return;
    }

    res.json({
      valid: true,
      accountType: match.accountType,
      maskedEmail: maskEmailAddress(match.email),
    });
  });

  app.post('/api/customer-auth/reset-password', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes before retrying.',
      });
      return;
    }

    const body = req.body as
      | { token?: unknown; newPassword?: unknown; confirmPassword?: unknown }
      | undefined;
    const rawToken = typeof body?.token === 'string' ? body.token.trim() : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!rawToken) {
      res.status(400).json({ error: 'Password reset token is missing.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({
        error: 'New password must be between 6 and 100 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({
        error: 'New password and confirm password do not match.',
      });
      return;
    }

    const tokenHash = hashResetToken(rawToken);
    const records = readPasswordResetRecords();
    const match = records.find(
      (rec) =>
        rec.accountType === 'customer' &&
        !rec.used &&
        rec.expiresAt > Date.now() &&
        safeEqualStrings(rec.tokenHash, tokenHash)
    );

    if (!match) {
      res.status(400).json({
        error: 'This password reset link is invalid or expired. Please request a new reset link.',
      });
      return;
    }

    const accounts = readCustomerAccounts();
    const accountIndex = accounts.findIndex((acc) => acc.id === match.targetId);
    if (accountIndex === -1) {
      res.status(404).json({ error: 'Customer account not found.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(newPassword, salt, 64).toString('hex');

    const updatedAccounts = accounts.map((acc, idx) =>
      idx === accountIndex ? { ...acc, salt, passwordHash } : acc
    );
    writeCustomerAccounts(updatedAccounts);
    writePasswordResetRecords(
      records.map((rec) => (rec.id === match.id ? { ...rec, used: true } : rec))
    );

    res.json({
      ok: true,
      phone: accounts[accountIndex].phone,
      email: accounts[accountIndex].email ?? '',
    });
  });

  // Ensure unknown /api/* requests return JSON 404 instead of SPA index.html
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Shop API endpoint not found.' });
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving (Vite middleware in dev, static dist/ in production)
  // ---------------------------------------------------------------------------
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const srcEntryPath = path.resolve(process.cwd(), 'src', 'main.tsx');
  const shouldServeStatic =
    IS_PRODUCTION || (fs.existsSync(distIndexPath) && !fs.existsSync(srcEntryPath));

  const mountStaticDist = () => {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  };

  if (shouldServeStatic) {
    mountStaticDist();
  } else {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch {
      mountStaticDist();
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
