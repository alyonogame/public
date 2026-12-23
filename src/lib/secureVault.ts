import {
  getEnvSecretKeys,
  getAesSecret,
  encryptData,
  decryptData,
  safeEncrypt,
  safeDecrypt,
} from './cryptoUtils';

export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt };

export function encryptLinks(linksMap: Record<string, string>, secretKey?: string): string {
  return safeEncrypt(JSON.stringify(linksMap), secretKey);
}

export function decryptLinks(ciphertext: string, secretKey?: string): Record<string, string> {
  if (!ciphertext || typeof ciphertext !== 'string' || !ciphertext.trim()) return {};
  const dec = safeDecrypt(ciphertext.trim(), secretKey);
  if (!dec) return {};
  try {
    const parsed = JSON.parse(dec);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {}
  return {};
}

export function generateSecureVaultFile(c: string, ts?: string): string {
  const defTs = "v2.sdc6MgUFbuxsTvph.FnItNkURRXbfJt0v1Cp03IpzlT07Uv5ukyEr2FU-CIk7D0SON7qUrBVF2OUBUfXZIS0";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.Q_-hvdf-EMMrrTwQ.qB5LDN-qwzOgnpbwWhnnUwqoRPp9VFc6iA3hTc0ca4jesWTlS086CiKGEgpj11Mas8qgus_B5qp0Nkn5HR8qv2lq5xtvQHslxokjxEcKP0rNSsN8h97cZ31JwvRLZZNTdFJxBndHARZQjPNMPPlSYd3A12Q-CdA5X90EA0SKt-MDA-cGcUO_50i5YDlSjFU2_oG3ZQ8sEOjf7mTJS9RoszAV8Z7X1aPiI6fT5b9iIBSvt8Lz_dcixbNC-e7_jbF9Ii8TrrLyK9xQ8WXfG9opdnchwtlgTG53xzz34mNxzQnSsgcCqOkwojolSHi7r5S37sG8e3ZVdQqbOZv8sVbIZNWqokH3fHuiuYxMKag7HJFBrLN6V9jsHIAoatTcqwU1gTAoVmX8OrxE12-9K717vOCMxI939SQ0rDi6p4yImGQTjOceqTNQm1Z8fV3YmvTSQTBfjU3YsAmBAL55WuwJyf9ZsOi6qmr0gQl5M-bkTEJ-cBpF5y050Y_15m1nYDERnaZDt5kHTGloXIwV9aUsqKQhphHWtkKykl7nUC84PCXvkBqCe1H7JW3izVWA3agE8cpP46QRuZy8vGxIToYa_0AEG97IUxg";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.sdc6MgUFbuxsTvph.FnItNkURRXbfJt0v1Cp03IpzlT07Uv5ukyEr2FU-CIk7D0SON7qUrBVF2OUBUfXZIS0";
