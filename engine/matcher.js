/**
 * Deterministic trajectory archetype classifier, 16-card non-repeat selector,
 * and on-demand pruning threshold scanner.
 * Zero DOM dependencies; zero hardcoded voice-pack copy.
 */

import { t } from '../data/locales/ui.js';
import { DEFAULT_VOICE_PACK_ID, getVoicePack } from '../data/voice-packs/index.js';
import { detectBrowserLocale, normalizeLocale } from './i18n.js';
import { daysBetweenPlainDates, getLocalToday } from './time.js';

const RECENT_CARD_LIMIT = 16;
const PRUNING_COOLDOWN_DAYS = 5;

const ARCHETYPE_FALLBACK = 'tug_of_war';

function sortLogsChronologically(logs) {
  return [...logs].sort((a, b) => (a?.timestamp ?? 0) - (b?.timestamp ?? 0));
}

function normalizeNotesList(dailyNotes) {
  if (!dailyNotes) return [];
  if (Array.isArray(dailyNotes)) return dailyNotes.filter(Boolean);
  return Object.values(dailyNotes).filter(Boolean);
}

function countUniqueActiveDatesUpTo(checkInLogs, todayDate) {
  const dates = new Set();
  for (const log of checkInLogs || []) {
    if (log?.date && (!todayDate || log.date <= todayDate)) {
      dates.add(log.date);
    }
  }
  return dates.size;
}

/**
 * Classify today's primary check-in logs into one of the 8 trajectory archetypes
 * following the exact top-down priority order in TECH_ARCH.md §4.2.
 * @param {Array<{state:string, timestamp?:number, isBonusLog?:boolean}>} primaryLogs
 * @returns {'steady_growth'|'fear_avoidance'|'firefighting_drain'|'autopilot_drift'|'pure_recharge'|'busy_then_hide'|'late_comeback'|'tug_of_war'}
 */
export function classifyTodayArchetype(primaryLogs = []) {
  const filtered = sortLogsChronologically(
    (primaryLogs || []).filter((log) => log && !log.isBonusLog)
  ).slice(0, 3);

  if (filtered.length === 0) return ARCHETYPE_FALLBACK;

  const counts = {
    progress: 0,
    firefighting: 0,
    drift: 0,
    avoid: 0,
    recharge: 0,
  };
  for (const log of filtered) {
    if (Object.hasOwn(counts, log.state)) {
      counts[log.state] += 1;
    }
  }

  if (counts.progress >= 2) return 'steady_growth';
  if (counts.avoid >= 2) return 'fear_avoidance';
  if (counts.firefighting >= 2 && counts.progress === 0) return 'firefighting_drain';
  if (counts.drift >= 2 && counts.progress === 0) return 'autopilot_drift';
  if (counts.recharge >= 2) return 'pure_recharge';

  const firstState = filtered[0]?.state;
  const lastState = filtered[filtered.length - 1]?.state;

  if (
    filtered.length >= 2 &&
    (firstState === 'progress' || firstState === 'firefighting') &&
    (lastState === 'avoid' || lastState === 'drift')
  ) {
    return 'busy_then_hide';
  }

  if (
    filtered.length >= 2 &&
    (firstState === 'avoid' || firstState === 'drift') &&
    lastState === 'progress'
  ) {
    return 'late_comeback';
  }

  return ARCHETYPE_FALLBACK;
}

/**
 * Select a card from `cards` avoiding the trailing up to 16 card IDs in `recentCardIds`.
 * If every card in `cards` was recently shown, falls back to the least recently shown card(s).
 * @template {{cardId:string}} T
 * @param {T[]} cards
 * @param {string[]} [recentCardIds=[]]
 * @param {() => number} [randomFn=Math.random]
 * @returns {{ card: T | null, updatedRecentCardIds: string[] }}
 */
export function selectNonRepeatingCard(cards = [], recentCardIds = [], randomFn = Math.random) {
  const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
  const trimmedRecent = Array.isArray(recentCardIds) ? recentCardIds.slice(-RECENT_CARD_LIMIT) : [];

  if (list.length === 0) {
    return { card: null, updatedRecentCardIds: trimmedRecent };
  }

  const recentSet = new Set(trimmedRecent);
  let candidates = list.filter((c) => !recentSet.has(c.cardId));

  if (candidates.length === 0) {
    let oldestIndex = Infinity;
    for (const c of list) {
      const idx = trimmedRecent.lastIndexOf(c.cardId);
      if (idx < oldestIndex) oldestIndex = idx;
    }
    candidates = list.filter((c) => trimmedRecent.lastIndexOf(c.cardId) === oldestIndex);
  }

  const rawIndex = Math.floor(randomFn() * candidates.length);
  const safeIndex = Math.min(candidates.length - 1, Math.max(0, rawIndex));
  const card = candidates[safeIndex];
  const updatedRecentCardIds = [...trimmedRecent, card.cardId].slice(-RECENT_CARD_LIMIT);

  return { card, updatedRecentCardIds };
}

/**
 * Suggest a natural 2-minute micro-lever shrunk down from the user's current daily lever.
 * @param {string} [currentLever='']
 * @param {string} [locale=detectBrowserLocale()]
 * @returns {string}
 */
export function suggestSmallerLever(currentLever = '', locale = detectBrowserLocale()) {
  const lang = locale && locale !== 'auto' ? normalizeLocale(locale) : detectBrowserLocale();
  const trimmed = String(currentLever ?? '').trim();

  if (lang === 'zh') {
    if (!trimmed) {
      return t(lang, 'leverShrinkDefault');
    }
    if (/(?:2\s*分钟|1\s*行|1\s*句|看一眼)/.test(trimmed)) {
      return trimmed;
    }
    const shortened = trimmed
      .replace(/\d+\s*(?:分钟|min)/gi, t(lang, 'leverShrinkMinutes'))
      .replace(/\d+\s*(?:页|行|个|条|字)/g, (match) => {
        const unit = match.slice(-1);
        return unit === '字'
          ? t(lang, 'leverShrinkWordCount')
          : t(lang, 'leverShrinkSingleUnit', { unit });
      });
    if (shortened !== trimmed) {
      return shortened;
    }
    return t(lang, 'leverShrinkWrap', { lever: trimmed });
  }

  if (!trimmed) {
    return t(lang, 'leverShrinkDefault');
  }
  if (/\b(?:2\s*min|2-minute|1\s*line|glance)\b/i.test(trimmed)) {
    return trimmed;
  }
  const shortened = trimmed
    .replace(/\b\d+\s*(?:minutes?|mins?)\b/gi, t(lang, 'leverShrinkMinutes'))
    .replace(/\b\d+\s*(pages?|lines?|items?|words?|bullets?)\b/gi, (_, unit) => {
      const singular = unit.toLowerCase().endsWith('s') ? unit.slice(0, -1) : unit;
      return singular === 'word'
        ? t(lang, 'leverShrinkWordCount')
        : t(lang, 'leverShrinkSingleUnit', { unit: singular });
    });
  if (shortened !== trimmed) {
    return shortened;
  }
  const lowerFirst = trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
  return t(lang, 'leverShrinkWrap', { lever: lowerFirst });
}

/**
 * Evaluate deterministic on-demand pruning rules 1-3 subject to a 5-calendar-day lock.
 * @param {Object} params
 * @param {Array<Object>} [params.checkInLogs]
 * @param {Record<string, Object>|Array<Object>} [params.dailyNotes]
 * @param {Object} [params.memoryDigest]
 * @param {string} [params.todayDate]
 * @param {string} [params.locale]
 * @param {Record<string, any>} [params.globalScope]
 * @returns {{ shouldPrune: boolean, triggerId: 'avoidance_streak'|'firefighting_squeeze'|'patch_friction'|null, reasonSummary: string }}
 */
export function evaluatePruningNeed({
  checkInLogs = [],
  dailyNotes = {},
  memoryDigest = {},
  todayDate = getLocalToday(),
  locale,
  globalScope = globalThis,
} = {}) {
  const lang =
    locale && locale !== 'auto' ? normalizeLocale(locale) : detectBrowserLocale(globalScope);
  const lastPruningDate = memoryDigest?.lastPruningDate || null;
  if (lastPruningDate) {
    const daysSinceLast = daysBetweenPlainDates(lastPruningDate, todayDate);
    if (daysSinceLast < PRUNING_COOLDOWN_DAYS) {
      return { shouldPrune: false, triggerId: null, reasonSummary: '' };
    }
  }

  const logsByDate = new Map();
  for (const log of checkInLogs || []) {
    if (!log?.date || log.date > todayDate) continue;
    let list = logsByDate.get(log.date);
    if (!list) {
      list = [];
      logsByDate.set(log.date, list);
    }
    list.push(log);
  }

  const activeDates = [...logsByDate.keys()].sort();

  // Rule 1: Last 3 active days have (avoid + drift) >= 60% of total logs
  if (activeDates.length >= 3) {
    const last3Dates = activeDates.slice(-3);
    const logsIn3 = last3Dates.flatMap((d) => logsByDate.get(d) || []);
    const avoidOrDriftCount = logsIn3.filter(
      (l) => l.state === 'avoid' || l.state === 'drift'
    ).length;
    if (logsIn3.length > 0 && avoidOrDriftCount * 10 >= logsIn3.length * 6) {
      return {
        shouldPrune: true,
        triggerId: 'avoidance_streak',
        reasonSummary: t(lang, 'matcherReasonAvoidanceStreak'),
      };
    }
  }

  // Rule 2: Last 4 active days have firefighting >= 70% AND progress === 0
  if (activeDates.length >= 4) {
    const last4Dates = activeDates.slice(-4);
    const logsIn4 = last4Dates.flatMap((d) => logsByDate.get(d) || []);
    const fireCount = logsIn4.filter((l) => l.state === 'firefighting').length;
    const progressCount = logsIn4.filter((l) => l.state === 'progress').length;
    if (logsIn4.length > 0 && progressCount === 0 && fireCount * 10 >= logsIn4.length * 7) {
      return {
        shouldPrune: true,
        triggerId: 'firefighting_squeeze',
        reasonSummary: t(lang, 'matcherReasonFirefightingSqueeze'),
      };
    }
  }

  // Rule 3: 2 consecutive accepted micro-patches whose next active day had progress === 0
  const acceptedNotes = normalizeNotesList(dailyNotes)
    .filter((n) => n?.date && n.date < todayDate && n.patchAccepted === 'accepted')
    .sort((a, b) => a.date.localeCompare(b.date));

  const evaluatedAccepted = [];
  for (const note of acceptedNotes) {
    const nextActiveDate = activeDates.find((d) => d > note.date);
    if (!nextActiveDate) continue;
    const nextLogs = logsByDate.get(nextActiveDate) || [];
    const nextProgress = nextLogs.filter((l) => l.state === 'progress').length;
    evaluatedAccepted.push({ date: note.date, nextActiveDate, nextProgress });
  }

  if (evaluatedAccepted.length >= 2) {
    const lastTwo = evaluatedAccepted.slice(-2);
    if (lastTwo[0].nextProgress === 0 && lastTwo[1].nextProgress === 0) {
      return {
        shouldPrune: true,
        triggerId: 'patch_friction',
        reasonSummary: t(lang, 'matcherReasonPatchFriction'),
      };
    }
  }

  return { shouldPrune: false, triggerId: null, reasonSummary: '' };
}

function interpolateTemplate(template, vision, fallbackVision) {
  if (typeof template !== 'string') return '';
  return template.replaceAll('{vision}', vision || fallbackVision);
}

/**
 * Build a local DailyNoteRecord (regular folded wish card or pruning repair card)
 * purely from the supplied or locale-resolved voicePack asset object.
 * @param {Object} params
 * @returns {{ noteRecord: Object, updatedRecentCardIds: string[] }}
 */
export function buildLocalDailyNote({
  seedProfile = null,
  checkInLogs = [],
  dailyNotes = {},
  memoryDigest = {},
  todayDate = getLocalToday(),
  voicePack,
  dayNumber,
  randomFn = Math.random,
  locale,
  globalScope = globalThis,
} = {}) {
  const lang =
    locale && locale !== 'auto'
      ? normalizeLocale(locale)
      : typeof voicePack?.locale === 'string' && voicePack.locale.trim()
        ? normalizeLocale(voicePack.locale)
        : detectBrowserLocale(globalScope);
  const resolvedPack =
    voicePack || getVoicePack(seedProfile?.voicePack || DEFAULT_VOICE_PACK_ID, lang);

  const todayPrimaryLogs = (checkInLogs || []).filter(
    (l) => l && l.date === todayDate && !l.isBonusLog
  );
  const archetypeId = classifyTodayArchetype(todayPrimaryLogs);
  const pruning = evaluatePruningNeed({
    checkInLogs,
    dailyNotes,
    memoryDigest,
    todayDate,
    locale: lang,
    globalScope,
  });
  const recentCardIds = Array.isArray(memoryDigest?.recentCardIds)
    ? memoryDigest.recentCardIds.slice(-RECENT_CARD_LIMIT)
    : [];

  const resolvedDayNumber =
    Number.isFinite(dayNumber) && dayNumber > 0
      ? dayNumber
      : Math.max(
          memoryDigest?.totalActiveDays || 0,
          countUniqueActiveDatesUpTo(checkInLogs, todayDate),
          1
        );

  if (pruning.shouldPrune && pruning.triggerId && resolvedPack?.pruningCards?.[pruning.triggerId]) {
    const pCard = resolvedPack.pruningCards[pruning.triggerId];
    const fallbackVision = t(lang, 'matcherFallbackVision');
    const vision = seedProfile?.vision || fallbackVision;
    return {
      noteRecord: {
        date: todayDate,
        dayNumber: resolvedDayNumber,
        isPruningNote: true,
        triggerId: pruning.triggerId,
        archetypeId,
        sourceMode: 'local',
        aphorism: interpolateTemplate(pCard.aphorism, vision, fallbackVision),
        subNote: interpolateTemplate(pCard.subNote, vision, fallbackVision),
        reflection: interpolateTemplate(pCard.reflectionTemplate, vision, fallbackVision),
        microPatch: pCard.shrinkHint || suggestSmallerLever(seedProfile?.dailyLever, lang),
        shrinkHint: pCard.shrinkHint || '',
        rescheduleHint: pCard.rescheduleHint || '',
        replantHint: pCard.replantHint || '',
        patchAccepted: 'pending',
        shownCardId: pCard.cardId,
      },
      updatedRecentCardIds: recentCardIds,
    };
  }

  const pool =
    resolvedPack?.dailyCards?.[archetypeId] ||
    resolvedPack?.dailyCards?.[ARCHETYPE_FALLBACK] ||
    [];
  const { card, updatedRecentCardIds } = selectNonRepeatingCard(pool, recentCardIds, randomFn);

  return {
    noteRecord: {
      date: todayDate,
      dayNumber: resolvedDayNumber,
      isPruningNote: false,
      archetypeId,
      sourceMode: 'local',
      aphorism: card?.aphorism || '',
      subNote: card?.subNote || '',
      reflection: card?.reflection || '',
      microPatch: card?.microPatch || '',
      patchAccepted: 'pending',
      shownCardId: card?.cardId,
    },
    updatedRecentCardIds,
  };
}
