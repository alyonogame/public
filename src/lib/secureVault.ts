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
  const defTs = "v2.FtNmh_BmrOjSzfg8.MCVI7QwAtQPCGG850x9rJhl4Q0G6q8fVVA9wmzkMPoOpEtlGEj3qv8x81dbCWYyVNA0";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.nxnsH_bumcW1tvpg.UCXzI7rE-62uTjrEZ_iViw50BPeGJpFXDmPOdVf8hCmmaaYKG-sAHvHC8neTrZA9GxzVmYk7mprWhbqaavb12peA3nHMm6aPyhxlB-BfOGlO95CvpEhV6fBB2bT8HwzdQYuISWx46BUTzX_EDjnAO_sr53DFj_NngMuPviHJC1XxOTIP5PCj5HvnQ7KCsNqDgzBo8L841_R0lwr8GO-waVYK4qbLBktmYQj-D5Qq1X0WFxUJ3HqMYpkdRDc0rKA16j40OftpEzlaSt0BW6WLKf2KbEdqV9GuxmO61LyBFWuDeeV0pXbcTtIOEBanS7MdXwksnLWEPyfglOHWMeh4UurFmT2ujwvI6nL3pnxujsmkpyu_--PewBX8edILPLOcdC_pryDmmOsLTWZ5irLdvEbodjmul2HMmTWmlIDJh_QwWvHAzCplPz20jGvo5b91P99dQP7SCGAeUmcYvJEx0B-zg6M5I9P83nOx6hw9tav6yoQiR_a5IMW8cqC5rwJ3fkPbiDp053Mz09cHbZOSWEVkDpC_WHC4NOOWqNJb85W6PWBXmE553IcEUObxMW_8Fy9w-lUV6uDIF214dd0lyZKptlsFNBE";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.FtNmh_BmrOjSzfg8.MCVI7QwAtQPCGG850x9rJhl4Q0G6q8fVVA9wmzkMPoOpEtlGEj3qv8x81dbCWYyVNA0";
