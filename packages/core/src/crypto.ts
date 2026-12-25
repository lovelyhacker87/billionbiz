import crypto from 'node:crypto';

/**
 * AES-256-GCM Envelope Encryption for Per-Store Plugin Credentials.
 *
 * Every merchant's Razorpay, Shiprocket, Stripe, etc. secrets are encrypted with
 * Additional Authenticated Data (AAD) bound to (organization, store, provider, env).
 * Plaintext merchant credentials must NEVER live in .env files or logs.
 */

const ALGORITHM = 'aes-256-gcm';
const KEY_VERSION = 'v1';

export interface EncryptionContext {
  organizationId: string;
  storeId: string;
  providerKey: string;
  environment: 'TEST' | 'LIVE';
}

export interface EncryptedEnvelope {
  ciphertext: string;
  iv: string;
  tag: string;
  keyVersion: string;
}

function getMasterKey(kekHex?: string): Buffer {
  const key = kekHex ?? process.env.INTEGRATION_CREDENTIALS_KEK;
  if (key && /^[0-9a-fA-F]{64}$/.test(key)) {
    return Buffer.from(key, 'hex');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('INTEGRATION_CREDENTIALS_KEK must be a 64-character hex string in production');
  }
  const fallback = process.env.BETTER_AUTH_SECRET || 'billionbiz-dev-vault-key-do-not-use-in-prod';
  return crypto.createHash('sha256').update(`bbiz-kek:${fallback}`).digest();
}

function buildAad(ctx: EncryptionContext): Buffer {
  return Buffer.from(
    `${ctx.organizationId}:${ctx.storeId}:${ctx.providerKey.toLowerCase()}:${ctx.environment.toUpperCase()}`,
    'utf8',
  );
}

export function encryptCredentials(
  data: Record<string, unknown>,
  context: EncryptionContext,
  kekHex?: string,
): EncryptedEnvelope {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getMasterKey(kekHex), iv);
  cipher.setAAD(buildAad(context));

  let ciphertext = cipher.update(JSON.stringify(data), 'utf8', 'hex');
  ciphertext += cipher.final('hex');

  return {
    ciphertext,
    iv: iv.toString('hex'),
    tag: cipher.getAuthTag().toString('hex'),
    keyVersion: KEY_VERSION,
  };
}

export function decryptCredentials(
  envelope: EncryptedEnvelope,
  context: EncryptionContext,
  kekHex?: string,
): Record<string, unknown> {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getMasterKey(kekHex),
    Buffer.from(envelope.iv, 'hex'),
  );
  decipher.setAAD(buildAad(context));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'hex'));

  let plaintext = decipher.update(envelope.ciphertext, 'hex', 'utf8');
  plaintext += decipher.final('utf8');
  return JSON.parse(plaintext) as Record<string, unknown>;
}

export function maskCredential(value: string | undefined): string {
  if (!value) return '';
  if (value.length <= 8) return '••••••••';
  return `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}
