/**
 * Three-layer chrome.storage.local persistence, day-rollover reconciliation,
 * 14-day raw log pruning, and 60-day daily-note retention.
 * Zero DOM dependencies; supports dependency-injected StorageArea and mock `now`.
 */

import {
  addDaysToPlainDate,
  computeCooldownReadyEpochMs,
  daysBetweenPlainDates,
  getCurrentTimeSlot,
  getLocalToday,
  toEpochMs,
} from './time.js';

const STORAGE_KEYS = [
  'seedProfile',
  'checkInLogs',
  'dailyNotes',
  'memoryDigest',
  'userSettings',
  'runtimeState',
];

const VALID_CAPSULE_STATES = new Set([
  'progress',
  'firefighting',
  'drift',
  'avoid',
  'recharge',
]);

const VALID_PRUNING_ACTIONS = new Set([
  'shrink',
  'reschedule',
  'replant',
  'dismissed',
]);

const MAX_LOG_RETENTION_DAYS = 14;
const MAX_DAILY_NOTES_DAYS = 60;
const MAX_RECENT_CARD_IDS = 16;
const MAX_NOTE_LENGTH = 140;
const MAX_SUMMARY_LENGTH = 120;

export const DEFAULT_USER_SETTINGS = Object.freeze({
  firstNudgeTime: '09:30',
  cooldownMinutes: 150,
  enableJitter: true,
  enableNotifications: true,
  aiProvider: 'off',
  llmConfig: Object.freeze({
    endpoint: '',
    model: '',
    apiKey: '',
  }),
});

export const DEFAULT_MEMORY_DIGEST = Object.freeze({
  lastActiveDate: null,
  totalActiveDays: 0,
  lastPruningDate: null,
  slotDistribution: Object.freeze({
    morning: Object.freeze({}),
    midday: Object.freeze({}),
    afternoon: Object.freeze({}),
    evening: Object.freeze({}),
    lateNight: Object.freeze({}),
  }),
  recentCardIds: Object.freeze([]),
  aiRollingSummary: '',
});

const DEFAULT_RUNTIME_STATE = {
  lastReconciledDate: null,
  cooldownUntilEpochMs: null,
  pendingPatchFromYesterday: null,
  showMissedDayNotice: false,
};

function makeId(prefix, nowMs) {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${nowMs}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneDefaultSettings(raw = {}) {
  return {
    ...DEFAULT_USER_SETTINGS,
    ...(raw || {}),
    llmConfig: {
      ...DEFAULT_USER_SETTINGS.llmConfig,
      ...(raw?.llmConfig || {}),
    },
  };
}

function cloneDefaultDigest(raw = {}) {
  const dist = raw?.slotDistribution || {};
  return {
    lastActiveDate: raw?.lastActiveDate ?? null,
    totalActiveDays: Number.isFinite(raw?.totalActiveDays) ? raw.totalActiveDays : 0,
    lastPruningDate: raw?.lastPruningDate ?? null,
    slotDistribution: {
      morning: { ...(dist.morning || {}) },
      midday: { ...(dist.midday || {}) },
      afternoon: { ...(dist.afternoon || {}) },
      evening: { ...(dist.evening || {}) },
      lateNight: { ...(dist.lateNight || {}) },
    },
    recentCardIds: Array.isArray(raw?.recentCardIds)
      ? raw.recentCardIds.slice(-MAX_RECENT_CARD_IDS)
      : [],
    aiRollingSummary: typeof raw?.aiRollingSummary === 'string' ? raw.aiRollingSummary : '',
  };
}

function cloneDefaultRuntime(raw = {}) {
  return {
    lastReconciledDate: raw?.lastReconciledDate ?? DEFAULT_RUNTIME_STATE.lastReconciledDate,
    cooldownUntilEpochMs:
      typeof raw?.cooldownUntilEpochMs === 'number' ? raw.cooldownUntilEpochMs : null,
    pendingPatchFromYesterday: raw?.pendingPatchFromYesterday
      ? { ...raw.pendingPatchFromYesterday }
      : null,
    showMissedDayNotice: Boolean(raw?.showMissedDayNotice),
  };
}

function resolveStorageArea(opts = {}) {
  const area = opts?.storageArea ?? globalThis.chrome?.storage?.local;
  if (!area) {
    throw new Error('No chrome.storage.local or injected storageArea available');
  }
  return area;
}

function trimDailyNotesMap(dailyNotes) {
  const dates = Object.keys(dailyNotes).sort();
  if (dates.length <= MAX_DAILY_NOTES_DAYS) return dailyNotes;
  const trimmed = { ...dailyNotes };
  const excess = dates.length - MAX_DAILY_NOTES_DAYS;
  for (let i = 0; i < excess; i += 1) {
    delete trimmed[dates[i]];
  }
  return trimmed;
}

async function readRawState(area) {
  const raw = await area.get(STORAGE_KEYS);
  return {
    seedProfile: raw?.seedProfile ? structuredClone(raw.seedProfile) : null,
    checkInLogs: Array.isArray(raw?.checkInLogs) ? structuredClone(raw.checkInLogs) : [],
    dailyNotes:
      raw?.dailyNotes && typeof raw.dailyNotes === 'object' && !Array.isArray(raw.dailyNotes)
        ? structuredClone(raw.dailyNotes)
        : {},
    memoryDigest: cloneDefaultDigest(raw?.memoryDigest),
    userSettings: cloneDefaultSettings(raw?.userSettings),
    runtimeState: cloneDefaultRuntime(raw?.runtimeState),
  };
}

function enrichFullState(rawState, now = null) {
  const todayDate = getLocalToday(now);
  const todayAllLogs = rawState.checkInLogs.filter((l) => l && l.date === todayDate);
  const todayPrimaryLogs = todayAllLogs.filter((l) => !l.isBonusLog);
  const todayNote = rawState.dailyNotes[todayDate] ?? null;
  return {
    ...rawState,
    todayPrimaryLogs,
    todayAllLogs,
    todayNote,
  };
}

/**
 * Create an in-memory chrome.storage.local-compatible StorageArea for testing.
 * @param {Record<string, any>} [initial={}]
 */
export function createMemoryStorageArea(initial = {}) {
  const store = {};
  for (const [k, v] of Object.entries(initial || {})) {
    store[k] = structuredClone(v);
  }

  return {
    async get(keys) {
      if (keys == null) {
        return structuredClone(store);
      }
      if (typeof keys === 'string') {
        return Object.hasOwn(store, keys) ? { [keys]: structuredClone(store[keys]) } : {};
      }
      if (Array.isArray(keys)) {
        const result = {};
        for (const k of keys) {
          if (Object.hasOwn(store, k)) {
            result[k] = structuredClone(store[k]);
          }
        }
        return result;
      }
      if (typeof keys === 'object') {
        const result = {};
        for (const [k, fallback] of Object.entries(keys)) {
          result[k] = Object.hasOwn(store, k) ? structuredClone(store[k]) : structuredClone(fallback);
        }
        return result;
      }
      return {};
    },

    async set(items) {
      if (!items || typeof items !== 'object') return;
      for (const [k, v] of Object.entries(items)) {
        if (v === undefined) continue;
        store[k] = structuredClone(v);
      }
    },

    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        delete store[k];
      }
    },

    async clear() {
      for (const k of Object.keys(store)) {
        delete store[k];
      }
    },
  };
}

/**
 * Load the complete normalized state plus today's derived slices.
 * @param {Object} [opts]
 */
export async function getFullState(opts = {}) {
  const area = resolveStorageArea(opts);
  const rawState = await readRawState(area);
  return enrichFullState(rawState, opts?.now ?? null);
}

/**
 * Reconcile midnight local date rollover, expired cooldowns, yesterday's accepted micro-patch,
 * peaceful missed-day notice, 14-day checkInLogs pruning, and 60-day dailyNotes cap.
 * @param {Object} [opts]
 */
export async function reconcileDayRollover(opts = {}) {
  const area = resolveStorageArea(opts);
  const now = opts?.now ?? null;
  const nowMs = toEpochMs(now);
  const todayDate = getLocalToday(now);
  const yesterdayDate = addDaysToPlainDate(todayDate, -1);

  const rawState = await readRawState(area);
  const { seedProfile, runtimeState } = rawState;
  let { checkInLogs, dailyNotes } = rawState;

  let changed = false;
  let prunedLogCount = 0;

  if (runtimeState.cooldownUntilEpochMs != null && runtimeState.cooldownUntilEpochMs <= nowMs) {
    runtimeState.cooldownUntilEpochMs = null;
    changed = true;
  }

  const rolledOver = runtimeState.lastReconciledDate !== todayDate;
  if (rolledOver) {
    if (runtimeState.lastReconciledDate != null) {
      runtimeState.cooldownUntilEpochMs = null;
    }

    const yesterdayNote = dailyNotes[yesterdayDate];
    if (yesterdayNote?.patchAccepted === 'accepted' && yesterdayNote.microPatch) {
      runtimeState.pendingPatchFromYesterday = {
        date: yesterdayDate,
        microPatch: yesterdayNote.microPatch,
        acked: false,
      };
    } else if (runtimeState.pendingPatchFromYesterday?.date !== yesterdayDate) {
      runtimeState.pendingPatchFromYesterday = null;
    }

    const plantedDate = seedProfile?.createdAt ? getLocalToday(seedProfile.createdAt) : null;
    const plantedBeforeToday = Boolean(plantedDate && plantedDate < todayDate);
    const yesterdayHasLogs = checkInLogs.some((l) => l && l.date === yesterdayDate);
    runtimeState.showMissedDayNotice = plantedBeforeToday && !yesterdayHasLogs;

    const filteredLogs = checkInLogs.filter((l) => {
      if (!l?.date) return false;
      const ageDays = daysBetweenPlainDates(l.date, todayDate);
      return ageDays <= MAX_LOG_RETENTION_DAYS;
    });
    prunedLogCount = checkInLogs.length - filteredLogs.length;
    checkInLogs = filteredLogs;

    dailyNotes = trimDailyNotesMap(dailyNotes);
    runtimeState.lastReconciledDate = todayDate;
    changed = true;
  }

  if (changed) {
    await area.set({ checkInLogs, dailyNotes, runtimeState });
  }

  const nextState = {
    ...rawState,
    checkInLogs,
    dailyNotes,
    runtimeState,
  };
  return {
    ...enrichFullState(nextState, now),
    rolledOver,
    prunedLogCount,
  };
}

/**
 * Create or update the user's SeedProfile. If an existing seedProfile is present and
 * `archiveReason` is provided, archives the previous vision into `archivedSeeds`.
 * @param {Object} input
 * @param {Object} [opts]
 */
export async function saveSeedProfile(
  {
    vision,
    dailyLever,
    antiVision,
    voicePack = 'desk-buddy',
    difficultyMode = 'mirror',
    archiveReason = null,
  },
  opts = {}
) {
  const area = resolveStorageArea(opts);
  const now = opts?.now ?? null;
  const nowMs = toEpochMs(now);
  const todayDate = getLocalToday(now);

  const { seedProfile: prev, runtimeState } = await readRawState(area);
  const archivedSeeds = Array.isArray(prev?.archivedSeeds) ? [...prev.archivedSeeds] : [];
  const isReplant = Boolean(prev && archiveReason);

  if (isReplant) {
    archivedSeeds.push({
      vision: prev.vision,
      archivedAt: nowMs,
      reason: String(archiveReason),
    });
  }

  const nextSeed = {
    seedId: !prev || isReplant ? makeId('seed', nowMs) : prev.seedId,
    createdAt: !prev || isReplant ? nowMs : prev.createdAt,
    vision: String(vision ?? '').trim(),
    dailyLever: String(dailyLever ?? '').trim(),
    antiVision: String(antiVision ?? '').trim(),
    voicePack: voicePack || 'desk-buddy',
    difficultyMode: difficultyMode || 'mirror',
    patchHistory: !prev || isReplant ? [] : [...(prev.patchHistory || [])],
    archivedSeeds,
  };

  if (!prev || isReplant) {
    runtimeState.showMissedDayNotice = false;
    if (!runtimeState.lastReconciledDate) {
      runtimeState.lastReconciledDate = todayDate;
    }
  }

  await area.set({ seedProfile: nextSeed, runtimeState });
  return nextSeed;
}

/**
 * Acknowledge or un-acknowledge yesterday's micro-patch without any penalty.
 * @param {boolean} [acked=true]
 * @param {Object} [opts]
 */
export async function acknowledgeYesterdayPatch(acked = true, opts = {}) {
  const area = resolveStorageArea(opts);
  const now = opts?.now ?? null;
  const todayDate = getLocalToday(now);
  const flag = Boolean(acked);

  const { runtimeState, checkInLogs } = await readRawState(area);
  if (runtimeState.pendingPatchFromYesterday) {
    runtimeState.pendingPatchFromYesterday.acked = flag;
  }

  let logsUpdated = false;
  for (const log of checkInLogs) {
    if (log && log.date === todayDate) {
      log.yesterdayPatchAck = flag;
      logsUpdated = true;
    }
  }

  const patch = { runtimeState };
  if (logsUpdated) patch.checkInLogs = checkInLogs;
  await area.set(patch);

  return runtimeState.pendingPatchFromYesterday;
}

/**
 * Record a primary (up to 3/day, cooldown-gated) or bonus check-in entry.
 * @param {Object} input
 * @param {Object} [opts]
 */
export async function recordCheckIn(
  { state, note = '', isBonusLog = false, yesterdayPatchAck = false },
  opts = {}
) {
  if (!VALID_CAPSULE_STATES.has(state)) {
    throw new RangeError(`Invalid capsule state: ${state}`);
  }

  const area = resolveStorageArea(opts);
  const now = opts?.now ?? null;
  const nowMs = toEpochMs(now);
  const todayDate = getLocalToday(now);
  const slot = getCurrentTimeSlot(now);

  const rawState = await readRawState(area);
  const { checkInLogs, memoryDigest, userSettings, runtimeState } = rawState;

  const todayAllLogs = checkInLogs.filter((l) => l && l.date === todayDate);
  const existingPrimaryCount = todayAllLogs.filter((l) => !l.isBonusLog).length;

  const isStaleDayCooldown =
    runtimeState.lastReconciledDate != null && runtimeState.lastReconciledDate !== todayDate;
  const activeCooldownUntil = isStaleDayCooldown ? null : runtimeState.cooldownUntilEpochMs;

  if (!isBonusLog && existingPrimaryCount < 3 && activeCooldownUntil != null && activeCooldownUntil > nowMs) {
    const err = new Error('Primary check-in is currently in cooldown');
    err.code = 'COOLDOWN_ACTIVE';
    err.nextReadyEpochMs = activeCooldownUntil;
    throw err;
  }

  const effectiveIsBonusLog = Boolean(isBonusLog || existingPrimaryCount >= 3);

  if (yesterdayPatchAck && runtimeState.pendingPatchFromYesterday) {
    runtimeState.pendingPatchFromYesterday.acked = true;
  }
  const effectiveAck = Boolean(yesterdayPatchAck || runtimeState.pendingPatchFromYesterday?.acked);
  const cleanNote = String(note ?? '').trim().slice(0, MAX_NOTE_LENGTH);

  const entry = {
    id: makeId('chk', nowMs),
    date: todayDate,
    timestamp: nowMs,
    slot,
    state,
    ...(cleanNote ? { note: cleanNote } : {}),
    isBonusLog: effectiveIsBonusLog,
    yesterdayPatchAck: effectiveAck,
  };

  const isNewActiveDay = todayAllLogs.length === 0;
  checkInLogs.push(entry);

  if (!memoryDigest.slotDistribution[slot]) {
    memoryDigest.slotDistribution[slot] = {};
  }
  memoryDigest.slotDistribution[slot][state] =
    (memoryDigest.slotDistribution[slot][state] || 0) + 1;

  if (isNewActiveDay) {
    memoryDigest.totalActiveDays += 1;
  }
  if (!memoryDigest.lastActiveDate || todayDate > memoryDigest.lastActiveDate) {
    memoryDigest.lastActiveDate = todayDate;
  }

  const todayPrimaryCount = effectiveIsBonusLog ? existingPrimaryCount : existingPrimaryCount + 1;
  let nextReadyEpochMs = null;

  if (!effectiveIsBonusLog) {
    if (todayPrimaryCount === 1 || todayPrimaryCount === 2) {
      nextReadyEpochMs = computeCooldownReadyEpochMs({
        nowMs,
        cooldownMinutes: userSettings.cooldownMinutes,
        enableJitter: userSettings.enableJitter,
        randomFn: opts?.randomFn ?? Math.random,
      });
      runtimeState.cooldownUntilEpochMs = nextReadyEpochMs;
    } else {
      runtimeState.cooldownUntilEpochMs = null;
      nextReadyEpochMs = null;
    }
  } else {
    nextReadyEpochMs =
      activeCooldownUntil != null && activeCooldownUntil > nowMs ? activeCooldownUntil : null;
  }

  if (!runtimeState.lastReconciledDate) {
    runtimeState.lastReconciledDate = todayDate;
  }

  await area.set({ checkInLogs, memoryDigest, runtimeState });

  return {
    entry,
    todayPrimaryCount,
    nextReadyEpochMs,
    unlockedDailyNote: todayPrimaryCount >= 3,
  };
}

/**
 * Persist a DailyNoteRecord, update recentCardIds (max 16) and optional aiRollingSummary (<= 120 chars),
 * and stamp lastPruningDate when isPruningNote is true.
 * @param {Object} noteRecord
 * @param {Object} [opts]
 */
export async function saveDailyNote(noteRecord, opts = {}) {
  if (!noteRecord?.date) {
    throw new RangeError('DailyNoteRecord requires a valid date');
  }
  const area = resolveStorageArea(opts);
  const { dailyNotes: rawNotes, memoryDigest } = await readRawState(area);

  const savedNote = { ...noteRecord };
  const rawSummary =
    opts?.aiRollingSummary ?? savedNote.rollingSummaryUpdate ?? savedNote.aiRollingSummary;
  if (typeof rawSummary === 'string' && rawSummary.trim()) {
    memoryDigest.aiRollingSummary = rawSummary.trim().slice(0, MAX_SUMMARY_LENGTH);
  }
  delete savedNote.rollingSummaryUpdate;

  if (Array.isArray(opts?.updatedRecentCardIds)) {
    memoryDigest.recentCardIds = opts.updatedRecentCardIds.slice(-MAX_RECENT_CARD_IDS);
  } else if (savedNote.shownCardId && !savedNote.isPruningNote) {
    const tail = memoryDigest.recentCardIds[memoryDigest.recentCardIds.length - 1];
    if (tail !== savedNote.shownCardId) {
      memoryDigest.recentCardIds = [...memoryDigest.recentCardIds, savedNote.shownCardId].slice(
        -MAX_RECENT_CARD_IDS
      );
    }
  }

  if (savedNote.isPruningNote) {
    memoryDigest.lastPruningDate = savedNote.date;
  }

  rawNotes[savedNote.date] = savedNote;
  const dailyNotes = trimDailyNotesMap(rawNotes);

  await area.set({ dailyNotes, memoryDigest });
  return savedNote;
}

/**
 * Stamp `openedAt` on `dailyNotes[date]` when the user flips open the folded note.
 * @param {string} date YYYY-MM-DD
 * @param {Object} [opts]
 */
export async function markDailyNoteOpened(date, opts = {}) {
  const area = resolveStorageArea(opts);
  const nowMs = toEpochMs(opts?.now ?? null);
  const { dailyNotes } = await readRawState(area);
  if (!dailyNotes[date]) return null;
  if (dailyNotes[date].openedAt == null) {
    dailyNotes[date].openedAt = nowMs;
    await area.set({ dailyNotes });
  }
  return dailyNotes[date];
}

/**
 * Record the user's decision ('accepted' | 'skipped') on a DailyNoteRecord's microPatch.
 * @param {string} date YYYY-MM-DD
 * @param {'accepted'|'skipped'} decision
 * @param {Object} [opts]
 */
export async function respondToMicroPatch(date, decision, opts = {}) {
  if (decision !== 'accepted' && decision !== 'skipped') {
    throw new RangeError(`Invalid microPatch decision: ${decision}`);
  }
  const area = resolveStorageArea(opts);
  const nowMs = toEpochMs(opts?.now ?? null);
  const { dailyNotes } = await readRawState(area);
  if (!dailyNotes[date]) return null;
  dailyNotes[date].patchAccepted = decision;
  if (dailyNotes[date].openedAt == null) {
    dailyNotes[date].openedAt = nowMs;
  }
  await area.set({ dailyNotes });
  return dailyNotes[date];
}

/**
 * Apply one of the pruning repair actions ('shrink' | 'reschedule' | 'replant' | 'dismissed'),
 * update SeedProfile.patchHistory / settings / replant, stamp pruningActionTaken and lastPruningDate.
 * @param {Object} params
 * @param {Object} [opts]
 */
export async function applyPruningAction(
  {
    date,
    action,
    newDailyLever,
    newFirstNudgeTime,
    newCooldownMinutes,
    newSeedInput,
  },
  opts = {}
) {
  if (!VALID_PRUNING_ACTIONS.has(action)) {
    throw new RangeError(`Invalid pruning action: ${action}`);
  }

  const area = resolveStorageArea(opts);
  const now = opts?.now ?? null;
  const nowMs = toEpochMs(now);
  const resolvedDate = date || getLocalToday(now);

  const rawState = await readRawState(area);
  let { seedProfile } = rawState;
  const { dailyNotes, memoryDigest, userSettings, runtimeState } = rawState;

  if (dailyNotes[resolvedDate]) {
    dailyNotes[resolvedDate].pruningActionTaken = action;
    if (dailyNotes[resolvedDate].openedAt == null) {
      dailyNotes[resolvedDate].openedAt = nowMs;
    }
  }
  memoryDigest.lastPruningDate = resolvedDate;

  if (action === 'shrink' && seedProfile) {
    const beforeSummary = seedProfile.dailyLever;
    const trimmed = String(newDailyLever ?? '').trim();
    if (trimmed) {
      seedProfile.dailyLever = trimmed;
    }
    seedProfile.patchHistory = [
      ...(seedProfile.patchHistory || []),
      {
        date: resolvedDate,
        action: 'shrink',
        beforeSummary,
        afterSummary: seedProfile.dailyLever,
      },
    ];
  } else if (action === 'reschedule') {
    const beforeSummary = `${userSettings.firstNudgeTime || 'off'} / ${userSettings.cooldownMinutes}m`;
    if (newFirstNudgeTime !== undefined) {
      userSettings.firstNudgeTime = String(newFirstNudgeTime).trim();
    }
    if (newCooldownMinutes !== undefined && Number.isFinite(Number(newCooldownMinutes))) {
      userSettings.cooldownMinutes = Math.min(180, Math.max(120, Number(newCooldownMinutes)));
    }
    const afterSummary = `${userSettings.firstNudgeTime || 'off'} / ${userSettings.cooldownMinutes}m`;
    if (seedProfile) {
      seedProfile.patchHistory = [
        ...(seedProfile.patchHistory || []),
        {
          date: resolvedDate,
          action: 'reschedule',
          beforeSummary,
          afterSummary,
        },
      ];
    }
  } else if (action === 'replant' && seedProfile) {
    const prevVision = seedProfile.vision;
    const reason = newSeedInput?.archiveReason || '已诚实放下';
    const archivedSeeds = [
      ...(seedProfile.archivedSeeds || []),
      {
        vision: prevVision,
        archivedAt: nowMs,
        reason,
      },
    ];
    const nextVision = newSeedInput?.vision ? String(newSeedInput.vision).trim() : '';
    const historyEntry = {
      date: resolvedDate,
      action: 'replant',
      beforeSummary: prevVision,
      afterSummary: nextVision || reason,
    };

    if (nextVision) {
      seedProfile = {
        seedId: makeId('seed', nowMs),
        createdAt: nowMs,
        vision: nextVision,
        dailyLever: String(newSeedInput.dailyLever ?? '').trim(),
        antiVision: String(newSeedInput.antiVision ?? '').trim(),
        voicePack: newSeedInput.voicePack || seedProfile.voicePack || 'desk-buddy',
        difficultyMode: newSeedInput.difficultyMode || seedProfile.difficultyMode || 'mirror',
        patchHistory: [...(seedProfile.patchHistory || []), historyEntry],
        archivedSeeds,
      };
      runtimeState.showMissedDayNotice = false;
    } else {
      seedProfile = {
        ...seedProfile,
        patchHistory: [...(seedProfile.patchHistory || []), historyEntry],
        archivedSeeds,
      };
    }
  }

  await area.set({ seedProfile, dailyNotes, memoryDigest, userSettings, runtimeState });

  return {
    seedProfile,
    dailyNote: dailyNotes[resolvedDate] ?? null,
    memoryDigest,
    userSettings,
  };
}

/**
 * Update UserSettings with clamped cooldownMinutes [120, 180] and merged llmConfig.
 * @param {Partial<typeof DEFAULT_USER_SETTINGS>} patch
 * @param {Object} [opts]
 */
export async function updateUserSettings(patch = {}, opts = {}) {
  const area = resolveStorageArea(opts);
  const { userSettings: current } = await readRawState(area);
  const merged = {
    ...current,
    ...(patch || {}),
    llmConfig: {
      ...current.llmConfig,
      ...(patch?.llmConfig || {}),
    },
  };
  if (patch?.cooldownMinutes !== undefined) {
    const num = Number(patch.cooldownMinutes);
    merged.cooldownMinutes = Number.isFinite(num)
      ? Math.min(180, Math.max(120, num))
      : current.cooldownMinutes;
  }
  await area.set({ userSettings: merged });
  return merged;
}

/**
 * Export all user data as formatted JSON with `llmConfig.apiKey` safely redacted.
 * @param {Object} [opts]
 * @returns {Promise<string>}
 */
export async function exportAllDataJson(opts = {}) {
  const area = resolveStorageArea(opts);
  const now = opts?.now ?? null;
  const rawState = await readRawState(area);
  const sanitizedSettings = cloneDefaultSettings(rawState.userSettings);
  if (sanitizedSettings.llmConfig.apiKey) {
    sanitizedSettings.llmConfig.apiKey = '[REDACTED]';
  }
  const payload = {
    version: '0.1.0',
    exportedDate: getLocalToday(now),
    exportedAtEpochMs: toEpochMs(now),
    seedProfile: rawState.seedProfile,
    checkInLogs: rawState.checkInLogs,
    dailyNotes: rawState.dailyNotes,
    memoryDigest: rawState.memoryDigest,
    userSettings: sanitizedSettings,
    runtimeState: rawState.runtimeState,
  };
  return JSON.stringify(payload, null, 2);
}
