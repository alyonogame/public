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
  const defTs = "v2.IDcgapi-9Cy8sSka.Mev-_CzIDg9sqZkZcPZCjdojxbRssZ-jtYwv99KpbS-vVlwcP9YdlU1n4Y6EKnFnN_c";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.tjPs55L3y1biCGug.msLk8kpJjDhI7WTWyL6s4rWpvbddA2xlNth2Rbn6GeN-TBKiy2cQ_gE8rKJI6i6DR9WCVtXf1senKK1FhXLrgAQZooQBayYMAvIy-P4QeaDv0NKxh057PzrNVgOPJcOJVpeyq0UY5ZC-_7qi-G-R2lmWauIjBdFAQF-gQ8Li1-E9TTags-UeK8rY57aPkBz3jhJUkGQnYxNnCXo9MKeviAOhDUxS4V_E_bogvmqdwABUv5YzPpYqv0ek7-WVLBngfCugLa46s90r40y0uB9R-FPPyvZrQW3I2JURoeB55t4232S7C0fHN4o4URTWA0kqzehWfXJ1s2XZePsb3hqDJUVtW9t7-wsSiPGXzyBVayljaTLsUcAnFhKa9NA-pt8RMx9pSCBKUx73R3kox0HrjHsdoiQe2URIugjVC-PlSK-pF7kJ_lefF_ZEyxfmm5z-QtxjtErwi6OvJWsPIGHw5kp4EBqcbipDTxyEttOjRUkoGJ-ur6mOapBQMqMiH_bObNrjCLh5rDhfZwJ4WDdqIQp7MM9vvVxz7-8LH5ZIH43-Uopn0GdxDl7EqDcXJcnZC6KlR7_gqHrmgpX-91ZbXhwO5JpkaZg";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.IDcgapi-9Cy8sSka.Mev-_CzIDg9sqZkZcPZCjdojxbRssZ-jtYwv99KpbS-vVlwcP9YdlU1n4Y6EKnFnN_c";
