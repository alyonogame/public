/**
 * Per-Route CSS Pruner for Tailwind CSS v4 Production Stylesheets
 *
 * Extracts only the CSS rules actually referenced by a specific route's SSR HTML
 * so `<style id="vite-inline-css">` stays ultra-lean (~20-35 KB raw, ~5-7 KB gz)
 * with 100% pixel-perfect 1:1 SSR-to-React styling and zero FOUC/flicker.
 *
 * The complete immutable stylesheet (`/assets/index-*.css`) is loaded asynchronously
 * after first paint / on interaction so SPA navigation to any other route has every
 * utility class ready immediately.
 */

type CssNode =
  | { type: 'statement'; text: string }
  | { type: 'at-rule'; prelude: string; children: CssNode[]; raw: string }
  | { type: 'rule'; selector: string; body: string; raw: string };

const AST_CACHE = new Map<string, CssNode[]>();
const MAX_AST_CACHE = 4;

const ALWAYS_KEEP_AT_RULES = new Set([
  '@theme',
  '@property',
  '@font-face',
  '@keyframes',
  '@-webkit-keyframes',
  '@charset',
  '@namespace',
  '@counter-style',
  '@font-palette-values',
  '@view-transition',
]);

const ALWAYS_KEEP_CLASSES = new Set([
  // Theme & state variants
  'dark',
  'light',
  'group',
  'peer',
  'open',
  'active',
  'selected',
  // Global micro-components
  'premium-action-btn',
  'cv-auto',
  'hide-scrollbar',
  'scrollbar-none',
  // Core micro-interaction utilities used immediately on first click/toast
  'animate-fade-in',
  'animate-spin',
  'animate-pulse',
  'animate-bounce',
  'opacity-0',
  'opacity-100',
  'pointer-events-none',
  'pointer-events-auto',
  'translate-y-0',
  'translate-y-4',
]);

/**
 * Unescapes CSS identifier escape sequences (e.g. `w-\[72px\]` -> `w-[72px]`,
 * `\32 xl\:px-8` -> `2xl:px-8`, `bg-black\/\[0\.08\]` -> `bg-black/[0.08]`).
 */
export function unescapeCssIdent(raw: string): string {
  if (!raw || !raw.includes('\\')) return raw;
  let out = '';
  let i = 0;
  const len = raw.length;
  while (i < len) {
    if (raw[i] === '\\' && i + 1 < len) {
      let hex = '';
      let j = i + 1;
      while (j < len && hex.length < 6 && /[0-9a-fA-F]/.test(raw[j])) {
        hex += raw[j];
        j++;
      }
      if (hex.length > 0) {
        const cp = parseInt(hex, 16);
        if (cp > 0 && cp <= 0x10ffff) {
          out += String.fromCodePoint(cp);
        }
        // CSS spec: a single trailing whitespace after a hex escape is consumed
        if (j < len && (raw[j] === ' ' || raw[j] === '\t' || raw[j] === '\n' || raw[j] === '\r')) {
          j++;
        }
        i = j;
      } else {
        out += raw[i + 1];
        i += 2;
      }
    } else {
      out += raw[i];
      i++;
    }
  }
  return out;
}

/**
 * Splits a CSS selector list by top-level commas, respecting `(...)`, `[...]`,
 * quoted strings, and backslash escapes.
 */
function splitSelectorList(selectorList: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let quote: string | null = null;

  for (let i = 0; i < selectorList.length; i++) {
    const ch = selectorList[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '(') {
      parenDepth++;
    } else if (ch === ')') {
      if (parenDepth > 0) parenDepth--;
    } else if (ch === '[') {
      bracketDepth++;
    } else if (ch === ']') {
      if (bracketDepth > 0) bracketDepth--;
    } else if (ch === ',' && parenDepth === 0 && bracketDepth === 0) {
      const piece = selectorList.slice(start, i).trim();
      if (piece) parts.push(piece);
      start = i + 1;
    }
  }
  const tail = selectorList.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Extracts all unescaped `.className` tokens required by a single CSS selector,
 * skipping attribute selectors `[...]`, quoted strings, and `:not(...)` negations.
 */
export function extractRequiredClassesFromSelector(selector: string): string[] {
  const classes: string[] = [];
  let i = 0;
  const len = selector.length;
  let quote: string | null = null;
  let bracketDepth = 0;
  // Track `:not(...)`, `:where(...)`, `:is(...)`, `:has(...)` depth so negated or
  // multi-branch pseudo-class internals never cause false-negative pruning
  let ignoredPseudoDepth = 0;
  const parenStack: boolean[] = [];

  while (i < len) {
    const ch = selector[i];
    if (quote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      i++;
      continue;
    }
    if (ch === '[') {
      bracketDepth++;
      i++;
      continue;
    }
    if (ch === ']') {
      if (bracketDepth > 0) bracketDepth--;
      i++;
      continue;
    }
    if (bracketDepth > 0) {
      i++;
      continue;
    }

    // Detect `:not(`, `:where(`, `:is(`, `:has(` functional pseudo-classes
    if (ch === ':') {
      const restLower = selector.slice(i, i + 7).toLowerCase();
      const matchedPrefix =
        restLower.startsWith(':where(') ? 7 :
        restLower.startsWith(':not(') ? 5 :
        restLower.startsWith(':has(') ? 5 :
        restLower.startsWith(':is(') ? 4 :
        0;
      if (matchedPrefix > 0) {
        parenStack.push(true);
        ignoredPseudoDepth++;
        i += matchedPrefix;
        continue;
      }
    }
    if (ch === '(') {
      parenStack.push(false);
      i++;
      continue;
    }
    if (ch === ')') {
      const wasIgnored = parenStack.pop();
      if (wasIgnored && ignoredPseudoDepth > 0) ignoredPseudoDepth--;
      i++;
      continue;
    }

    if (ch === '.' && ignoredPseudoDepth === 0) {
      // Read CSS class identifier (handling backslash escapes like `\:` `\[` `\/` `\32 `)
      let j = i + 1;
      let rawIdent = '';
      while (j < len) {
        const c = selector[j];
        if (c === '\\' && j + 1 < len) {
          rawIdent += c;
          j++;
          let hexCount = 0;
          while (j < len && hexCount < 6 && /[0-9a-fA-F]/.test(selector[j])) {
            rawIdent += selector[j];
            j++;
            hexCount++;
          }
          if (hexCount > 0) {
            if (j < len && (selector[j] === ' ' || selector[j] === '\t')) {
              rawIdent += selector[j];
              j++;
            }
          } else if (j < len) {
            rawIdent += selector[j];
            j++;
          }
          continue;
        }
        if (/[a-zA-Z0-9_-]/.test(c) || c.charCodeAt(0) >= 0x80) {
          rawIdent += c;
          j++;
        } else {
          break;
        }
      }
      if (rawIdent) {
        classes.push(unescapeCssIdent(rawIdent));
      }
      i = j;
      continue;
    }

    i++;
  }

  return classes;
}

/**
 * Lightweight, spec-safe CSS block parser supporting Tailwind v4 nested rules,
 * `@layer`, `@media`, `@supports`, `@container`, comments, and quoted strings.
 */
function parseCssNodes(css: string, startIndex = 0, endIndex = css.length): CssNode[] {
  const nodes: CssNode[] = [];
  let i = startIndex;

  const skipWhitespaceAndComments = () => {
    while (i < endIndex) {
      const ch = css[i];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f') {
        i++;
        continue;
      }
      if (ch === '/' && i + 1 < endIndex && css[i + 1] === '*') {
        const closeIdx = css.indexOf('*/', i + 2);
        i = closeIdx === -1 || closeIdx + 2 > endIndex ? endIndex : closeIdx + 2;
        continue;
      }
      break;
    }
  };

  while (i < endIndex) {
    skipWhitespaceAndComments();
    if (i >= endIndex) break;

    const ruleStart = i;
    let quote: string | null = null;
    let parenDepth = 0;
    let bracketDepth = 0;
    let blockOpen = -1;
    let statementEnd = -1;

    while (i < endIndex) {
      const ch = css[i];
      if (quote) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === quote) quote = null;
        i++;
        continue;
      }
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '/' && i + 1 < endIndex && css[i + 1] === '*') {
        const closeIdx = css.indexOf('*/', i + 2);
        i = closeIdx === -1 || closeIdx + 2 > endIndex ? endIndex : closeIdx + 2;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        i++;
        continue;
      }
      if (ch === '(') {
        parenDepth++;
        i++;
        continue;
      }
      if (ch === ')') {
        if (parenDepth > 0) parenDepth--;
        i++;
        continue;
      }
      if (ch === '[') {
        bracketDepth++;
        i++;
        continue;
      }
      if (ch === ']') {
        if (bracketDepth > 0) bracketDepth--;
        i++;
        continue;
      }
      if (parenDepth === 0 && bracketDepth === 0) {
        if (ch === ';') {
          statementEnd = i;
          i++;
          break;
        }
        if (ch === '{') {
          blockOpen = i;
          i++;
          break;
        }
      }
      i++;
    }

    if (statementEnd !== -1) {
      const stmt = css.slice(ruleStart, statementEnd + 1).trim();
      if (stmt) nodes.push({ type: 'statement', text: stmt });
      continue;
    }

    if (blockOpen !== -1) {
      // Find matching closing brace
      let braceDepth = 1;
      let blockClose = endIndex;
      quote = null;
      while (i < endIndex) {
        const ch = css[i];
        if (quote) {
          if (ch === '\\') {
            i += 2;
            continue;
          }
          if (ch === quote) quote = null;
          i++;
          continue;
        }
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === '/' && i + 1 < endIndex && css[i + 1] === '*') {
          const closeIdx = css.indexOf('*/', i + 2);
          i = closeIdx === -1 || closeIdx + 2 > endIndex ? endIndex : closeIdx + 2;
          continue;
        }
        if (ch === '"' || ch === "'") {
          quote = ch;
          i++;
          continue;
        }
        if (ch === '{') {
          braceDepth++;
        } else if (ch === '}') {
          braceDepth--;
          if (braceDepth === 0) {
            blockClose = i;
            i++;
            break;
          }
        }
        i++;
      }

      const prelude = css.slice(ruleStart, blockOpen).trim();
      const raw = css.slice(ruleStart, Math.min(endIndex, blockClose + 1));

      if (prelude.startsWith('@')) {
        const atKeywordMatch = prelude.match(/^@[a-zA-Z-]+/);
        const atKeyword = atKeywordMatch ? atKeywordMatch[0].toLowerCase() : '';
        const isUnprunedAtRule =
          ALWAYS_KEEP_AT_RULES.has(atKeyword) ||
          /^@layer\s+(?:theme|base|properties)\b/i.test(prelude);

        if (isUnprunedAtRule) {
          nodes.push({ type: 'statement', text: raw });
        } else {
          const children = parseCssNodes(css, blockOpen + 1, blockClose);
          nodes.push({ type: 'at-rule', prelude, children, raw });
        }
      } else {
        const body = css.slice(blockOpen + 1, blockClose);
        nodes.push({ type: 'rule', selector: prelude, body, raw });
      }
    }
  }

  return nodes;
}

function getParsedCssAst(fullCss: string): CssNode[] {
  const cached = AST_CACHE.get(fullCss);
  if (cached) return cached;
  const parsed = parseCssNodes(fullCss);
  if (AST_CACHE.size >= MAX_AST_CACHE) {
    AST_CACHE.clear();
  }
  AST_CACHE.set(fullCss, parsed);
  return parsed;
}

/**
 * Extracts all CSS class names from an HTML string (e.g. `class="flex items-center ..."`).
 */
function decodeClassAttrEntities(raw: string): string {
  if (!raw || !raw.includes('&')) return raw;
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function extractHtmlClasses(html: string): Set<string> {
  const used = new Set<string>(ALWAYS_KEEP_CLASSES);
  if (!html) return used;

  const classAttrRegex = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match: RegExpExecArray | null;
  while ((match = classAttrRegex.exec(html)) !== null) {
    const rawVal = match[1] ?? match[2] ?? '';
    if (!rawVal) continue;
    const val = decodeClassAttrEntities(rawVal);
    const tokens = val.split(/\s+/);
    for (let k = 0; k < tokens.length; k++) {
      const tok = tokens[k].trim();
      if (tok) used.add(tok);
    }
  }
  return used;
}

function selectorMatchesUsedClasses(selectorList: string, usedClasses: Set<string>): boolean {
  const selectors = splitSelectorList(selectorList);
  for (let i = 0; i < selectors.length; i++) {
    const reqClasses = extractRequiredClassesFromSelector(selectors[i]);
    if (reqClasses.length === 0) {
      // Tag/attribute/root/reset rule with no class dependency -> keep
      return true;
    }
    let allPresent = true;
    for (let j = 0; j < reqClasses.length; j++) {
      if (!usedClasses.has(reqClasses[j])) {
        allPresent = false;
        break;
      }
    }
    if (allPresent) return true;
  }
  return false;
}

function emitPrunedNodes(nodes: CssNode[], usedClasses: Set<string>): string {
  const out: string[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.type === 'statement') {
      out.push(node.text);
    } else if (node.type === 'at-rule') {
      const inner = emitPrunedNodes(node.children, usedClasses);
      if (inner) {
        out.push(`${node.prelude}{${inner}}`);
      }
    } else if (node.type === 'rule') {
      if (selectorMatchesUsedClasses(node.selector, usedClasses)) {
        out.push(node.raw);
      }
    }
  }
  return out.join('');
}

/**
 * Prunes a compiled Tailwind v4 stylesheet down to the exact rules needed
 * for the supplied page HTML (header + main SSR body + footer + shell).
 * Falls back safely to `fullCss` if input is empty or parsing yields nothing.
 */
export function pruneCssForHtml(fullCss: string, pageHtml: string): string {
  if (!fullCss || !pageHtml) return fullCss || '';
  try {
    const ast = getParsedCssAst(fullCss);
    if (!ast.length) return fullCss;
    const usedClasses = extractHtmlClasses(pageHtml);
    const pruned = emitPrunedNodes(ast, usedClasses);
    // Sanity guard: if pruning failed unexpectedly on a full production bundle, return full CSS untouched
    if (!pruned || (fullCss.length > 10000 && pruned.length < 256)) {
      return fullCss;
    }
    return pruned;
  } catch {
    return fullCss;
  }
}
