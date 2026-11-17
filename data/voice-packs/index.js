/**
 * LifePatch VoicePack Registry
 * Pure data & lookup helpers — zero DOM dependencies.
 */

import { detectBrowserLocale, normalizeLocale } from '../../engine/i18n.js';
import { DESK_BUDDY_PACK } from './desk-buddy.js';
import { DESK_BUDDY_PACK_EN } from './desk-buddy.en.js';

export const DEFAULT_VOICE_PACK_ID = 'desk-buddy';

export { DESK_BUDDY_PACK, DESK_BUDDY_PACK_EN };

export const VOICE_PACK_REGISTRY = {
  'desk-buddy': {
    id: 'desk-buddy',
    available: true,
    locales: {
      en: DESK_BUDDY_PACK_EN,
      zh: DESK_BUDDY_PACK,
    },
  },
  'gentle-moss': {
    id: 'gentle-moss',
    available: false,
    locales: {
      en: {
        id: 'gentle-moss',
        locale: 'en',
        name: 'Gentle Moss · Quiet Companion',
        tagline: 'A soft, unhurried emotional nook with minimal pressure (Coming soon)',
        previewLine: 'Smaller steps still count today — moss spreads quietly without rushing.',
        available: false,
      },
      zh: {
        id: 'gentle-moss',
        locale: 'zh',
        name: '温柔草木 · 轻声陪伴',
        tagline: '柔和松弛、低压力的情绪树洞（即将开放）',
        previewLine: '今天步子小一点也没关系，苔藓本来就是悄悄铺开一片绿的。',
        available: false,
      },
    },
  },
  'zen-blade': {
    id: 'zen-blade',
    available: false,
    locales: {
      en: {
        id: 'zen-blade',
        locale: 'en',
        name: 'Zen Blade · Clear Whitespace',
        tagline: 'Minimal whitespace and sharp, high-leverage mirror questions (Coming soon)',
        previewLine: 'Clear away the unrelated noise and only one real task remains on the desk.',
        available: false,
      },
      zh: {
        id: 'zen-blade',
        locale: 'zh',
        name: '清醒留白 · 直球破局',
        tagline: '极简留白、锋利提问的高杠杆镜面（即将开放）',
        previewLine: '把不相关的噪音拿掉以后，桌面上真正留下来要做的只剩那一件。',
        available: false,
      },
    },
  },
};

function resolvePackLocale(locale) {
  if (locale === undefined || locale === 'auto') {
    return detectBrowserLocale();
  }
  return normalizeLocale(locale);
}

/**
 * Return a complete, active VoicePack object for the requested locale,
 * safely falling back to desk-buddy for unknown or not-yet-available pack IDs.
 * @param {string} [voicePackId=DEFAULT_VOICE_PACK_ID]
 * @param {string} [locale=detectBrowserLocale()]
 * @returns {typeof DESK_BUDDY_PACK | typeof DESK_BUDDY_PACK_EN}
 */
export function getVoicePack(
  voicePackId = DEFAULT_VOICE_PACK_ID,
  locale = detectBrowserLocale()
) {
  const resolvedLocale = resolvePackLocale(locale);
  const defaultEntry = VOICE_PACK_REGISTRY[DEFAULT_VOICE_PACK_ID];

  if (
    typeof voicePackId === 'string' &&
    Object.prototype.hasOwnProperty.call(VOICE_PACK_REGISTRY, voicePackId)
  ) {
    const candidate = VOICE_PACK_REGISTRY[voicePackId];
    if (candidate && candidate.available === true) {
      return candidate.locales?.[resolvedLocale] || candidate.locales?.en || DESK_BUDDY_PACK_EN;
    }
  }

  return defaultEntry.locales?.[resolvedLocale] || defaultEntry.locales?.en || DESK_BUDDY_PACK_EN;
}

/**
 * List localized metadata for all registered VoicePacks (including preview-only upcoming slots).
 * @param {string} [locale=detectBrowserLocale()]
 * @returns {Array<{ id: string, name: string, tagline: string, previewLine: string, available: boolean }>}
 */
export function listVoicePacks(locale = detectBrowserLocale()) {
  const resolvedLocale = resolvePackLocale(locale);
  return Object.values(VOICE_PACK_REGISTRY).map((entry) => {
    const pack = entry.locales?.[resolvedLocale] || entry.locales?.en || entry;
    return {
      id: entry.id,
      name: pack.name,
      tagline: pack.tagline,
      previewLine: pack.previewLine,
      available: Boolean(entry.available),
    };
  });
}
