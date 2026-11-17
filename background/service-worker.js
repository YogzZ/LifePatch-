/**
 * @fileoverview Stateless Chrome MV3 Service Worker for LifePatch.
 * Zero module-scoped mutable business state; all state is persisted via engine/storage.js.
 * All MV3 listeners are registered synchronously at module top level.
 */

import { t } from '../data/locales/ui.js';
import { DEFAULT_VOICE_PACK_ID, getVoicePack } from '../data/voice-packs/index.js';
import { resolveLocale } from '../engine/i18n.js';
import {
  getFullState,
  markDailyNoteOpened,
  reconcileDayRollover,
} from '../engine/storage.js';
import {
  computeNextMidnightEpochMs,
  computeNextNudgeEpochMs,
  getLocalToday,
} from '../engine/time.js';

export const ALARM_NAMES = Object.freeze({
  MIDNIGHT_RESET: 'lifepatch-midnight-reset',
  FIRST_NUDGE: 'lifepatch-first-nudge',
  COOLDOWN_READY: 'lifepatch-cooldown-ready',
});

export const BADGE_BG_COLOR = '#4D7C66';

const HANDLED_MESSAGE_TYPES = new Set([
  'LP_SYNC_ALARMS',
  'LP_SYNC_STATE',
  'LP_NOTE_OPENED',
  'LP_MARK_NOTE_OPENED',
]);

function resolveNowMs(now) {
  if (now instanceof Date) return now.getTime();
  if (typeof now === 'number' && Number.isFinite(now)) return now;
  return Date.now();
}

function getStorageArea(chromeApi, storageArea) {
  return storageArea || chromeApi?.storage?.local;
}

function getIconUrl(chromeApi) {
  if (typeof chromeApi?.runtime?.getURL === 'function') {
    return chromeApi.runtime.getURL('icons/icon-128.png');
  }
  return 'icons/icon-128.png';
}

/**
 * Computes the extension action badge text from current persisted state.
 *
 * @param {object} state
 * @param {number} nowMs
 * @returns {'💧' | '✦' | ''}
 */
export function computeBadgeText(state, nowMs = Date.now()) {
  const { seedProfile, runtimeState, todayPrimaryLogs = [], todayNote = null } = state || {};
  if (!seedProfile) {
    return '';
  }
  const todayPrimaryCount = todayPrimaryLogs.length;
  if (todayPrimaryCount >= 3) {
    return todayNote?.openedAt ? '' : '✦';
  }
  const cooldownUntil = Number(runtimeState?.cooldownUntilEpochMs || 0);
  if (cooldownUntil > nowMs) {
    return '';
  }
  return '💧';
}

/**
 * Synchronizes all three MV3 alarms and updates the action badge from persisted storage.
 *
 * @param {{ chromeApi?: any, storageArea?: any, now?: Date | number | null }} [opts]
 * @returns {Promise<{ badgeText: string, todayPrimaryCount: number, alarmsSynced: boolean }>}
 */
export async function syncAlarmsAndBadge(opts = {}) {
  const chromeApi = opts.chromeApi || globalThis.chrome;
  const resolvedStorageArea = getStorageArea(chromeApi, opts.storageArea);
  const now = opts.now ?? null;
  const nowMs = resolveNowMs(now);

  const state = await getFullState({
    storageArea: resolvedStorageArea,
    now,
  });

  const {
    seedProfile,
    userSettings,
    runtimeState,
    todayPrimaryLogs = [],
  } = state;

  if (chromeApi?.alarms?.create) {
    const midnightMs = computeNextMidnightEpochMs(now);
    await chromeApi.alarms.create(ALARM_NAMES.MIDNIGHT_RESET, {
      when: midnightMs,
    });

    const firstNudgeTime = typeof userSettings?.firstNudgeTime === 'string'
      ? userSettings.firstNudgeTime.trim()
      : '';

    if (seedProfile && firstNudgeTime) {
      const nextNudgeMs = computeNextNudgeEpochMs(firstNudgeTime, now);
      if (typeof nextNudgeMs === 'number' && Number.isFinite(nextNudgeMs)) {
        await chromeApi.alarms.create(ALARM_NAMES.FIRST_NUDGE, {
          when: nextNudgeMs,
        });
      }
    } else {
      await chromeApi.alarms.clear?.(ALARM_NAMES.FIRST_NUDGE);
    }

    const todayPrimaryCount = todayPrimaryLogs.length;
    const cooldownUntil = Number(runtimeState?.cooldownUntilEpochMs || 0);
    if (seedProfile && todayPrimaryCount > 0 && todayPrimaryCount < 3 && cooldownUntil > nowMs) {
      await chromeApi.alarms.create(ALARM_NAMES.COOLDOWN_READY, {
        when: cooldownUntil,
      });
    } else {
      await chromeApi.alarms.clear?.(ALARM_NAMES.COOLDOWN_READY);
    }
  }

  const badgeText = computeBadgeText(state, nowMs);
  if (chromeApi?.action) {
    await chromeApi.action.setBadgeBackgroundColor?.({ color: BADGE_BG_COLOR });
    await chromeApi.action.setBadgeText?.({ text: badgeText });
  }

  return {
    badgeText,
    todayPrimaryCount: todayPrimaryLogs.length,
    alarmsSynced: true,
  };
}

/**
 * Handles MV3 startup/installed lifecycle by reconciling day rollover and syncing alarms/badge.
 *
 * @param {{ chromeApi?: any, storageArea?: any, now?: Date | number | null }} [opts]
 * @returns {Promise<object>}
 */
export async function handleLifecycleStartup(opts = {}) {
  const chromeApi = opts.chromeApi || globalThis.chrome;
  const resolvedStorageArea = getStorageArea(chromeApi, opts.storageArea);
  const now = opts.now ?? null;

  await reconcileDayRollover({
    storageArea: resolvedStorageArea,
    now,
  });

  return syncAlarmsAndBadge({
    chromeApi,
    storageArea: resolvedStorageArea,
    now,
  });
}

/**
 * Resolves localized notification copy from the active voice pack with UI dictionary fallbacks.
 *
 * @param {object} state
 * @param {'firstWater'|'cooldownReady'} kind
 * @param {{ chromeApi?: any, locale?: string, globalScope?: any }} [opts]
 * @returns {{ title: string, message: string }}
 */
function resolveNotificationCopy(state, kind, opts = {}) {
  const scopeForLocale =
    opts.globalScope ||
    (opts.chromeApi ? { chrome: opts.chromeApi, navigator: globalThis.navigator } : globalThis);
  const locale = resolveLocale({
    preferredLanguage: state?.userSettings?.language,
    locale: opts.locale === 'auto' ? undefined : opts.locale,
    globalScope: scopeForLocale,
  });
  const voicePackId =
    state?.seedProfile?.voicePack || state?.userSettings?.voicePackId || DEFAULT_VOICE_PACK_ID;
  const voicePack = getVoicePack(voicePackId, locale);

  if (kind === 'firstWater') {
    return (
      voicePack?.nudgeNotifications?.firstWater || {
        title: t(locale, 'swFallbackFirstWaterTitle'),
        message: t(locale, 'swFallbackFirstWaterMessage'),
      }
    );
  }

  return (
    voicePack?.nudgeNotifications?.cooldownReady || {
      title: t(locale, 'swFallbackCooldownTitle'),
      message: t(locale, 'swFallbackCooldownMessage'),
    }
  );
}

/**
 * Handles named chrome.alarms.onAlarm events deterministically from storage.
 *
 * @param {{ name?: string }} alarm
 * @param {{ chromeApi?: any, storageArea?: any, now?: Date | number | null, locale?: string, globalScope?: any }} [opts]
 * @returns {Promise<object>}
 */
export async function handleAlarmEvent(alarm, opts = {}) {
  const alarmName = alarm?.name;
  if (!alarmName) {
    return { handled: false };
  }

  const chromeApi = opts.chromeApi || globalThis.chrome;
  const resolvedStorageArea = getStorageArea(chromeApi, opts.storageArea);
  const now = opts.now ?? null;
  const nowMs = resolveNowMs(now);
  const todayDate = getLocalToday(now);

  if (alarmName === ALARM_NAMES.MIDNIGHT_RESET) {
    await reconcileDayRollover({
      storageArea: resolvedStorageArea,
      now,
    });
    const syncResult = await syncAlarmsAndBadge({
      chromeApi,
      storageArea: resolvedStorageArea,
      now,
    });
    return { handled: true, alarmName, ...syncResult };
  }

  if (alarmName === ALARM_NAMES.FIRST_NUDGE) {
    const state = await getFullState({
      storageArea: resolvedStorageArea,
      now,
    });
    const { seedProfile, userSettings, todayPrimaryLogs = [] } = state;
    const notificationsEnabled = userSettings?.enableNotifications !== false;
    const hasFirstNudgeTime = Boolean(
      typeof userSettings?.firstNudgeTime === 'string' && userSettings.firstNudgeTime.trim()
    );

    let notified = false;
    if (
      seedProfile &&
      hasFirstNudgeTime &&
      notificationsEnabled &&
      todayPrimaryLogs.length === 0 &&
      typeof chromeApi?.notifications?.create === 'function'
    ) {
      const copy = resolveNotificationCopy(state, 'firstWater', opts);
      await chromeApi.notifications.create(`lifepatch-first-nudge-${todayDate}`, {
        type: 'basic',
        iconUrl: getIconUrl(chromeApi),
        title: copy.title,
        message: copy.message,
      });
      notified = true;
    }

    const syncResult = await syncAlarmsAndBadge({
      chromeApi,
      storageArea: resolvedStorageArea,
      now,
    });
    return { handled: true, alarmName, notified, ...syncResult };
  }

  if (alarmName === ALARM_NAMES.COOLDOWN_READY) {
    const state = await getFullState({
      storageArea: resolvedStorageArea,
      now,
    });
    const { seedProfile, userSettings, todayPrimaryLogs = [] } = state;
    const notificationsEnabled = userSettings?.enableNotifications !== false;

    let notified = false;
    if (
      seedProfile &&
      notificationsEnabled &&
      todayPrimaryLogs.length < 3 &&
      typeof chromeApi?.notifications?.create === 'function'
    ) {
      const copy = resolveNotificationCopy(state, 'cooldownReady', opts);
      await chromeApi.notifications.create(`lifepatch-cooldown-${nowMs}`, {
        type: 'basic',
        iconUrl: getIconUrl(chromeApi),
        title: copy.title,
        message: copy.message,
      });
      notified = true;
    }

    const syncResult = await syncAlarmsAndBadge({
      chromeApi,
      storageArea: resolvedStorageArea,
      now,
    });
    return { handled: true, alarmName, notified, ...syncResult };
  }

  return { handled: false, alarmName };
}

/**
 * Handles runtime messages sent from the Popup UI.
 *
 * @param {{ type?: string, date?: string }} message
 * @param {any} _sender
 * @param {{ chromeApi?: any, storageArea?: any, now?: Date | number | null }} [opts]
 * @returns {Promise<object>}
 */
export async function handleRuntimeMessage(message, _sender = null, opts = {}) {
  const chromeApi = opts.chromeApi || globalThis.chrome;
  const resolvedStorageArea = getStorageArea(chromeApi, opts.storageArea);
  const now = opts.now ?? null;

  if (!message || typeof message.type !== 'string') {
    return { handled: false };
  }

  if (message.type === 'LP_SYNC_ALARMS' || message.type === 'LP_SYNC_STATE') {
    const syncResult = await syncAlarmsAndBadge({
      chromeApi,
      storageArea: resolvedStorageArea,
      now,
    });
    return { handled: true, ...syncResult };
  }

  if (message.type === 'LP_NOTE_OPENED' || message.type === 'LP_MARK_NOTE_OPENED') {
    const targetDate = message.date || getLocalToday(now);
    await markDailyNoteOpened(targetDate, {
      storageArea: resolvedStorageArea,
      now,
    });
    const syncResult = await syncAlarmsAndBadge({
      chromeApi,
      storageArea: resolvedStorageArea,
      now,
    });
    return { handled: true, date: targetDate, ...syncResult };
  }

  return { handled: false };
}

/**
 * Clears clicked notifications and opens popup when supported.
 *
 * @param {string} notificationId
 * @param {{ chromeApi?: any }} [opts]
 * @returns {Promise<void>}
 */
export async function handleNotificationClick(notificationId, opts = {}) {
  const chromeApi = opts.chromeApi || globalThis.chrome;
  if (notificationId && chromeApi?.notifications?.clear) {
    await chromeApi.notifications.clear(notificationId);
  }
  if (typeof chromeApi?.action?.openPopup === 'function') {
    try {
      await chromeApi.action.openPopup();
    } catch {
      // openPopup may throw if no active browser window is focused
    }
  }
}

// Synchronously register all 5 MV3 listeners at module top level in Chrome SW context.
// Guarded so Node.js unit tests can stub globalThis.chrome before importing.
if (globalThis.chrome?.runtime && globalThis.chrome?.alarms) {
  chrome.runtime.onInstalled.addListener(() => {
    handleLifecycleStartup().catch(() => {});
  });

  chrome.runtime.onStartup.addListener(() => {
    handleLifecycleStartup().catch(() => {});
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    handleAlarmEvent(alarm).catch(() => {});
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message.type !== 'string' || !HANDLED_MESSAGE_TYPES.has(message.type)) {
      return false;
    }
    (async () => {
      try {
        const result = await handleRuntimeMessage(message, sender);
        sendResponse({ ok: true, ...result });
      } catch (error) {
        sendResponse({ ok: false, error: String(error?.message || error) });
      }
    })();
    return true;
  });

  if (chrome.notifications?.onClicked) {
    chrome.notifications.onClicked.addListener((notificationId) => {
      handleNotificationClick(notificationId).catch(() => {});
    });
  }
}
