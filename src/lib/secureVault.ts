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
  const defTs = "v2.ZAQjDMn67CC_jlLk.pdPjfO2SjRabztz_ogkW-ZpjsS1fOMrRbp0wndbKZ2Fe0xycpcn3wirQ31ldyYcc_xI";
  return `export { getEnvSecretKeys, getAesSecret, encryptData, decryptData, safeEncrypt, safeDecrypt } from './cryptoUtils';\nexport const ENCRYPTED_LINKS = ${JSON.stringify(String(c || '').trim())};\nexport const ENCRYPTED_VAULT = ENCRYPTED_LINKS;\nexport const ENCRYPTED_TURNSTILE_SECRET = ${JSON.stringify(String(ts || defTs).trim())};\n`;
}

export const ENCRYPTED_LINKS = "v2.7YZTL2sp-d2frvYF.bGj8JTbyEpV3-ClZTGXaNtwW2LV-q6MTIM6TDroB2qLc5myLlUIc4a-PzUHL2IJQ1uZ-_unytS-vjPaeM-OvBz9t6v6uiKktO7uuDoNGrXvpvnn-loFQZIol2htB3xVN_jKW2ubazCKuMVR1b5KkCUvcY18jhp0lzr5GWsHy2o_L3KsXHomwUiy9ERU2LarhhwcpobdC5CjxQbLUJy5viegW0lLS70lL8bJjC3__NSgnqlMIOjAWjm5mkVsMmYR-vUpUBSyXCXcrKLCEAGVcDMIKwCKasaCFdQ6jzGU1nute19-IjTVtZ0i3Nte73cz6csniKUMha8ZF0b0NNhax3WtmCLgNsszB5RmIu3jbJQlw2iaShOjYwbx7ScYy4LjPVQ1l1Z5qVQfguCLOjlv1NTrTbg";
export const ENCRYPTED_VAULT = ENCRYPTED_LINKS;
export const ENCRYPTED_TURNSTILE_SECRET = "v2.ZAQjDMn67CC_jlLk.pdPjfO2SjRabztz_ogkW-ZpjsS1fOMrRbp0wndbKZ2Fe0xycpcn3wirQ31ldyYcc_xI";
