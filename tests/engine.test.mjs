import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  getLocalToday,
  getCurrentTimeSlot,
  computeNextMidnightEpochMs,
  computeNextNudgeEpochMs,
  computeCooldownReadyEpochMs,
  formatCooldownRemaining,
  daysBetweenPlainDates,
  addDaysToPlainDate,
} from '../engine/time.js';

import {
  DEFAULT_USER_SETTINGS,
  DEFAULT_MEMORY_DIGEST,
  createMemoryStorageArea,
  getFullState,
  reconcileDayRollover,
  saveSeedProfile,
  acknowledgeYesterdayPatch,
  recordCheckIn,
  saveDailyNote,
  markDailyNoteOpened,
  respondToMicroPatch,
  applyPruningAction,
  updateUserSettings,
  exportAllDataJson,
} from '../engine/storage.js';

import {
  classifyTodayArchetype,
  selectNonRepeatingCard,
  evaluatePruningNeed,
  buildLocalDailyNote,
} from '../engine/matcher.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_DIR = path.resolve(__dirname, '../engine');

function withTz(tz, fn) {
  const prevTz = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    if (prevTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = prevTz;
    }
  }
}

async function withTzAsync(tz, fn) {
  const prevTz = process.env.TZ;
  process.env.TZ = tz;
  try {
    return await fn();
  } finally {
    if (prevTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = prevTz;
    }
  }
}

function createMockVoicePack() {
  const archetypes = [
    'steady_growth',
    'firefighting_drain',
    'autopilot_drift',
    'fear_avoidance',
    'pure_recharge',
    'busy_then_hide',
    'late_comeback',
    'tug_of_war',
  ];
  const dailyCards = {};
  for (const arch of archetypes) {
    dailyCards[arch] = [1, 2, 3].map((i) => ({
      cardId: `mock-${arch}-0${i}`,
      archetypeId: arch,
      aphorism: `${arch} 签面 ${i}`,
      subNote: `${arch} 副标题 ${i}`,
      reflection: `${arch} 共生侧写 ${i}`,
      microPatch: `${arch} 明日微补丁 ${i}`,
    }));
  }
  return {
    id: 'mock-pack',
    dailyCards,
    pruningCards: {
      avoidance_streak: {
        cardId: 'mock-prune-avoid',
        triggerId: 'avoidance_streak',
        aphorism: '穿小鞋走远路',
        subNote: '不是腿懒，是鞋硌脚',
        reflectionTemplate: '围绕「{vision}」连续遇到阻力。',
        shrinkHint: '缩成2分钟',
        rescheduleHint: '挪到早间',
        replantHint: '坦诚换种',
      },
      firefighting_squeeze: {
        cardId: 'mock-prune-fire',
        triggerId: 'firefighting_squeeze',
        aphorism: '替人看瓜园',
        subNote: '自家门口长稗子',
        reflectionTemplate: '为「{vision}」护住5分钟。',
        shrinkHint: '开聊前3分钟',
        rescheduleHint: '提前首浇',
        replantHint: '换轻目标',
      },
      patch_friction: {
        cardId: 'mock-prune-patch',
        triggerId: 'patch_friction',
        aphorism: '画了地图不出门',
        subNote: '起点还是定远了',
        reflectionTemplate: '给「{vision}」再退半步。',
        shrinkHint: '只打开文件看一眼',
        rescheduleHint: '换个窗口',
        replantHint: '重估方向',
      },
    },
  };
}

test('engine/*.js has zero DOM references and zero toISOString calls', () => {
  const files = ['i18n.js', 'time.js', 'storage.js', 'matcher.js'];
  for (const file of files) {
    const src = fs.readFileSync(path.join(ENGINE_DIR, file), 'utf8');
    assert.equal(/\bdocument\b/.test(src), false, `${file} must not reference document`);
    assert.equal(/\bwindow\b/.test(src), false, `${file} must not reference window`);
    assert.equal(/\binnerHTML\b/.test(src), false, `${file} must not reference innerHTML`);
    assert.equal(/toISOString/.test(src), false, `${file} must not reference toISOString`);
  }
});

test('time.js: UTC+8 local rollover at 2026-05-01T00:15:00+08:00 avoids UTC drift', () => {
  withTz('Asia/Shanghai', () => {
    const beforeMidnight = new Date('2026-04-30T23:55:00+08:00');
    const afterMidnight = new Date('2026-05-01T00:15:00+08:00');

    assert.equal(getLocalToday(beforeMidnight), '2026-04-30');
    assert.equal(getLocalToday(afterMidnight), '2026-05-01');

    const nextMidnight = computeNextMidnightEpochMs(afterMidnight);
    assert.equal(nextMidnight, new Date('2026-05-02T00:00:00+08:00').getTime());
  });
});

test('time.js: exact 5 time slot boundaries from PRODUCT.md §5.2', () => {
  withTz('Asia/Shanghai', () => {
    const slotAt = (hm) => getCurrentTimeSlot(new Date(`2026-05-01T${hm}:00+08:00`));
    assert.equal(slotAt('04:59'), 'lateNight');
    assert.equal(slotAt('05:00'), 'morning');
    assert.equal(slotAt('11:29'), 'morning');
    assert.equal(slotAt('11:30'), 'midday');
    assert.equal(slotAt('13:59'), 'midday');
    assert.equal(slotAt('14:00'), 'afternoon');
    assert.equal(slotAt('17:29'), 'afternoon');
    assert.equal(slotAt('17:30'), 'evening');
    assert.equal(slotAt('21:29'), 'evening');
    assert.equal(slotAt('21:30'), 'lateNight');
  });
});

test('time.js: nudge scheduling, cooldown clamping/jitter, duration formatting, and date math', () => {
  withTz('Asia/Shanghai', () => {
    assert.equal(computeNextNudgeEpochMs('', new Date('2026-05-01T08:00:00+08:00')), null);
    assert.equal(computeNextNudgeEpochMs('   ', new Date('2026-05-01T08:00:00+08:00')), null);
    assert.equal(computeNextNudgeEpochMs(null, new Date('2026-05-01T08:00:00+08:00')), null);

    const before0930 = new Date('2026-05-01T08:15:00+08:00');
    assert.equal(
      computeNextNudgeEpochMs('09:30', before0930),
      new Date('2026-05-01T09:30:00+08:00').getTime()
    );

    const after0930 = new Date('2026-05-01T09:30:00+08:00');
    assert.equal(
      computeNextNudgeEpochMs('09:30', after0930),
      new Date('2026-05-02T09:30:00+08:00').getTime()
    );

    const nowMs = 1_777_593_600_000;
    assert.equal(
      computeCooldownReadyEpochMs({ nowMs, cooldownMinutes: 60, enableJitter: false }),
      nowMs + 120 * 60_000
    );
    assert.equal(
      computeCooldownReadyEpochMs({ nowMs, cooldownMinutes: 240, enableJitter: false }),
      nowMs + 180 * 60_000
    );
    assert.equal(
      computeCooldownReadyEpochMs({ nowMs, cooldownMinutes: 150, enableJitter: true, randomFn: () => 0 }),
      nowMs + 135 * 60_000
    );
    assert.equal(
      computeCooldownReadyEpochMs({ nowMs, cooldownMinutes: 150, enableJitter: true, randomFn: () => 1 }),
      nowMs + 165 * 60_000
    );

    assert.equal(formatCooldownRemaining(nowMs, nowMs, 'zh'), '现在可浇水');
    assert.equal(formatCooldownRemaining(nowMs - 1000, nowMs, 'zh'), '现在可浇水');
    assert.equal(formatCooldownRemaining(nowMs + 102 * 60_000, nowMs, 'zh'), '1小时42分钟');
    assert.equal(formatCooldownRemaining(nowMs + 45 * 60_000, nowMs, 'zh'), '45分钟');
    assert.equal(formatCooldownRemaining(nowMs + 120 * 60_000, nowMs, 'zh'), '2小时');
    assert.equal(formatCooldownRemaining(nowMs + 30_000, nowMs, 'zh'), '不足 1 分钟');

    assert.equal(formatCooldownRemaining(nowMs, nowMs, 'en'), 'Ready now');
    assert.equal(formatCooldownRemaining(nowMs - 1000, nowMs, 'en'), 'Ready now');
    assert.equal(formatCooldownRemaining(nowMs + 102 * 60_000, nowMs, 'en'), '1 hour, 42 minutes');
    assert.equal(formatCooldownRemaining(nowMs + 45 * 60_000, nowMs, 'en'), '45 minutes');
    assert.equal(formatCooldownRemaining(nowMs + 120 * 60_000, nowMs, 'en'), '2 hours');
    assert.equal(formatCooldownRemaining(nowMs + 30_000, nowMs, 'en'), 'under 1 min');

    assert.equal(daysBetweenPlainDates('2026-05-01', '2026-05-06'), 5);
    assert.equal(daysBetweenPlainDates('2026-05-06', '2026-05-01'), -5);
    assert.equal(daysBetweenPlainDates('2024-02-28', '2024-03-01'), 2);
    assert.equal(daysBetweenPlainDates('2026-02-28', '2026-03-01'), 1);
    assert.equal(addDaysToPlainDate('2026-05-01', -1), '2026-04-30');
  });
});

test('time.js: Temporal code path works identically when Temporal global is present', () => {
  const prevTemporal = globalThis.Temporal;
  const makePlainDate = (y, m, d) => {
    const pad = (n) => String(n).padStart(2, '0');
    const obj = {
      year: y,
      month: m,
      day: d,
      toString: () => `${y}-${pad(m)}-${pad(d)}`,
      add: ({ days }) => {
        const dt = new Date(Date.UTC(y, m - 1, d + days));
        return makePlainDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      },
      toZonedDateTime: () => ({ epochMilliseconds: Date.UTC(y, m - 1, d, 0, 0, 0) - 8 * 3600_000 }),
      toPlainDateTime: (clock) => ({
        toZonedDateTime: () => ({
          epochMilliseconds: Date.UTC(y, m - 1, d, clock.hour, clock.minute, 0) - 8 * 3600_000,
        }),
      }),
      until: (other) => ({
        days: Math.round(
          (Date.UTC(other.year, other.month - 1, other.day) - Date.UTC(y, m - 1, d)) / 86_400_000
        ),
      }),
    };
    return obj;
  };
  const makeZdt = (ms) => {
    const d = new Date(ms + 8 * 3600_000);
    return {
      epochMilliseconds: ms,
      timeZoneId: 'Asia/Shanghai',
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      toPlainDate: () => makePlainDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
      until: (target) => {
        const diffMs = target.epochMilliseconds - ms;
        if (diffMs <= 0) return { sign: diffMs < 0 ? -1 : 0, hours: 0, minutes: 0 };
        const totalMins = Math.ceil(diffMs / 60_000);
        return { sign: 1, hours: Math.floor(totalMins / 60), minutes: totalMins % 60 };
      },
    };
  };

  globalThis.Temporal = {
    Now: {
      timeZoneId: () => 'Asia/Shanghai',
      plainDateISO: () => makePlainDate(2026, 5, 1),
      zonedDateTimeISO: () => makeZdt(Date.parse('2026-05-01T00:15:00+08:00')),
    },
    PlainTime: { from: ({ hour, minute }) => ({ hour, minute }) },
    PlainDate: {
      from: (str) => {
        const [y, m, d] = str.split('-').map(Number);
        return makePlainDate(y, m, d);
      },
    },
    Instant: { fromEpochMilliseconds: (ms) => ({ toZonedDateTimeISO: () => makeZdt(ms) }) },
    ZonedDateTime: { compare: (a, b) => Math.sign(a.epochMilliseconds - b.epochMilliseconds) },
  };

  try {
    assert.equal(getLocalToday(), '2026-05-01');
    const dt = new Date('2026-05-01T00:15:00+08:00');
    assert.equal(getLocalToday(dt), '2026-05-01');
    assert.equal(getCurrentTimeSlot(new Date('2026-05-01T11:30:00+08:00')), 'midday');
    assert.equal(
      computeNextMidnightEpochMs(dt),
      Date.parse('2026-05-02T00:00:00+08:00')
    );
    assert.equal(
      computeNextNudgeEpochMs('09:30', dt),
      Date.parse('2026-05-01T09:30:00+08:00')
    );
    const baseMs = Date.parse('2026-05-01T09:00:00+08:00');
    assert.equal(formatCooldownRemaining(baseMs + 95 * 60_000, baseMs, 'zh'), '1小时35分钟');
    assert.equal(formatCooldownRemaining(baseMs + 95 * 60_000, baseMs, 'en'), '1 hour, 35 minutes');
    assert.equal(formatCooldownRemaining(baseMs, baseMs, 'en'), 'Ready now');
    assert.equal(daysBetweenPlainDates('2026-05-01', '2026-05-06'), 5);
  } finally {
    if (prevTemporal === undefined) {
      delete globalThis.Temporal;
    } else {
      globalThis.Temporal = prevTemporal;
    }
  }
});

test('matcher.js: classifies all 8 archetypes in exact TECH_ARCH §4.2 priority order', () => {
  const mk = (...states) => states.map((state, idx) => ({ state, timestamp: idx + 1 }));

  assert.equal(classifyTodayArchetype(mk('progress', 'progress', 'avoid')), 'steady_growth');
  assert.equal(classifyTodayArchetype(mk('avoid', 'avoid', 'progress')), 'fear_avoidance');
  assert.equal(classifyTodayArchetype(mk('firefighting', 'firefighting', 'drift')), 'firefighting_drain');
  assert.equal(classifyTodayArchetype(mk('drift', 'drift', 'recharge')), 'autopilot_drift');
  assert.equal(classifyTodayArchetype(mk('recharge', 'recharge', 'avoid')), 'pure_recharge');
  assert.equal(classifyTodayArchetype(mk('progress', 'recharge', 'avoid')), 'busy_then_hide');
  assert.equal(classifyTodayArchetype(mk('firefighting', 'recharge', 'drift')), 'busy_then_hide');
  assert.equal(classifyTodayArchetype(mk('avoid', 'firefighting', 'progress')), 'late_comeback');
  assert.equal(classifyTodayArchetype(mk('drift', 'drift', 'progress')), 'late_comeback');
  assert.equal(classifyTodayArchetype(mk('progress', 'avoid', 'firefighting')), 'tug_of_war');
  assert.equal(classifyTodayArchetype(mk('firefighting', 'firefighting', 'progress')), 'tug_of_war');
  assert.equal(classifyTodayArchetype([]), 'tug_of_war');
});

test('matcher.js: selectNonRepeatingCard guarantees zero repeats across 15 draws of a 16-card pool and cycles 3-card pool cleanly', () => {
  const sixteenPool = Array.from({ length: 16 }, (_, i) => ({ cardId: `card-${i + 1}` }));
  let recent = [];
  const drawn = [];
  for (let i = 0; i < 15; i += 1) {
    const res = selectNonRepeatingCard(sixteenPool, recent, () => 0.37);
    drawn.push(res.card.cardId);
    recent = res.updatedRecentCardIds;
  }
  assert.equal(new Set(drawn).size, 15);
  assert.equal(recent.length, 15);

  const threePool = [{ cardId: 'a' }, { cardId: 'b' }, { cardId: 'c' }];
  let smallRecent = [];
  const smallDrawn = [];
  for (let i = 0; i < 6; i += 1) {
    const res = selectNonRepeatingCard(threePool, smallRecent, () => 0);
    smallDrawn.push(res.card.cardId);
    smallRecent = res.updatedRecentCardIds;
  }
  for (let i = 1; i < smallDrawn.length; i += 1) {
    assert.notEqual(smallDrawn[i], smallDrawn[i - 1]);
  }
  assert.equal(new Set(smallDrawn.slice(0, 3)).size, 3);
});

test('matcher.js: evaluates Rules 1-3 pruning triggers and enforces < 5-day cooldown lock', () => {
  // Rule 1: avoidance_streak (3 active days with non-consecutive calendar gap, avoid+drift >= 60%)
  const rule1Logs = [
    { date: '2026-04-28', state: 'avoid' },
    { date: '2026-04-28', state: 'progress' },
    { date: '2026-04-30', state: 'drift' },
    { date: '2026-04-30', state: 'avoid' },
    { date: '2026-05-01', state: 'drift' },
  ]; // 4/5 = 80% >= 60%
  const r1 = evaluatePruningNeed({ checkInLogs: rule1Logs, todayDate: '2026-05-01' });
  assert.equal(r1.shouldPrune, true);
  assert.equal(r1.triggerId, 'avoidance_streak');

  // Locked when lastPruningDate < 5 calendar days ago (diff = 4)
  const locked = evaluatePruningNeed({
    checkInLogs: rule1Logs,
    memoryDigest: { lastPruningDate: '2026-04-27' },
    todayDate: '2026-05-01',
  });
  assert.equal(locked.shouldPrune, false);

  // Unlocked at exactly 5 calendar days (diff = 5)
  const unlocked = evaluatePruningNeed({
    checkInLogs: rule1Logs,
    memoryDigest: { lastPruningDate: '2026-04-26' },
    todayDate: '2026-05-01',
  });
  assert.equal(unlocked.shouldPrune, true);
  assert.equal(unlocked.triggerId, 'avoidance_streak');

  // Must NOT trigger Rule 1 with < 3 active days even if 100% avoid
  const tooFewDays = evaluatePruningNeed({
    checkInLogs: [
      { date: '2026-04-30', state: 'avoid' },
      { date: '2026-04-30', state: 'avoid' },
      { date: '2026-05-01', state: 'avoid' },
    ],
    todayDate: '2026-05-01',
  });
  assert.equal(tooFewDays.shouldPrune, false);

  // Rule 2: firefighting_squeeze (4 active days, firefighting >= 70% && progress === 0)
  const rule2Logs = [
    { date: '2026-04-28', state: 'firefighting' },
    { date: '2026-04-28', state: 'firefighting' },
    { date: '2026-04-29', state: 'firefighting' },
    { date: '2026-04-29', state: 'recharge' },
    { date: '2026-04-30', state: 'firefighting' },
    { date: '2026-04-30', state: 'firefighting' },
    { date: '2026-05-01', state: 'firefighting' },
    { date: '2026-05-01', state: 'recharge' },
  ]; // 6/8 = 75% firefighting, 0 progress
  const r2 = evaluatePruningNeed({ checkInLogs: rule2Logs, todayDate: '2026-05-01' });
  assert.equal(r2.shouldPrune, true);
  assert.equal(r2.triggerId, 'firefighting_squeeze');

  // Rule 2 must NOT trigger if any progress exists in last 4 active days
  const r2WithProgress = evaluatePruningNeed({
    checkInLogs: [...rule2Logs.slice(0, -1), { date: '2026-05-01', state: 'progress' }],
    todayDate: '2026-05-01',
  });
  assert.equal(r2WithProgress.shouldPrune, false);

  // Rule 3: patch_friction (2 consecutive accepted patches with next active day progress === 0)
  const rule3Logs = [
    { date: '2026-04-28', state: 'progress' },
    { date: '2026-04-29', state: 'recharge' },
    { date: '2026-04-29', state: 'firefighting' },
    { date: '2026-05-01', state: 'recharge' },
  ];
  const rule3Notes = {
    '2026-04-28': { date: '2026-04-28', patchAccepted: 'accepted' },
    '2026-04-29': { date: '2026-04-29', patchAccepted: 'accepted' },
  };
  const r3 = evaluatePruningNeed({
    checkInLogs: rule3Logs,
    dailyNotes: rule3Notes,
    todayDate: '2026-05-01',
  });
  assert.equal(r3.shouldPrune, true);
  assert.equal(r3.triggerId, 'patch_friction');

  // Rule 3 must NOT trigger if one of the next active days had progress > 0
  const r3Pass = evaluatePruningNeed({
    checkInLogs: [...rule3Logs, { date: '2026-05-01', state: 'progress' }],
    dailyNotes: rule3Notes,
    todayDate: '2026-05-01',
  });
  assert.equal(r3Pass.shouldPrune, false);

  // buildLocalDailyNote formats pruning template with {vision} without hardcoding desk-buddy
  const voicePack = createMockVoicePack();
  const built = buildLocalDailyNote({
    seedProfile: { vision: '写完技术周刊', dailyLever: '写100字' },
    checkInLogs: rule1Logs,
    dailyNotes: {},
    memoryDigest: { recentCardIds: [] },
    todayDate: '2026-05-01',
    voicePack,
  });
  assert.equal(built.noteRecord.isPruningNote, true);
  assert.equal(built.noteRecord.sourceMode, 'local');
  assert.match(built.noteRecord.reflection, /写完技术周刊/);
});

test('storage.js: full lifecycle with UTC+8 rollover, cooldown, bonus logs, missed-day notice, 14-day pruning, and pruning actions', async () => {
  await withTzAsync('Asia/Shanghai', async () => {
    const storageArea = createMemoryStorageArea();
    assert.equal(DEFAULT_USER_SETTINGS.cooldownMinutes, 150);
    assert.deepEqual(DEFAULT_MEMORY_DIGEST.recentCardIds, []);

    const plantTime = new Date('2026-04-29T09:00:00+08:00');
    const seed = await saveSeedProfile(
      {
        vision: '做出原型',
        dailyLever: '写10行代码',
        antiVision: '一直改排版',
      },
      { storageArea, now: plantTime }
    );
    assert.ok(seed.seedId);

    // Day 1 (2026-04-29): 3 check-ins + accepted note
    const c1 = await recordCheckIn(
      { state: 'progress', note: '开了个头' },
      { storageArea, now: new Date('2026-04-29T09:10:00+08:00'), randomFn: () => 0.5 }
    );
    assert.equal(c1.todayPrimaryCount, 1);
    assert.equal(c1.unlockedDailyNote, false);
    assert.ok(c1.nextReadyEpochMs > new Date('2026-04-29T09:10:00+08:00').getTime());

    // Attempting primary check-in during cooldown throws COOLDOWN_ACTIVE
    await assert.rejects(
      () =>
        recordCheckIn(
          { state: 'progress' },
          { storageArea, now: new Date('2026-04-29T09:30:00+08:00') }
        ),
      (err) => err.code === 'COOLDOWN_ACTIVE'
    );

    // Bonus log succeeds during cooldown without incrementing primary count
    const bonus = await recordCheckIn(
      { state: 'drift', note: '突发刷手机', isBonusLog: true },
      { storageArea, now: new Date('2026-04-29T09:35:00+08:00') }
    );
    assert.equal(bonus.entry.isBonusLog, true);
    assert.equal(bonus.todayPrimaryCount, 1);

    const c2 = await recordCheckIn(
      { state: 'firefighting' },
      { storageArea, now: new Date('2026-04-29T12:30:00+08:00'), randomFn: () => 0.5 }
    );
    assert.equal(c2.todayPrimaryCount, 2);

    const c3 = await recordCheckIn(
      { state: 'progress' },
      { storageArea, now: new Date('2026-04-29T16:00:00+08:00') }
    );
    assert.equal(c3.todayPrimaryCount, 3);
    assert.equal(c3.nextReadyEpochMs, null);
    assert.equal(c3.unlockedDailyNote, true);

    // 4th check-in automatically becomes bonus log
    const c4 = await recordCheckIn(
      { state: 'recharge' },
      { storageArea, now: new Date('2026-04-29T20:00:00+08:00') }
    );
    assert.equal(c4.entry.isBonusLog, true);
    assert.equal(c4.todayPrimaryCount, 3);

    await saveDailyNote(
      {
        date: '2026-04-29',
        dayNumber: 1,
        isPruningNote: false,
        archetypeId: 'steady_growth',
        sourceMode: 'local',
        aphorism: '芝麻开花',
        subNote: '一节一节长',
        reflection: '今天很稳',
        microPatch: '明天先开编辑器',
        patchAccepted: 'pending',
        shownCardId: 'db-sg-01',
      },
      { storageArea, aiRollingSummary: '近期推进稳定，午间容易被打断' }
    );
    await markDailyNoteOpened('2026-04-29', {
      storageArea,
      now: new Date('2026-04-29T20:10:00+08:00'),
    });
    await respondToMicroPatch('2026-04-29', 'accepted', { storageArea });

    // Rollover to 2026-04-30 at 00:15+08:00 -> promotes yesterday's accepted microPatch
    const rollDay2 = await reconcileDayRollover({
      storageArea,
      now: new Date('2026-04-30T00:15:00+08:00'),
    });
    assert.equal(rollDay2.rolledOver, true);
    assert.equal(rollDay2.runtimeState.showMissedDayNotice, false);
    assert.deepEqual(rollDay2.runtimeState.pendingPatchFromYesterday, {
      date: '2026-04-29',
      microPatch: '明天先开编辑器',
      acked: false,
    });

    await acknowledgeYesterdayPatch(true, {
      storageArea,
      now: new Date('2026-04-30T08:00:00+08:00'),
    });

    // Re-reconcile same day does NOT clobber acked: true
    const sameDayRoll = await reconcileDayRollover({
      storageArea,
      now: new Date('2026-04-30T10:00:00+08:00'),
    });
    assert.equal(sameDayRoll.rolledOver, false);
    assert.equal(sameDayRoll.runtimeState.pendingPatchFromYesterday.acked, true);

    // User misses all of 2026-04-30 (0 check-ins), rolls over to 2026-05-01T00:15:00+08:00
    const rollDay3 = await reconcileDayRollover({
      storageArea,
      now: new Date('2026-05-01T00:15:00+08:00'),
    });
    assert.equal(rollDay3.rolledOver, true);
    assert.equal(rollDay3.runtimeState.showMissedDayNotice, true);
    assert.equal(rollDay3.runtimeState.pendingPatchFromYesterday, null);

    // Check 14-day checkInLogs pruning while preserving dailyNotes (up to 60 days)
    await storageArea.set({
      checkInLogs: [
        { id: 'old-15', date: '2026-05-01', timestamp: 1, slot: 'morning', state: 'avoid' },
        { id: 'edge-14', date: '2026-05-02', timestamp: 2, slot: 'morning', state: 'progress' },
        { id: 'recent', date: '2026-05-15', timestamp: 3, slot: 'morning', state: 'progress' },
      ],
      dailyNotes: {
        '2026-04-20': { date: '2026-04-20', aphorism: '老签保留' },
      },
    });
    const pruned = await reconcileDayRollover({
      storageArea,
      now: new Date('2026-05-16T00:15:00+08:00'),
    });
    assert.equal(pruned.prunedLogCount, 1);
    assert.deepEqual(
      pruned.checkInLogs.map((l) => l.id),
      ['edge-14', 'recent']
    );
    assert.ok(pruned.dailyNotes['2026-04-20']);

    // Pruning actions: shrink, reschedule, replant, dismissed + < 5-day lock
    await saveDailyNote(
      {
        date: '2026-05-16',
        dayNumber: 5,
        isPruningNote: true,
        archetypeId: 'fear_avoidance',
        sourceMode: 'local',
        aphorism: '穿小鞋走远路',
        subNote: '鞋硌脚',
        reflection: '该修枝了',
        microPatch: '写2行',
        patchAccepted: 'pending',
      },
      { storageArea }
    );
    const shrinkRes = await applyPruningAction(
      { date: '2026-05-16', action: 'shrink', newDailyLever: '打开文件只写2行' },
      { storageArea, now: new Date('2026-05-16T21:00:00+08:00') }
    );
    assert.equal(shrinkRes.seedProfile.dailyLever, '打开文件只写2行');
    assert.equal(shrinkRes.seedProfile.patchHistory.at(-1).action, 'shrink');
    assert.equal(shrinkRes.dailyNote.pruningActionTaken, 'shrink');
    assert.equal(shrinkRes.memoryDigest.lastPruningDate, '2026-05-16');

    const reschedRes = await applyPruningAction(
      {
        date: '2026-05-16',
        action: 'reschedule',
        newFirstNudgeTime: '08:45',
        newCooldownMinutes: 120,
      },
      { storageArea, now: new Date('2026-05-16T21:05:00+08:00') }
    );
    assert.equal(reschedRes.userSettings.firstNudgeTime, '08:45');
    assert.equal(reschedRes.userSettings.cooldownMinutes, 120);

    const replantRes = await applyPruningAction(
      {
        date: '2026-05-16',
        action: 'replant',
        newSeedInput: {
          vision: '每天散步20分钟',
          dailyLever: '穿鞋出门走5分钟',
          antiVision: '下班瘫在沙发上',
        },
      },
      { storageArea, now: new Date('2026-05-16T21:10:00+08:00') }
    );
    assert.equal(replantRes.seedProfile.vision, '每天散步20分钟');
    assert.equal(replantRes.seedProfile.archivedSeeds.length, 1);
    assert.equal(replantRes.seedProfile.archivedSeeds[0].vision, '做出原型');

    const dismissedRes = await applyPruningAction(
      { date: '2026-05-16', action: 'dismissed' },
      { storageArea, now: new Date('2026-05-16T21:12:00+08:00') }
    );
    assert.equal(dismissedRes.dailyNote.pruningActionTaken, 'dismissed');
    assert.equal(dismissedRes.memoryDigest.lastPruningDate, '2026-05-16');

    // Verify 60-calendar-day retention on dailyNotes (age-based, not count-based)
    const manyNotes = {};
    for (let i = 1; i <= 65; i += 1) {
      const d = addDaysToPlainDate('2026-03-01', i);
      manyNotes[d] = { date: d, aphorism: `签 ${i}` };
    }
    manyNotes['not-a-date'] = { date: 'not-a-date', aphorism: 'kept' };
    await storageArea.set({ dailyNotes: manyNotes });
    const capped = await reconcileDayRollover({
      storageArea,
      now: new Date('2026-05-17T00:15:00+08:00'),
    });
    // 2026-03-18 is exactly 60 days before 2026-05-17 and is kept; 2026-03-17 (61 days) is dropped.
    assert.ok(capped.dailyNotes['2026-03-18']);
    assert.equal(capped.dailyNotes['2026-03-17'], undefined);
    assert.equal(capped.dailyNotes['2026-03-02'], undefined);
    assert.ok(capped.dailyNotes['2026-05-05']);
    assert.ok(capped.dailyNotes['not-a-date'], 'malformed keys are retained, never silently deleted');
    assert.equal(Object.keys(capped.dailyNotes).length, 49 + 1);

    // Settings + redacted exportAllDataJson
    await updateUserSettings(
      {
        aiProvider: 'openai-compatible',
        llmConfig: {
          endpoint: 'https://api.example.com/v1/chat/completions',
          model: 'gpt-test',
          apiKey: 'sk-super-secret-value',
        },
      },
      { storageArea }
    );
    const exportedJson = await exportAllDataJson({
      storageArea,
      now: new Date('2026-05-16T21:15:00+08:00'),
    });
    assert.equal(exportedJson.includes('sk-super-secret-value'), false);
    const parsedExport = JSON.parse(exportedJson);
    assert.equal(parsedExport.userSettings.llmConfig.apiKey, '[REDACTED]');

    const full = await getFullState({
      storageArea,
      now: new Date('2026-05-16T21:15:00+08:00'),
    });
    assert.equal(full.userSettings.llmConfig.apiKey, 'sk-super-secret-value');
  });
});
