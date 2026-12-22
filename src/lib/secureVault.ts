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
  const defTs = "v2.2JpoPzFm04AtOZb9.PF3TaVEskjewlw0VYsgRF5FYAfwa5awqV-RweYJrgMWoSqkVT8COywTwcgw2asJW2DI";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.zhXdTm9jij7Nesqp._WGE2WblpTNSg94KHn1nUMxkye8LyuuG3UYBdTJVGNJaMQ3CHcQnq5CXQ43QXETmlta7SAFKBnHkA0GaiM5-YkZU6oVpR-QaFUd1LGWWz1JRBDfz64S2T4XeCg4YR2HvhdSLuqUdBhwNC0UYJaowsVac4jrZRpSZzDbSxvoacPalVELPCFPvUeJKW1pt-dtIOEwssgDF3DhM58jWG-fMv1523Sf-ghqY-MelVbWgtaiGEjq1qGQGCcqWSMggBI-akSaBEtOYnAreZMxAwfTaSXvgM_3-eopefonEhBwkxy1L-uyJxAQT2BQmSD_DQyQnk5TqLA7eiyfCDFO9GudD_0K_otdTP_Y5p1M3hdDJMv5yfSwNwIns_YMYYscI-laqzmPJOZDtD8gc5f2MxwW4kO1p01eEsfKvSJu-Ie74fOXkJeysXpxXRyI7AX6oZko7gqRpUK4bpW6_pkoNI52hTonoPTGTzluUPtzyPtFUxXfMZddVL4gSvYnwTqG2a_VDYsIMB9q5D0CF2nxXR7j7iVQzP4vMz3-oOm6IAGvlx6BrUSAknYlDRfMITWa-o2TKrgcs87extVQmmtIvqw_X1JRxA6l3WD8";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.2JpoPzFm04AtOZb9.PF3TaVEskjewlw0VYsgRF5FYAfwa5awqV-RweYJrgMWoSqkVT8COywTwcgw2asJW2DI";
