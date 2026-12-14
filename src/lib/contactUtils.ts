export const CONTACT_FORM_CATEGORIES = [
  'General Inquiry',
  'Report Broken Link',
  'Content / Copyright Removal Request',
  'App Listing Update',
] as const;

export type ContactFormCategory = (typeof CONTACT_FORM_CATEGORIES)[number];

export const DEFAULT_CONTACT_TELEGRAM_WARNING =
  'Only trust the official Telegram link listed here. Our team will never message you first or ask for passwords, OTPs, or payments.';

export const DEFAULT_CONTACT_RESPONSE_TIME =
  'All valid inquiries, broken link reports, and copyright or content removal requests are reviewed within 24 to 72 hours.';

export const DEFAULT_CONTACT_DISCLAIMER =
  'This website is an independent informational directory. We are not the developer, publisher, or payment operator of any listed third-party apps, and we cannot manage third-party user accounts or process app-related payments.';

export interface NormalizedTelegramSupport {
  href: string;
  handleLabel: string;
}

export function normalizeSupportEmail(raw?: unknown): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/^mailto:/i, '')
    .trim();
  if (!cleaned || /\s/.test(cleaned)) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) return '';
  return cleaned;
}

export function normalizeTelegramSupport(raw?: unknown): NormalizedTelegramSupport | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;

  // Reject unsafe schemes immediately
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;

  // Handle plain @username or bare username
  if (/^@?[a-zA-Z0-9_]{3,64}$/.test(trimmed)) {
    const cleanHandle = trimmed.replace(/^@+/, '');
    return {
      href: `https://t.me/${cleanHandle}`,
      handleLabel: `@${cleanHandle}`,
    };
  }

  let candidate = trimmed;
  if (/^(t\.me|telegram\.me|telegram\.dog)\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    const pathSegment = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
    const isTelegramHost =
      host === 't.me' ||
      host === 'www.t.me' ||
      host === 'telegram.me' ||
      host === 'www.telegram.me' ||
      host === 'telegram.dog';

    if (isTelegramHost && pathSegment && !pathSegment.startsWith('+') && pathSegment.toLowerCase() !== 'joinchat') {
      return {
        href: parsed.toString(),
        handleLabel: `@${pathSegment.replace(/^@+/, '')}`,
      };
    }

    return {
      href: parsed.toString(),
      handleLabel: isTelegramHost ? 'Official Telegram Channel' : parsed.hostname,
    };
  } catch {
    return null;
  }
}

export function isValidOptionalTargetUrl(raw?: unknown): boolean {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return true;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface ContactSubmissionInput {
  name?: unknown;
  email?: unknown;
  category?: unknown;
  targetUrl?: unknown;
  message?: unknown;
}

export interface ValidatedContactSubmission {
  ok: true;
  data: {
    name: string;
    email: string;
    category: ContactFormCategory;
    targetUrl: string;
    message: string;
  };
}

export interface InvalidContactSubmission {
  ok: false;
  error: string;
}

export function validateContactSubmission(
  input: ContactSubmissionInput
): ValidatedContactSubmission | InvalidContactSubmission {
  const name = String(input?.name ?? '')
    .replace(/<[^>]*>?/gm, '')
    .trim()
    .slice(0, 120);
  const email = normalizeSupportEmail(input?.email);
  const rawCategory = String(input?.category ?? '').trim();
  const targetUrl = String(input?.targetUrl ?? '').trim().slice(0, 500);
  const message = String(input?.message ?? '')
    .replace(/<[^>]*>?/gm, '')
    .trim()
    .slice(0, 2000);

  if (!name) {
    return { ok: false, error: 'Please enter your name.' };
  }
  if (!email) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!CONTACT_FORM_CATEGORIES.includes(rawCategory as ContactFormCategory)) {
    return { ok: false, error: 'Please select a valid category.' };
  }
  if (!isValidOptionalTargetUrl(targetUrl)) {
    return { ok: false, error: 'Target Page URL must be a valid http(s) URL or site path.' };
  }
  if (!message) {
    return { ok: false, error: 'Please enter your message.' };
  }

  return {
    ok: true,
    data: {
      name,
      email,
      category: rawCategory as ContactFormCategory,
      targetUrl,
      message,
    },
  };
}
