/**
 * LifePatch VoicePack Registry
 * Pure data & lookup helpers — zero DOM dependencies.
 */

import { DESK_BUDDY_PACK } from './desk-buddy.js';

export { DESK_BUDDY_PACK };

export const VOICE_PACK_REGISTRY = {
  'desk-buddy': DESK_BUDDY_PACK,
  'gentle-moss': {
    id: 'gentle-moss',
    name: '温柔草木 · 轻声陪伴',
    tagline: '柔和松弛、低压力的情绪树洞（即将开放）',
    previewLine: '今天步子小一点也没关系，苔藓本来就是悄悄铺开一片绿的。',
    available: false,
  },
  'zen-blade': {
    id: 'zen-blade',
    name: '清醒留白 · 直球破局',
    tagline: '极简留白、锋利提问的高杠杆镜面（即将开放）',
    previewLine: '把不相关的噪音拿掉以后，桌面上真正留下来要做的只剩那一件。',
    available: false,
  },
};

/**
 * Return a complete, active VoicePack object, safely falling back to DESK_BUDDY_PACK
 * for unknown or not-yet-available pack IDs.
 * @param {string} [id='desk-buddy']
 * @returns {typeof DESK_BUDDY_PACK}
 */
export function getVoicePack(id = 'desk-buddy') {
  if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(VOICE_PACK_REGISTRY, id)) {
    const candidate = VOICE_PACK_REGISTRY[id];
    if (candidate && candidate.available === true) {
      return candidate;
    }
  }
  return DESK_BUDDY_PACK;
}

/**
 * List metadata for all registered VoicePacks (including preview-only upcoming slots).
 * @returns {Array<{ id: string, name: string, tagline: string, previewLine: string, available: boolean }>}
 */
export function listVoicePacks() {
  return Object.values(VOICE_PACK_REGISTRY).map((pack) => ({
    id: pack.id,
    name: pack.name,
    tagline: pack.tagline,
    previewLine: pack.previewLine,
    available: Boolean(pack.available),
  }));
}
