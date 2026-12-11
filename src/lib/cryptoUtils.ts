import CryptoJS from 'crypto-js';

function isRealKeyValue(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const clean = val.trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  if (
    !clean ||
    clean === 'PLACEHOLDER' ||
    clean === 'undefined' ||
    clean === 'null' ||
    clean.includes('REPLACE_WITH_YOUR_REAL_KEY') ||
    clean.includes('YOUR_API_KEY')
  ) {
    return false;
  }
  return true;
}

export function getEnvSecretKeys(explicitKey?: string): string[] {
  const keys: string[] = [];
  const add = (k?: string) => {
    if (isRealKeyValue(k)) {
      const clean = String(k).trim().replace(/^["'`]+|["'`]+$/g, '').trim();
      if (clean.length > 0 && !keys.includes(clean)) {
        keys.push(clean);
      }
    }
  };
  add(explicitKey);
  if (typeof process !== 'undefined' && process.env) {
    add(process.env.AES_KEY);
    add(process.env.AES_KEY_PREVIOUS);
    add(process.env.VAULT_SECRET_KEY);
    add(process.env.VITE_VAULT_SECRET_KEY);
    add(process.env.AES_SECRET);
    add(process.env.VITE_AES_SECRET);
  }
  try {
    const metaEnv = import.meta.env as Record<string, any> | undefined;
    if (metaEnv) {
      add(metaEnv.VITE_VAULT_SECRET_KEY);
      add(metaEnv.VAULT_SECRET_KEY);
      add(metaEnv.VITE_AES_SECRET);
      add(metaEnv.AES_SECRET);
    }
  } catch {
    // ignore
  }
  return keys;
}

export function getAesSecret(): string {
  const keys = getEnvSecretKeys();
  return keys[0] || '';
}

export function encryptData(plainText: string, secretKey?: string): string {
  if (!plainText || typeof plainText !== 'string') return '';
  const trimmed = plainText.trim();
  if (!trimmed) return '';
  const keys = getEnvSecretKeys(secretKey);
  const key = keys[0];
  if (!key) {
    return '';
  }
  return CryptoJS.AES.encrypt(trimmed, key).toString();
}

export function decryptData(cipherText: string, secretKey?: string): string {
  if (!cipherText || typeof cipherText !== 'string') return '';
  const cleanText = cipherText.trim();
  if (!cleanText) return '';

  if (cleanText.startsWith('http://') || cleanText.startsWith('https://')) {
    return cleanText;
  }

  const keysToTry = getEnvSecretKeys(secretKey);
  for (const key of keysToTry) {
    try {
      const bytes = CryptoJS.AES.decrypt(cleanText, key);
      const originalText = bytes.toString(CryptoJS.enc.Utf8);
      if (
        originalText &&
        (originalText.startsWith('http://') ||
          originalText.startsWith('https://') ||
          originalText.startsWith('{') ||
          originalText.startsWith('['))
      ) {
        return originalText.trim();
      }
    } catch {
      // Try next configured env key
    }
  }

  return '';
}

export function generateSha1(input: string): string {
  return CryptoJS.SHA1(input).toString(CryptoJS.enc.Hex);
}

export function getFallbackAes(): string {
  return getAesSecret();
}

export const safeEncrypt = encryptData;
export const safeDecrypt = decryptData;
