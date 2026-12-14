import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  Copy,
  Check,
  Send,
  ShieldAlert,
  Clock,
  Info,
  ArrowLeft,
  Loader2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import Meta from '../components/Meta';
import { useData } from '../contexts/DataContextPublic';
import { normalizeNonWwwDomain } from '../lib/seoUtils';
import { submitLiveReport } from '../lib/communityFirebase';
import {
  CONTACT_FORM_CATEGORIES,
  ContactFormCategory,
  DEFAULT_CONTACT_DISCLAIMER,
  DEFAULT_CONTACT_RESPONSE_TIME,
  DEFAULT_CONTACT_TELEGRAM_WARNING,
  normalizeSupportEmail,
  normalizeTelegramSupport,
  validateContactSubmission,
} from '../lib/contactUtils';

export default function Contact() {
  const { settings, fetchSettings } = useData();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<ContactFormCategory>(CONTACT_FORM_CATEGORIES[0]);
  const [targetUrl, setTargetUrl] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const fetchAttemptedRef = React.useRef(false);

  const origin = typeof window !== 'undefined' ? normalizeNonWwwDomain(window.location.origin) : '';

  const supportEmail = normalizeSupportEmail(settings?.support_email);
  const telegramInfo = normalizeTelegramSupport(settings?.helpline_telegram);
  const telegramWarning =
    String(settings?.contact_telegram_warning || '').trim() || DEFAULT_CONTACT_TELEGRAM_WARNING;
  const responseTimeText =
    String(settings?.contact_response_time_text || '').trim() || DEFAULT_CONTACT_RESPONSE_TIME;
  const directoryDisclaimerText =
    String(settings?.contact_directory_disclaimer_text || '').trim() || DEFAULT_CONTACT_DISCLAIMER;

  useEffect(() => {
    if (fetchAttemptedRef.current || !fetchSettings) return;
    const ssrPath =
      typeof window !== 'undefined' ? String((window as any).__INITIAL_DATA__?._ssrPath || '') : '';
    if ((!supportEmail || !telegramInfo) && ssrPath !== '/contact') {
      fetchAttemptedRef.current = true;
      fetchSettings();
    }
  }, [supportEmail, telegramInfo, fetchSettings]);

  const handleCopyEmail = async () => {
    if (!supportEmail) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(supportEmail);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = supportEmail;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorText('');
    setSuccess(false);

    const validation = validateContactSubmission({
      name,
      email,
      category,
      targetUrl,
      message,
    });

    if ('error' in validation) {
      setErrorText(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      const payload = validation.data;
      let submitted = false;

      try {
        const res = await fetch('/api/v1/public/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          submitted = data?.persisted === true;
        } else if (res.status === 400 || res.status === 429) {
          const data = await res.json().catch(() => null);
          setErrorText(data?.error || 'Unable to submit right now. Please check your details and try again.');
          return;
        }
      } catch {
        // Fallback to direct community report store on static deployments
      }

      if (!submitted) {
        const composedDetails = [
          `Name: ${payload.name}`,
          `Email: ${payload.email}`,
          payload.targetUrl ? `Target Page URL: ${payload.targetUrl}` : '',
          `Message: ${payload.message}`,
        ]
          .filter(Boolean)
          .join('\n');

        await submitLiveReport({
          type: 'app_flag',
          appId: 'contact-us',
          appName: payload.category,
          reason: payload.category,
          description: composedDetails,
          reporterEmail: payload.email,
        }).catch(() => {});
      }

      setSuccess(true);
      setName('');
      setEmail('');
      setCategory(CONTACT_FORM_CATEGORIES[0]);
      setTargetUrl('');
      setMessage('');
    } catch {
      setErrorText('Failed to send your request. Please try again or reach us via email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-0 sm:px-4 py-3 sm:py-6 pb-16 min-h-[70vh] text-left">
      <Meta
        title={settings?.contact_meta_title || 'Contact Us'}
        description={
          settings?.contact_meta_description ||
          'Reach our official support and abuse desk, submit a report, or request content updates.'
        }
        canonical={origin ? `${origin}/contact` : '/contact'}
      />

      <div className="mb-3 sm:mb-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] py-1 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Home
        </Link>
      </div>

      <header className="pb-4 mb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 text-balance">
          Contact Us
        </h1>
      </header>

      {/* 4. Response Time Commitment Banner */}
      <section
        aria-label="Response Time Commitment"
        className="mb-6 sm:mb-8 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-4 sm:p-5 flex items-start gap-3.5"
      >
        <div
          className="w-9 h-9 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 mt-0.5"
          aria-hidden="true"
        >
          <Clock className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-1">
            Response Time Commitment
          </h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {responseTimeText}
          </p>
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          {/* 1. Official Support & Abuse Email */}
          <section
            aria-labelledby="contact-email-heading"
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Mail className="w-4 h-4" />
              </div>
              <h2
                id="contact-email-heading"
                className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100"
              >
                Official Support &amp; Abuse Email
              </h2>
            </div>

            {supportEmail ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href={`mailto:${supportEmail}`}
                  className="text-sm sm:text-[15px] font-semibold text-blue-700 dark:text-blue-400 hover:underline break-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
                >
                  {supportEmail}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-label={`Copy ${supportEmail}`}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Official support email is currently unavailable. Please use the Contact &amp; Report Form.
              </p>
            )}
          </section>

          {/* 2. Official Telegram Support Link */}
          <section
            aria-labelledby="contact-telegram-heading"
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Send className="w-4 h-4" />
              </div>
              <h2
                id="contact-telegram-heading"
                className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100"
              >
                Official Telegram Support
              </h2>
            </div>

            {telegramInfo ? (
              <div className="pt-0.5">
                <a
                  href={telegramInfo.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{telegramInfo.handleLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            ) : (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Official Telegram support link is currently unavailable. Please use the Contact &amp; Report Form.
              </p>
            )}

            <div className="flex items-start gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <p>{telegramWarning}</p>
            </div>
          </section>

          {/* 5. Directory Scope Disclaimer Box */}
          <section
            aria-labelledby="contact-disclaimer-heading"
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/40 p-4 sm:p-5 space-y-2"
          >
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0" aria-hidden="true" />
              <h2
                id="contact-disclaimer-heading"
                className="text-sm font-bold text-zinc-900 dark:text-zinc-100"
              >
                Directory Scope Disclaimer
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {directoryDisclaimerText}
            </p>
          </section>
        </div>

        {/* 3. Simple Contact & Report Form */}
        <section
          aria-labelledby="contact-form-heading"
          className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 sm:p-6"
        >
          <div className="pb-3 mb-5 border-b border-zinc-200/80 dark:border-zinc-800/80">
            <h2
              id="contact-form-heading"
              className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100"
            >
              Contact &amp; Report Form
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Name
              </label>
              <input
                id="contact-name"
                name="name"
                autoComplete="name"
                required
                type="text"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Email
              </label>
              <input
                id="contact-email"
                name="email"
                autoComplete="email"
                required
                type="email"
                placeholder="Your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="contact-category"
                className="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Category
              </label>
              <select
                id="contact-category"
                name="category"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value as ContactFormCategory)}
                className="w-full min-h-[46px] pl-3.5 pr-9 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {CONTACT_FORM_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="contact-target-url"
                className="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Target Page URL <span className="font-normal text-zinc-500 dark:text-zinc-400">(Optional)</span>
              </label>
              <input
                id="contact-target-url"
                name="target_url"
                type="text"
                inputMode="url"
                placeholder="https://... or /app/..."
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                name="message"
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your inquiry, broken link, removal request, or listing update..."
                className="w-full px-3.5 py-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 h-36 sm:h-40 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium resize-y"
              />
            </div>

            {errorText && (
              <div
                role="alert"
                className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{errorText}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300"
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Request submitted. Valid reports and inquiries are reviewed within 24 to 72 hours.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-lg transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>Submit Request</span>
              )}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
