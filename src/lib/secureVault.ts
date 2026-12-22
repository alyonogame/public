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
  const defTs = "v2.ymej1SXjYj-BzcDP.SKrKf5KrC8nSj332GCi4oiyy754T7WEwX8kJ-upwfjNQzuexcIflF4m9ITbwS4T0c4A";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.y2K_2dBUMZuzItAg.TorMN5A3pHqsJDbzO9fZ9Z-42682O_hy9a0dOx1TipUcMGe7p1_pqfD2S2K4RGM_m5Y39RBFhujBfiPLBXodO5KmOGQO2eYxdPXy9o3S6TwvbsJ8mdw10gfLHyQPM2yaUltTNLrJQ9BtKwZjg-HdFhXfx7nuqI0nrDjDOsPp0XFw8Y5AfKgG_etFsyOZ175VqiuqsV17hz4KPjdH9X4kgPr6huJCvhP8MuVwzOCDbMC2awZEIcO5qudq03WZYsqZ-JPNciaY8yQrPMYwh9JmrEwmSsPHdHUKApO10z0r_rEOt8JQfGpqowDWjv5hzbDDjFF_5lhM4om7NmvouVD4b6Ih-46n35XXdh9LgO1vtG2MotU3UqvrhJ7UvDBbB651d1tabOhK0uoxXiV2Gbriw0KJ5x6xGCxt2_woFZSy_fQTox-BXeJkhQPptmUY8xc8wjIn7mVcn0F9NwT_p6ywuto6xZYlPYT9ptYZZgato7hUNPTO0x6VCJEZhBPFHZwB172ecuLeF1TJDxWjcIzak8zhcP562kRXQq7gRJEHysqKLcNpU1lnCCzF53QwrHCGeGNJJgW_H966PZxQ8oZ_5g0K9REBFww";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.ymej1SXjYj-BzcDP.SKrKf5KrC8nSj332GCi4oiyy754T7WEwX8kJ-upwfjNQzuexcIflF4m9ITbwS4T0c4A";
