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
  const defTs = "v2.9ytq14hDaORDa2x_.FSCui57Xac2kVvbQS91SsyfmeKD4VQMXOeWnikykqY3RBELLg_--bpCBF7tfPIiM7lg";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.l4gbF8siQKsqyHpu.tOliu5lOm2v7zueGpFZughr2j6TJDujL94MWr7M2kKngKm_rQPOCC_khjjtMVA-tvAtlsU0tvEoCiwimc5aIMP_CSWmg6qyRKmi5db5ezIU6vCv71UEGLi1AmKf4IiAgup-5kWAfsUHRJem9oktqShOw6mVHPpQEaqK01Ntdh7e8fL_PV9QF9AJROs2frG6aKAPWbckeASxoCxwLqYVLsFtBpjpAno9cyZ7mr7uhoLMAo6AbhRM_ZckEVijUVKQcl4Mv1hMyDILofA6lLD3ZEb7BcvPnFOx5YEAHFo8kCSFr5y9bJPCE9wkxCrttlgaywbZud_4FqIU55FEpB5VImvTw31If8u62FJCTe68uTv5NvYqnvS76mcwYJVjcNEdfDnYiBvXpBD8eFthtcLFcUX0MxGKqv2bnWgtLvZK3Cl9HHt2w1HTeZld49A1unXXdPkVFXpEdarQ0sAfiqs3HhFXz4_LmvB13YK_CTG6nEdKsm-eLq03fth3V0A1gyAUtydp9M7pL17aDAvnic5NG6gL-dC66A2AqwdTEQ9HUTW_lKJ0TyjmPG3U1Qriv5_zXW5QeX5pxoaZFFTovSpBF4sA7RHe7wLw";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.9ytq14hDaORDa2x_.FSCui57Xac2kVvbQS91SsyfmeKD4VQMXOeWnikykqY3RBELLg_--bpCBF7tfPIiM7lg";
