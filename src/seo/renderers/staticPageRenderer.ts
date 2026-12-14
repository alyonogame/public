import { getField, optimizeImageUrl, cleanFaqQuestion } from '../utils';
import {
  DEFAULT_DISCLAIMER_HTML,
  DEFAULT_ETHICS_HTML,
  DEFAULT_PRIVACY_HTML,
  DEFAULT_TERMS_HTML,
  DEFAULT_RESPONSIBILITY_HTML,
  DEFAULT_REPORT_REMOVAL_HTML,
  DEFAULT_NOTICE_HTML,
  DEFAULT_ABOUT_HTML
} from '../../lib/defaultLegalContent';
import {
  CONTACT_FORM_CATEGORIES,
  DEFAULT_CONTACT_DISCLAIMER,
  DEFAULT_CONTACT_RESPONSE_TIME,
  DEFAULT_CONTACT_TELEGRAM_WARNING,
  normalizeSupportEmail,
  normalizeTelegramSupport,
} from '../../lib/contactUtils';
import { escapeHtml, sanitizeHtml } from './common';

export function renderCategoriesList(categoriesList: Array<{ name: string; slug: string; count: number }>, settings: any): string {
  let catsHtml = '';
  categoriesList.forEach(cat => {
    const descPreview = '';
    catsHtml += `
      <a href="/category/${encodeURIComponent(cat.slug)}" class="group flex items-center justify-between gap-3 px-4 py-3.5 min-h-[60px] rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 text-left transition-colors duration-150 cursor-pointer no-underline">
        <div class="min-w-0 flex-1">
          <div class="flex items-baseline justify-between gap-2 min-w-0">
            <span class="font-semibold text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 truncate">${escapeHtml(cat.name)}</span>
            <span class="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">${cat.count} ${cat.count === 1 ? 'app' : 'apps'}</span>
          </div>
          ${descPreview ? `<p class="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">${escapeHtml(descPreview)}</p>` : ''}
        </div>
        <svg class="w-4 h-4 text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300 shrink-0 transition-colors" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"></path></svg>
      </a>
    `;
  });

  return `
    <div class="w-full max-w-5xl mx-auto py-3 sm:py-6 px-0 sm:px-4 text-left">
      <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-3 sm:mb-5 text-left">
        <a href="/" class="hover:text-blue-600">Home</a>
        <span>/</span>
        <span class="font-bold text-zinc-800 dark:text-zinc-200">Categories</span>
      </nav>
      <div class="pb-3 sm:pb-4 mb-4 sm:mb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
        <h1 class="text-xl xs:text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white mb-1">Application Categories</h1>
        <p class="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">Browse apps by category.</p>
      </div>
      <div class="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5 px-0">
        ${catsHtml || '<div class="p-8 text-center rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 col-span-full"><p class="text-sm font-medium text-zinc-600 dark:text-zinc-400">No categories configured yet.</p></div>'}
      </div>
    </div>
  `;
}

export function renderDevelopersList(developers: any[], _settings: any): string {
  const devList = (Array.isArray(developers) && developers.length > 0)
    ? developers
    : (Array.isArray(_settings?.developers) ? _settings.developers : []);

  if (devList.length === 0) {
    return `
      <div>
        <div class="w-full max-w-5xl mx-auto px-0 sm:px-4 py-8 sm:py-12 pb-16 min-h-[60vh] flex flex-col items-center justify-center text-center">
          <div class="max-w-lg mx-auto py-8">
            <h1 class="text-2xl sm:text-3xl font-black mb-3 text-zinc-900 dark:text-white uppercase tracking-tight">Our Developers</h1>
            <p class="text-[15px] sm:text-base text-zinc-600 dark:text-zinc-400 font-medium">Information about our developers is not available at this moment. Please check back later.</p>
          </div>
        </div>
      </div>
    `;
  }

  let cards = '';
  devList.forEach((d, idx) => {
    const name = getField(d, 'name') || getField(d, 'title') || 'Developer';
    const logo = getField(d, 'image_url') || getField(d, 'logo_url') || getField(d, 'icon_url');
    const optimizedLogo = logo ? optimizeImageUrl(logo, 256) : '';
    const bio = getField(d, 'bio') || getField(d, 'description') || '';
    const role = String(getField(d, 'role') || '').trim();
    const github = getField(d, 'github') || '';
    const twitter = getField(d, 'twitter') || '';
    const hasSocials = Boolean(github || twitter);
    const initial = (name || 'D').trim().charAt(0).toUpperCase();
    const loadingAttr = idx < 3 ? 'eager' : 'lazy';
    const decodingAttr = idx === 0 ? 'sync' : 'async';
    const priorityAttr = idx === 0 ? ' fetchpriority="high"' : '';

    cards += `
      <div class="border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-5 sm:p-6 transition-all flex flex-col items-center text-center group">
        <div class="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden mb-5 sm:mb-6 border-4 border-white dark:border-zinc-800 shadow-xl group-hover:scale-105 transition-transform duration-500 bg-gradient-to-br from-blue-600/15 to-indigo-600/15 flex items-center justify-center">
          ${optimizedLogo ? `
            <img src="${escapeHtml(optimizedLogo)}" alt="${escapeHtml(name)}" loading="${loadingAttr}" decoding="${decodingAttr}"${priorityAttr} width="128" height="128" class="w-full h-full object-cover" />
          ` : `
            <span class="text-3xl font-black text-blue-600 dark:text-blue-400 select-none" aria-hidden="true">${escapeHtml(initial)}</span>
          `}
        </div>
        <h2 class="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mb-2 tracking-tight">${escapeHtml(name)}</h2>
        ${role ? `<div class="bg-pink-500/10 text-pink-700 dark:text-pink-400 px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest mb-4">${escapeHtml(role)}</div>` : ''}
        ${bio ? `<p class="text-slate-600 dark:text-slate-400 mb-6 flex-grow font-medium text-[15px] sm:text-sm leading-relaxed">${escapeHtml(bio)}</p>` : ''}
        ${hasSocials ? `
          <div class="flex gap-4 mt-auto pt-6 border-t border-black/5 dark:border-white/5 w-full justify-center">
            ${github ? `<a href="${escapeHtml(github)}" target="_blank" rel="noopener noreferrer" class="w-11 h-11 flex items-center justify-center bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl transition-colors text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white" title="GitHub" aria-label="${escapeHtml(name)} GitHub Profile"><svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path><path d="M9 18c-4.51 2-5-2-7-2"></path></svg></a>` : ''}
            ${twitter ? `<a href="${escapeHtml(twitter)}" target="_blank" rel="noopener noreferrer" class="w-11 h-11 flex items-center justify-center bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl transition-colors text-zinc-700 dark:text-zinc-300 hover:text-blue-500 dark:hover:text-blue-400" title="Twitter" aria-label="${escapeHtml(name)} Twitter Profile"><svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"></path></svg></a>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  });

  return `
    <div>
      <div class="w-full max-w-5xl mx-auto px-0 sm:px-4 py-4 sm:py-8 pb-16 min-h-[70vh]">
        <div class="w-full">
          <div class="text-left sm:text-center pb-4 sm:pb-6 mb-6 sm:mb-10 border-b border-zinc-200/80 dark:border-zinc-800/80">
            <h1 class="text-2xl xs:text-3xl sm:text-5xl font-extrabold mb-2 text-zinc-900 dark:text-zinc-100 tracking-tight">Meet Our Team</h1>
            <p class="text-sm sm:text-lg text-zinc-600 dark:text-zinc-400 font-medium max-w-2xl sm:mx-auto">The creative minds and technical experts building the future.</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">${cards}</div>
        </div>
      </div>
    </div>
  `;
}

function resolveLegalContent(raw: unknown, fallbackHtml: string): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  return sanitizeHtml(str || fallbackHtml);
}

function renderStandardLegalLayout(heading: string, statusLabel: string, statusValue: string, emailLabel: string, supportEmail: string, contentHtml: string): string {
  return `
    <div class="w-full max-w-5xl mx-auto px-0 sm:px-4 py-3 sm:py-6 pb-16 min-h-[70vh] text-left">
      <div class="mb-3 sm:mb-5">
        <a href="/" class="inline-flex items-center gap-1.5 min-h-[44px] py-1 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
          <svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 12H5M12 19l-7-7 7-7"></path></svg>
          Home
        </a>
      </div>
      <article>
        <h1 class="text-xl xs:text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 mb-2 sm:mb-3">${escapeHtml(heading)}</h1>
        <div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 pb-3 sm:pb-4 mb-4 sm:mb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div><span class="font-semibold text-zinc-700 dark:text-zinc-300">${escapeHtml(statusLabel)}:</span> ${escapeHtml(statusValue)}</div>
          ${supportEmail ? `<div><span class="font-semibold text-zinc-700 dark:text-zinc-300">${escapeHtml(emailLabel)}:</span> ${escapeHtml(supportEmail)}</div>` : ''}
        </div>
        <div class="rich-html-boundary open-page-body max-w-none text-[15px] sm:text-base text-zinc-700 dark:text-zinc-300 font-medium leading-[1.7]">${contentHtml}</div>
      </article>
    </div>
  `;
}

export function renderAbout(settings: any): string {
  const content = resolveLegalContent(getField(settings, 'about_content'), DEFAULT_ABOUT_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout('About Us', 'Platform', 'Verifiable & Transparent', 'Inquiries', email, content);
}

export function renderContact(settings: any): string {
  const email = normalizeSupportEmail(getField(settings, 'support_email', ''));
  const telegram = normalizeTelegramSupport(getField(settings, 'helpline_telegram', ''));
  const telegramWarning =
    String(getField(settings, 'contact_telegram_warning', '') || '').trim() ||
    DEFAULT_CONTACT_TELEGRAM_WARNING;
  const responseTimeText =
    String(getField(settings, 'contact_response_time_text', '') || '').trim() ||
    DEFAULT_CONTACT_RESPONSE_TIME;
  const directoryDisclaimerText =
    String(getField(settings, 'contact_directory_disclaimer_text', '') || '').trim() ||
    DEFAULT_CONTACT_DISCLAIMER;

  const categoryOptionsHtml = CONTACT_FORM_CATEGORIES.map(
    (opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
  ).join('');

  return `
    <div class="w-full max-w-5xl mx-auto px-0 sm:px-4 py-3 sm:py-6 pb-16 min-h-[70vh] text-left">
      <div class="mb-3 sm:mb-5">
        <a href="/" class="inline-flex items-center gap-1.5 min-h-[44px] py-1 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
          <svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 12H5M12 19l-7-7 7-7"></path></svg>
          Home
        </a>
      </div>
      <header class="pb-4 mb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
        <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 text-balance">Contact Us</h1>
      </header>
      <section aria-label="Response Time Commitment" class="mb-6 sm:mb-8 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-4 sm:p-5 flex items-start gap-3.5">
        <div class="w-9 h-9 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
        </div>
        <div class="min-w-0">
          <h2 class="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-1">Response Time Commitment</h2>
          <p class="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">${escapeHtml(responseTimeText)}</p>
        </div>
      </section>
      <div class="grid lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div class="lg:col-span-5 space-y-4">
          <section aria-labelledby="contact-email-heading" class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 sm:p-5 space-y-3">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center shrink-0" aria-hidden="true">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
              </div>
              <h2 id="contact-email-heading" class="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">Official Support &amp; Abuse Email</h2>
            </div>
            ${email ? `
              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a href="mailto:${escapeHtml(email)}" class="text-sm sm:text-[15px] font-semibold text-blue-700 dark:text-blue-400 hover:underline break-all rounded">${escapeHtml(email)}</a>
                <button type="button" aria-label="Copy ${escapeHtml(email)}" class="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 shrink-0 whitespace-nowrap">
                  <span>Copy Email</span>
                </button>
              </div>
            ` : `
              <p class="text-sm text-zinc-600 dark:text-zinc-400">Official support email is currently unavailable. Please use the Contact &amp; Report Form.</p>
            `}
          </section>
          <section aria-labelledby="contact-telegram-heading" class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 sm:p-5 space-y-3">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0" aria-hidden="true">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              </div>
              <h2 id="contact-telegram-heading" class="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">Official Telegram Support</h2>
            </div>
            ${telegram ? `
              <div class="pt-0.5">
                <a href="${escapeHtml(telegram.href)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold whitespace-nowrap">
                  <span>${escapeHtml(telegram.handleLabel)}</span>
                </a>
              </div>
            ` : `
              <p class="text-sm text-zinc-600 dark:text-zinc-400">Official Telegram support link is currently unavailable. Please use the Contact &amp; Report Form.</p>
            `}
            <div class="flex items-start gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              <p>${escapeHtml(telegramWarning)}</p>
            </div>
          </section>
          <section aria-labelledby="contact-disclaimer-heading" class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/40 p-4 sm:p-5 space-y-2">
            <h2 id="contact-disclaimer-heading" class="text-sm font-bold text-zinc-900 dark:text-zinc-100">Directory Scope Disclaimer</h2>
            <p class="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">${escapeHtml(directoryDisclaimerText)}</p>
          </section>
        </div>
        <section aria-labelledby="contact-form-heading" class="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 sm:p-6">
          <div class="pb-3 mb-5 border-b border-zinc-200/80 dark:border-zinc-800/80">
            <h2 id="contact-form-heading" class="text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100">Contact &amp; Report Form</h2>
          </div>
          <form action="#" method="post" class="space-y-4">
            <div>
              <label for="contact-name" class="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Name</label>
              <input id="contact-name" name="name" readonly type="text" placeholder="Your full name" value="" class="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium" />
            </div>
            <div>
              <label for="contact-email" class="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Email</label>
              <input id="contact-email" name="email" readonly type="email" placeholder="Your email address" value="" class="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium" />
            </div>
            <div>
              <label for="contact-category" class="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Category</label>
              <select id="contact-category" name="category" disabled class="w-full min-h-[46px] pl-3.5 pr-9 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium">${categoryOptionsHtml}</select>
            </div>
            <div>
              <label for="contact-target-url" class="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Target Page URL (Optional)</label>
              <input id="contact-target-url" name="target_url" readonly type="text" inputmode="url" placeholder="https://... or /app/..." value="" class="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium" />
            </div>
            <div>
              <label for="contact-message" class="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Message</label>
              <textarea id="contact-message" name="message" readonly class="w-full px-3.5 py-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 h-36 sm:h-40 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 font-medium resize-y" placeholder="Describe your inquiry, broken link, removal request, or listing update..."></textarea>
            </div>
            <button type="button" class="w-full min-h-[48px] bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer">
              <span>Submit Request</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  `;
}

export function renderPrivacy(settings: any): string {
  const content = resolveLegalContent(getField(settings, 'privacy_content'), DEFAULT_PRIVACY_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout('Privacy Policy', 'Security Status', 'Secured & Active', 'Support Email', email, content);
}

export function renderReportRemoval(settings: any): string {
  const content = resolveLegalContent(getField(settings, 'report_removal_content'), DEFAULT_REPORT_REMOVAL_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout('Report & Removal Policy', 'DMCA & Takedowns', 'Active 24/7', 'Compliance Desk', email, content);
}

export function renderTerms(settings: any): string {
  const content = resolveLegalContent(getField(settings, 'terms_content'), DEFAULT_TERMS_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout('Terms & Conditions', 'Agreement Status', 'Active & Binding', 'Support Contact', email, content);
}

export function renderResponsibility(settings: any): string {
  const content = resolveLegalContent(getField(settings, 'responsibility_content'), DEFAULT_RESPONSIBILITY_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout('Platform Responsibility Clause', 'Safety & Compliance', 'Verified Policy', 'Helpdesk', email, content);
}

export function renderNotice(settings: any): string {
  const heading = getField(settings, 'important_notice_heading') || 'Important Notice';
  const content = resolveLegalContent(getField(settings, 'important_notice'), DEFAULT_NOTICE_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout(heading, 'Advisory Type', 'Official Platform Notice', 'Support Contact', email, content);
}

export function renderEthics(settings: any): string {
  const heading = getField(settings, 'ethics_heading') || 'Ethics & Safety';
  const content = resolveLegalContent(getField(settings, 'ethics_discrimination_text'), DEFAULT_ETHICS_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout(heading, 'Policy Status', 'Active & Enforced', 'Compliance Contact', email, content);
}

export function renderDisclaimer(settings: any): string {
  const heading = getField(settings, 'disclaimer_heading') || 'Disclaimer';
  const content = resolveLegalContent(getField(settings, 'disclaimer_text'), DEFAULT_DISCLAIMER_HTML);
  const email = getField(settings, 'support_email') || '';
  return renderStandardLegalLayout(heading, 'Notice Type', 'Liability Disclaimer', 'Support Desk', email, content);
}

export function renderSafetyStatus(slug: string = ''): string {
  return `
    <div class="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <h1 class="text-lg font-bold text-zinc-800 dark:text-zinc-200 mb-2">Resource Node Updating</h1>
      <p class="text-xs text-zinc-600 dark:text-zinc-400 mb-6 max-w-sm">The requested resource index for "${escapeHtml(slug)}" is syncing. Please check back shortly or explore the app directory.</p>
      <a href="/" class="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-xl font-bold text-xs uppercase tracking-wider transition-all hover:opacity-90">
        Return to Hub
      </a>
    </div>
  `;
}

export function render404(urlPath: string, settings: any): string {
  const siteTitle = getField(settings, 'site_title') || '';
  return `
    <div class="py-16 text-center max-w-2xl mx-auto px-4 min-h-[60vh]">
      <div class="inline-flex items-center justify-center w-20 h-20 bg-red-500/10 text-red-600 dark:text-red-400 rounded-3xl mb-6 font-extrabold text-3xl" aria-hidden="true">404</div>
      <h1 class="text-4xl sm:text-5xl font-extrabold text-zinc-900 dark:text-white mb-4">404 - Page Not Found</h1>
      <h2 class="text-lg font-bold text-zinc-600 dark:text-zinc-400 mb-6">The requested resource could not be found</h2>
      <p class="text-sm text-zinc-600 dark:text-zinc-400 mb-8 leading-relaxed">
        The URL <code class="bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded text-red-600 dark:text-red-400 font-mono text-sm">${escapeHtml(urlPath)}</code> does not match any application listing, news bulletin, or page.
      </p>
      <div class="flex flex-wrap items-center justify-center gap-4">
        <a href="/" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-8 rounded-2xl shadow-md transition">Return to Homepage</a>
        <a href="/news" class="bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-bold py-3.5 px-8 rounded-2xl transition">Latest News</a>
      </div>
    </div>
  `;
}

export function renderFaqPage(settings: any): string {
  const siteFaqs = Array.isArray(settings?.website_faqs) ? settings.website_faqs.filter((f: any) => f && f.question && f.answer) : [];
  return `
    <div class="w-full max-w-5xl mx-auto px-0 sm:px-4 py-3 sm:py-6 pb-16 min-h-[70vh] text-left">
      <div class="mb-3 sm:mb-5">
        <a href="/" class="inline-flex items-center gap-1.5 min-h-[44px] py-1 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
          <svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 12H5M12 19l-7-7 7-7"></path></svg>
          Home
        </a>
      </div>
      <div>
        <div class="flex items-center justify-between gap-3 pb-3 sm:pb-4 mb-4 sm:mb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0" aria-hidden="true">
              <svg class="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><path d="M12 17h.01"></path></svg>
            </div>
            <div class="min-w-0">
              <h1 class="text-xl xs:text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
                Frequently Asked Questions
              </h1>
              <p class="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                Everything you need to know about app downloads and verification.
              </p>
            </div>
          </div>
          ${siteFaqs.length > 0 ? `<span class="hidden xs:inline-block text-xs font-semibold text-zinc-600 dark:text-zinc-400 tabular-nums shrink-0">${siteFaqs.length} ${siteFaqs.length === 1 ? 'Question' : 'Questions'}</span>` : ''}
        </div>
        ${siteFaqs.length > 0 ? `
          <div class="rounded-xl sm:rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/50 divide-y divide-zinc-200/70 dark:divide-zinc-800/80 overflow-hidden shadow-2xs">
            ${siteFaqs.map((faq: any, idx: number) => {
              const numLabel = String(idx + 1).padStart(2, '0');
              return `
                <details class="group open:bg-zinc-50/60 dark:open:bg-zinc-900/80 transition-colors duration-200"${idx === 0 ? ' open' : ''}>
                  <summary class="list-none [&::-webkit-details-marker]:hidden w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 min-h-[52px] sm:min-h-[56px] text-left cursor-pointer select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors">
                    <h2 class="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1 m-0">
                      <span class="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 group-open:bg-blue-50 dark:group-open:bg-blue-900/40 group-open:text-blue-600 dark:group-open:text-blue-400 text-[11px] font-bold tabular-nums shrink-0 mt-0.5 transition-colors">${numLabel}</span>
                      <span class="text-[14.5px] sm:text-[16.5px] font-semibold text-zinc-900 dark:text-zinc-100 leading-snug break-words">${escapeHtml(cleanFaqQuestion(faq.question))}</span>
                    </h2>
                    <span aria-hidden="true" class="w-7 h-7 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex items-center justify-center shrink-0 group-open:rotate-180 group-open:bg-blue-50 dark:group-open:bg-blue-900/40 group-open:text-blue-600 dark:group-open:text-blue-400 transition-transform duration-200">
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"></path></svg>
                    </span>
                  </summary>
                  <div class="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 sm:pl-[56px] text-[14px] sm:text-[15.5px] text-zinc-700 dark:text-zinc-300 leading-[1.7] select-text">
                    <div class="rich-html-boundary open-page-body max-w-none w-full break-words whitespace-normal text-[14px] sm:text-[15.5px]">${sanitizeHtml(faq.answer)}</div>
                  </div>
                </details>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="py-10 text-center text-sm text-zinc-600 dark:text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
            No frequently asked questions available yet.
          </div>
        `}
      </div>
    </div>
  `;
}
