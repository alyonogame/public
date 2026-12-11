import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

test('index.html allows smartphone pinch-zoom (WCAG 1.4.4)', () => {
  const html = readWorkspaceFile('index.html');
  assert.match(html, /name="viewport"[^>]*width=device-width/i);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no/i);
  assert.doesNotMatch(html, /maximum-scale\s*=\s*1(\.0)?["',\s]/i);
});

test('src/index.css defines global focus-visible ring, anchor scroll margin, and reduced-motion rules', () => {
  const css = readWorkspaceFile('src/index.css');
  assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px solid/s);
  assert.match(css, /scroll-margin-top:/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*animation-duration:\s*0\.01ms/);
});

test('PublicHeader enforces 44x44px mobile controls and disclosure ARIA attributes', () => {
  const header = readWorkspaceFile('src/components/public/PublicHeader.tsx');
  assert.match(header, /aria-expanded=\{menuOpen\}/);
  assert.match(header, /aria-controls="mobile-navigation-modal"/);
  assert.match(header, /className="flex items-center justify-center w-11 h-11 bg-zinc-900/);
  assert.match(header, /aria-label=\{`\$\{settings\.site_title \|\| 'Home'\} — Homepage`\}/);
});

test('LightSearch uses semantic buttons (no clickable div result rows or nested interactive controls)', () => {
  const search = readWorkspaceFile('src/components/LightSearch.tsx');
  assert.match(search, /aria-label="Search games, apps, and developers"/);
  assert.match(search, /role="status"\s+aria-live="polite"/);
  assert.doesNotMatch(search, /<div[^>]*onClick=\{\(\)\s*=>\s*handleSelectApp/);
  assert.doesNotMatch(search, /<div[^>]*onClick=\{\(\)\s*=>\s*handleSelectTerm/);
});

test('Mobile modals and widgets manage focus and accessible labels cleanly', () => {
  const menuModal = readWorkspaceFile('src/components/public/MobileMenuModal.tsx');
  assert.match(menuModal, /id="mobile-navigation-modal"/);
  assert.match(menuModal, /previousFocusRef/);

  const support = readWorkspaceFile('src/components/SupportWidget.tsx');
  assert.match(support, /aria-label=\{`Email support at \$\{settings\.support_email\}`\}/);
  assert.match(support, /w-11 h-11/);

  const lang = readWorkspaceFile('src/components/LanguageSelector.tsx');
  assert.match(lang, /aria-haspopup="listbox"/);
  assert.match(lang, /role="listbox"/);
  assert.match(lang, /role="option"/);

  const backToTop = readWorkspaceFile('src/components/public/PublicBackToTop.tsx');
  assert.match(backToTop, /tabIndex=\{visible \? 0 : -1\}/);
  assert.match(backToTop, /aria-hidden=\{!visible\}/);
});

test('AppListItems, PlayStoreTabs, and ReviewItem provide 44px mobile tap targets and screen-reader semantics', () => {
  const appItems = readWorkspaceFile('src/components/playstore/AppListItems.tsx');
  assert.match(appItems, /aria-label=\{`More options for \$\{app\.name \|\| 'application'\}`\}/);
  assert.match(appItems, /role="menu"/);
  assert.match(appItems, /role="menuitem"/);

  const tabs = readWorkspaceFile('src/components/playstore/PlayStoreTabs.tsx');
  assert.match(tabs, /<nav[\s\S]*aria-label="Application categories"/);
  assert.match(tabs, /aria-current=\{isSelected \? 'page' : undefined\}/);
  assert.match(tabs, /min-h-\[44px\]/);

  const reviewItem = readWorkspaceFile('src/components/public/ReviewItem.tsx');
  assert.match(reviewItem, /role="img"\s+aria-label=\{`Rated \$\{rev\.rating\} out of 5 stars`\}/);
  assert.match(reviewItem, /min-h-\[44px\]/);
});
