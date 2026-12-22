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
  const defTs = "v2.xJWoujCCBgvYY5-V.7RjG04xMnRi0Na_coFia-K5wvFwZt3r6fTl5DFcHP00gZowMWCkhR-iKukfuR64D2lc";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.ZdYfFvEakdBik77j.Yna6guTTgHxXrQJLuSRnN0CICDf5hLNcOdwwgzoz-IXyBNMZzqoVY8AZ1Xo-AQegl3UnAuhf72sY8MSEB239qRemYuJ44Le_Xa_PQnDGkNjEP3npZgmiXkoKpiWV7Qty4Ail2nJGA06BlUygWSZzryQ-EQHsYSbi3NyI9UoXus60_vsINCnVMcwiu6JlytCH31CpypmXaOfJ_H90xxi7M2kBkjt0TM1LnyL0aY4NP_8w8KDpyS2Iq7CAtrz-GClwtkC3Ky_msRmndf16d79XPUHIVxuG0Jn4fKkDlykYbdcFrZ4d7c9XRQbwWObpj3HBJwX5f0c0OKSX071Pl03Y-d-bDq7DfHijlkmHKGDf-_EFLXrybQVOZaUklrWsOrLjwOuGTEcfD2ts4KV-cK5PQLgCF48UZf0cxT6CWkWEHqjAfxTWf5hLik5ICn7iIpSvUwFtEZjn4fPyWe-es17Sl-tNdWdc3JTFZWIkofoEwhOd62XvdRG77Ham6uazhIW_NkWuH4ampfW4P6oXigL6ixWeaWUL0QnYEkQ5LxnR2tIJZviku8BIHhChUFGwl06V9PzUBXRo8v7MTLOv3EL8bFrxpvo5cd0";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.xJWoujCCBgvYY5-V.7RjG04xMnRi0Na_coFia-K5wvFwZt3r6fTl5DFcHP00gZowMWCkhR-iKukfuR64D2lc";
