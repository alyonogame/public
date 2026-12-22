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
  const defTs = "v2.xQ-lggwScWYjsP9H.OkwDrIuES-97fOWpgAlrMy5VC9Xp6PHW2EtqKGsxAb6PS8ehapgK1pTngsfDoTAa-aI";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.gpldbAirjG2JoBbY.HeRNWeBdJhcbybhdPFW4HCgTvZNB9a6ncmpkHIMRSkFIJXZkcPlqyLDT0fvnTl2-92bhlKAGkPjCheL9VbZEryKXMF059ySbsjJhQ0UzueWkbR8-uD4mf_kqhFb4mC6sRDZ6-wl-oYBtmdRHckOVQKfT4HdHisZI7i9hzym8wdpx-KqGKRnwkY61ztaG-8z3DHnTXcg3UfduLij7Yt1AZ5uQaeqq7FtfgxkNVI8qdi0C5EkDaDXbhMcXwHFiG_2sUPEhONrE5jKhpDEAeMp1w_JTrlqCGiA0EIH0u4KjgH1FRlbgUECi6bTRo3E5Bo6Q3D1kB2YP7AykSYE_juvRTIFbr7WFZGEF5BmDHfVxFVPLoKFSBeHgOMG6ggNibjCnRqegEYTAvKNVXaKCPvCf8rFG6j2oTNRPVsT71y-vyR17xv3QZUqk7NGd3GzmOANe4bPWaAQhIedloTZlqIPcPPKfhMsmnFry6QPfrsg4hnOe19NojZYD6vt8vsh7EetMP8UwDFkpiqrOXkdrDZDs_iDHZjDYqV-cWfKXIY7eHBZ38eh5bQprC4zeFGqajNW35pPPRHA1gVMI-dLmvxX_svv9lShXNQI";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.xQ-lggwScWYjsP9H.OkwDrIuES-97fOWpgAlrMy5VC9Xp6PHW2EtqKGsxAb6PS8ehapgK1pTngsfDoTAa-aI";
