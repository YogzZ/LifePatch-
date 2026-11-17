/**
 * Locale detection, normalization, and language preference resolution.
 * Pure zero-DOM module: safe in Service Worker, Popup, and Node.js tests.
 */

export const SUPPORTED_LOCALES = Object.freeze(['en', 'zh']);
export const LANGUAGE_PREFERENCES = Object.freeze(['auto', 'en', 'zh']);
export const DEFAULT_LOCALE = 'en';

/**
 * Normalize an arbitrary BCP-47 or Chrome UI locale tag into 'en' or 'zh'.
 * @param {unknown} rawLocale
 * @returns {'en' | 'zh'}
 */
export function normalizeLocale(rawLocale) {
  if (typeof rawLocale === 'string' && rawLocale.trim().toLowerCase().startsWith('zh')) {
    return 'zh';
  }
  return DEFAULT_LOCALE;
}

/**
 * Detect the active browser/extension UI locale from an explicit global scope.
 * Checks chrome.i18n.getUILanguage(), navigator.languages[0], and navigator.language
 * strictly on the supplied globalScope without falling back to globalThis.navigator.
 * @param {Record<string, any>} [globalScope=globalThis]
 * @returns {'en' | 'zh'}
 */
export function detectBrowserLocale(globalScope = globalThis) {
  if (!globalScope || typeof globalScope !== 'object') {
    return DEFAULT_LOCALE;
  }

  let chromeUiLang = '';
  try {
    const getUILanguage = globalScope?.chrome?.i18n?.getUILanguage;
    if (typeof getUILanguage === 'function') {
      chromeUiLang = getUILanguage.call(globalScope.chrome.i18n);
    }
  } catch {
    chromeUiLang = '';
  }

  const navPrimaryLang = Array.isArray(globalScope?.navigator?.languages)
    ? globalScope.navigator.languages[0]
    : '';
  const navLang = globalScope?.navigator?.language;

  for (const candidate of [chromeUiLang, navPrimaryLang, navLang]) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return normalizeLocale(candidate);
    }
  }

  return DEFAULT_LOCALE;
}

/**
 * Resolve the effective UI locale from an explicit override, user preference, or browser locale.
 * @param {{ preferredLanguage?: string, locale?: string, globalScope?: Record<string, any> }} [options]
 * @returns {'en' | 'zh'}
 */
export function resolveLocale(options = {}) {
  const {
    preferredLanguage = 'auto',
    locale,
    globalScope = globalThis,
  } = options && typeof options === 'object' ? options : {};

  if (typeof locale === 'string' && locale.trim().length > 0) {
    return normalizeLocale(locale);
  }
  if (preferredLanguage === 'en' || preferredLanguage === 'zh') {
    return preferredLanguage;
  }
  return detectBrowserLocale(globalScope);
}

/**
 * Map a normalized locale to an HTML lang attribute value ('zh-CN' or 'en').
 * @param {unknown} locale
 * @returns {'zh-CN' | 'en'}
 */
export function toHtmlLang(locale) {
  return normalizeLocale(locale) === 'zh' ? 'zh-CN' : 'en';
}
