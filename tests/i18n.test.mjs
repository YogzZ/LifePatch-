import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_LOCALE,
  LANGUAGE_PREFERENCES,
  SUPPORTED_LOCALES,
  detectBrowserLocale,
  normalizeLocale,
  resolveLocale,
  toHtmlLang,
} from '../engine/i18n.js';
import { UI_COPY, getUiCopy, t } from '../data/locales/ui.js';
import { DESK_BUDDY_PACK } from '../data/voice-packs/desk-buddy.js';
import { DESK_BUDDY_PACK_EN } from '../data/voice-packs/desk-buddy.en.js';
import {
  DEFAULT_VOICE_PACK_ID,
  VOICE_PACK_REGISTRY,
  getVoicePack,
  listVoicePacks,
} from '../data/voice-packs/index.js';
import { formatCooldownRemaining } from '../engine/time.js';
import {
  DEFAULT_USER_SETTINGS,
  archiveActiveSeedAndReset,
  createMemoryStorageArea,
  getFullState,
  sanitizeUserSettings,
  saveSeedProfile,
  updateUserSettings,
} from '../engine/storage.js';
import {
  buildLocalDailyNote,
  evaluatePruningNeed,
  suggestSmallerLever,
} from '../engine/matcher.js';
import {
  buildSystemPrompt,
  buildUserPrompt,
  checkChromeAIAvailability,
  detectSemanticFrictionFromNotes,
  downloadChromeAIModel,
  generateDailyPatchNote,
  getSessionCacheKey,
  resolveYesterdayPatchStatus,
  validateAndSanitizeAIOutput,
} from '../engine/ai-bridge.js';
import { ALARM_NAMES, handleAlarmEvent } from '../background/service-worker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function collectAllStrings(value, out = []) {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectAllStrings(item, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectAllStrings(v, out);
  }
  return out;
}

function getPlaceholders(str) {
  const set = new Set();
  const re = /\{([a-zA-Z0-9_]+)\}/g;
  let match;
  while ((match = re.exec(String(str))) !== null) {
    set.add(match[1]);
  }
  return [...set].sort();
}

test('engine/i18n.js normalizes, detects with precedence, resolves preferences, and isolates host navigator', () => {
  assert.deepEqual(SUPPORTED_LOCALES, ['en', 'zh']);
  assert.deepEqual(LANGUAGE_PREFERENCES, ['auto', 'en', 'zh']);
  assert.equal(DEFAULT_LOCALE, 'en');

  // normalizeLocale
  for (const tag of ['zh', 'zh-CN', 'zh_CN', 'zh-TW', 'zh-Hant-HK', 'ZH-sg', 'zh-hans']) {
    assert.equal(normalizeLocale(tag), 'zh', `Expected zh for ${tag}`);
  }
  for (const tag of ['en', 'en-US', 'en_GB', 'fr-FR', 'ja-JP', '', '   ', null, undefined, 42]) {
    assert.equal(normalizeLocale(tag), 'en', `Expected en for ${String(tag)}`);
  }

  // detectBrowserLocale precedence: chrome.i18n.getUILanguage > navigator.languages[0] > navigator.language
  assert.equal(
    detectBrowserLocale({
      chrome: { i18n: { getUILanguage: () => 'zh-TW' } },
      navigator: { languages: ['en-US'], language: 'en-US' },
    }),
    'zh',
  );
  assert.equal(
    detectBrowserLocale({
      chrome: { i18n: { getUILanguage: () => 'en-US' } },
      navigator: { languages: ['zh-CN'], language: 'zh-CN' },
    }),
    'en',
  );
  assert.equal(
    detectBrowserLocale({
      chrome: {
        i18n: {
          getUILanguage() {
            throw new Error('i18n unavailable');
          },
        },
      },
      navigator: { languages: ['zh-HK', 'en-US'], language: 'en-US' },
    }),
    'zh',
  );
  assert.equal(
    detectBrowserLocale({
      navigator: { languages: [], language: 'zh-CN' },
    }),
    'zh',
  );
  assert.equal(
    detectBrowserLocale({
      navigator: { languages: ['fr-FR'], language: 'fr-FR' },
    }),
    'en',
  );

  // Strict isolation from ambient globalThis.navigator when explicit scope is provided
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { language: 'zh-CN', languages: ['zh-CN'] },
      configurable: true,
      writable: true,
    });
    assert.equal(detectBrowserLocale({}), 'en');
    assert.equal(detectBrowserLocale({ navigator: undefined }), 'en');
    assert.equal(detectBrowserLocale(globalThis), 'zh');
  } finally {
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }

  // resolveLocale precedence: explicit locale > preferredLanguage ('en'|'zh') > browser detection
  const zhBrowserScope = { navigator: { language: 'zh-CN' } };
  const enBrowserScope = { navigator: { language: 'en-US' } };
  assert.equal(
    resolveLocale({ locale: 'en-GB', preferredLanguage: 'zh', globalScope: zhBrowserScope }),
    'en',
  );
  assert.equal(
    resolveLocale({ locale: 'zh_TW', preferredLanguage: 'en', globalScope: enBrowserScope }),
    'zh',
  );
  assert.equal(
    resolveLocale({ preferredLanguage: 'en', globalScope: zhBrowserScope }),
    'en',
  );
  assert.equal(
    resolveLocale({ preferredLanguage: 'zh', globalScope: enBrowserScope }),
    'zh',
  );
  assert.equal(
    resolveLocale({ preferredLanguage: 'auto', globalScope: zhBrowserScope }),
    'zh',
  );
  assert.equal(
    resolveLocale({ preferredLanguage: 'auto', globalScope: enBrowserScope }),
    'en',
  );
  assert.equal(
    resolveLocale({ preferredLanguage: 'invalid-pref', globalScope: zhBrowserScope }),
    'zh',
  );

  // toHtmlLang
  assert.equal(toHtmlLang('zh'), 'zh-CN');
  assert.equal(toHtmlLang('zh-TW'), 'zh-CN');
  assert.equal(toHtmlLang('en'), 'en');
  assert.equal(toHtmlLang('fr-FR'), 'en');
});

test('_locales/{en,zh_CN}/messages.json resolve every manifest __MSG_*__ token cleanly', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const enMsgs = JSON.parse(fs.readFileSync(path.join(ROOT, '_locales/en/messages.json'), 'utf8'));
  const zhMsgs = JSON.parse(fs.readFileSync(path.join(ROOT, '_locales/zh_CN/messages.json'), 'utf8'));

  assert.equal(manifest.default_locale, 'en');
  assert.deepEqual(Object.keys(enMsgs).sort(), Object.keys(zhMsgs).sort());
  assert.deepEqual(Object.keys(enMsgs).sort(), ['extActionTitle', 'extDescription', 'extName']);

  for (const fieldVal of [manifest.name, manifest.description, manifest.action?.default_title]) {
    const match = String(fieldVal).match(/^__MSG_([a-zA-Z0-9_@]+)__$/);
    assert.ok(match, `Expected __MSG_*__ token in manifest field, got ${fieldVal}`);
    const key = match[1];
    assert.ok(enMsgs[key]?.message?.trim().length > 0, `Missing en message for ${key}`);
    assert.ok(zhMsgs[key]?.message?.trim().length > 0, `Missing zh_CN message for ${key}`);
  }
  assert.match(zhMsgs.extDescription.message, /[\u4E00-\u9FFF]/);
  assert.equal(/[\u4E00-\u9FFF]/.test(enMsgs.extDescription.message), false);
});

test('data/locales/ui.js has 100% key and placeholder parity, safe t(), and Five Nevers compliance', () => {
  const enKeys = Object.keys(UI_COPY.en).sort();
  const zhKeys = Object.keys(UI_COPY.zh).sort();
  assert.deepEqual(enKeys, zhKeys);
  assert.ok(enKeys.length >= 150, `Expected comprehensive UI dictionary, got ${enKeys.length} keys`);

  for (const key of enKeys) {
    const enVal = UI_COPY.en[key];
    const zhVal = UI_COPY.zh[key];
    assert.equal(typeof enVal, 'string');
    assert.equal(typeof zhVal, 'string');
    assert.ok(enVal.trim().length > 0, `Empty UI_COPY.en.${key}`);
    assert.ok(zhVal.trim().length > 0, `Empty UI_COPY.zh.${key}`);
    assert.deepEqual(
      getPlaceholders(enVal),
      getPlaceholders(zhVal),
      `Placeholder mismatch for UI_COPY key "${key}"`,
    );
  }

  assert.equal(getUiCopy('zh-TW'), UI_COPY.zh);
  assert.equal(getUiCopy('en-US'), UI_COPY.en);
  assert.equal(getUiCopy('de-DE'), UI_COPY.en);

  assert.equal(t('en', 'checkinWishPrefix', { vision: 'Ship v1' }), 'Wish: Ship v1');
  assert.equal(t('zh', 'checkinWishPrefix', { vision: '发布 v1' }), '心愿：发布 v1');
  assert.equal(t('en', 'checkinWaterProgressAria', { count: 0 }), "Today's check-ins 0/3");
  assert.equal(t('zh', 'checkinWaterProgressAria', { count: 0 }), '今日浇水进度 0/3');

  // Five Nevers checks
  const enBanned = [
    /\byou should\b/i,
    /\bbe more disciplined\b/i,
    /\byou procrastinated again\b/i,
    /\bno excuses\b/i,
    /\bsweetie\b/i,
    /\bhoney\b/i,
    /\bbestie\b/i,
    /\badhd\b/i,
    /\bdepression\b/i,
  ];
  for (const val of Object.values(UI_COPY.en)) {
    for (const re of enBanned) {
      assert.equal(re.test(val), false, `Forbidden EN copy ${re} in ${val}`);
    }
  }
  const zhBanned = ['你应该', '你要自律', '你又拖延了', '加油冲鸭', '宝宝', '亲亲', '抱抱举高高'];
  for (const val of Object.values(UI_COPY.zh)) {
    for (const bad of zhBanned) {
      assert.equal(val.includes(bad), false, `Forbidden ZH copy ${bad} in ${val}`);
    }
    assert.equal(val.replaceAll('别人家的', '').includes('人家'), false);
  }
});

test('DESK_BUDDY_PACK and DESK_BUDDY_PACK_EN share exact schema, ID, cardId, placeholder parity, and Five Nevers compliance', () => {
  assert.equal(DEFAULT_VOICE_PACK_ID, 'desk-buddy');
  assert.equal(DESK_BUDDY_PACK.id, 'desk-buddy');
  assert.equal(DESK_BUDDY_PACK_EN.id, 'desk-buddy');
  assert.equal(DESK_BUDDY_PACK.locale, 'zh');
  assert.equal(DESK_BUDDY_PACK_EN.locale, 'en');

  assert.deepEqual(Object.keys(DESK_BUDDY_PACK).sort(), Object.keys(DESK_BUDDY_PACK_EN).sort());
  assert.deepEqual(
    Object.keys(DESK_BUDDY_PACK.capsuleLabels).sort(),
    Object.keys(DESK_BUDDY_PACK_EN.capsuleLabels).sort(),
  );
  assert.deepEqual(
    Object.keys(DESK_BUDDY_PACK.capsuleEchoes).sort(),
    Object.keys(DESK_BUDDY_PACK_EN.capsuleEchoes).sort(),
  );
  assert.deepEqual(
    Object.keys(DESK_BUDDY_PACK.slotPrompts).sort(),
    Object.keys(DESK_BUDDY_PACK_EN.slotPrompts).sort(),
  );
  for (const slot of Object.keys(DESK_BUDDY_PACK.slotPrompts)) {
    assert.equal(
      DESK_BUDDY_PACK.slotPrompts[slot].length,
      DESK_BUDDY_PACK_EN.slotPrompts[slot].length,
      `Prompt count mismatch in slot ${slot}`,
    );
  }
  for (const state of Object.keys(DESK_BUDDY_PACK.capsuleEchoes)) {
    assert.equal(
      DESK_BUDDY_PACK.capsuleEchoes[state].length,
      DESK_BUDDY_PACK_EN.capsuleEchoes[state].length,
      `Echo count mismatch in state ${state}`,
    );
  }

  assert.equal(DESK_BUDDY_PACK.visionPresets.length, DESK_BUDDY_PACK_EN.visionPresets.length);
  assert.deepEqual(
    DESK_BUDDY_PACK.visionPresets.map((x) => x.id),
    DESK_BUDDY_PACK_EN.visionPresets.map((x) => x.id),
  );
  assert.equal(
    DESK_BUDDY_PACK.antiVisionPresets.length,
    DESK_BUDDY_PACK_EN.antiVisionPresets.length,
  );
  assert.deepEqual(
    Object.keys(DESK_BUDDY_PACK.nudgeNotifications).sort(),
    Object.keys(DESK_BUDDY_PACK_EN.nudgeNotifications).sort(),
  );

  // Trajectory cards: 8 archetypes x 3 cards with exact ID and placeholder parity
  const zhArchKeys = Object.keys(DESK_BUDDY_PACK.dailyCards).sort();
  const enArchKeys = Object.keys(DESK_BUDDY_PACK_EN.dailyCards).sort();
  assert.deepEqual(zhArchKeys, enArchKeys);
  assert.equal(zhArchKeys.length, 8);
  for (const arch of zhArchKeys) {
    const zhCards = DESK_BUDDY_PACK.dailyCards[arch];
    const enCards = DESK_BUDDY_PACK_EN.dailyCards[arch];
    assert.equal(zhCards.length, 3);
    assert.equal(enCards.length, 3);
    for (let i = 0; i < 3; i++) {
      assert.equal(zhCards[i].cardId, enCards[i].cardId);
      assert.equal(zhCards[i].archetypeId, enCards[i].archetypeId);
      for (const field of ['aphorism', 'subNote', 'reflection', 'microPatch']) {
        assert.deepEqual(
          getPlaceholders(zhCards[i][field]),
          getPlaceholders(enCards[i][field]),
          `Placeholder mismatch at ${arch}[${i}].${field}`,
        );
      }
    }
  }

  // Pruning cards parity
  assert.deepEqual(
    Object.keys(DESK_BUDDY_PACK.pruningCards).sort(),
    Object.keys(DESK_BUDDY_PACK_EN.pruningCards).sort(),
  );
  for (const key of Object.keys(DESK_BUDDY_PACK.pruningCards)) {
    assert.equal(
      DESK_BUDDY_PACK.pruningCards[key].cardId,
      DESK_BUDDY_PACK_EN.pruningCards[key].cardId,
    );
    for (const field of ['aphorism', 'subNote', 'reflectionTemplate', 'shrinkHint', 'rescheduleHint', 'replantHint']) {
      assert.deepEqual(
        getPlaceholders(DESK_BUDDY_PACK.pruningCards[key][field]),
        getPlaceholders(DESK_BUDDY_PACK_EN.pruningCards[key][field]),
        `Placeholder mismatch at pruningCards.${key}.${field}`,
      );
    }
  }

  // Registry lookup & localized list
  assert.equal(getVoicePack('desk-buddy', 'en'), DESK_BUDDY_PACK_EN);
  assert.equal(getVoicePack('desk-buddy', 'zh'), DESK_BUDDY_PACK);
  assert.equal(getVoicePack('unknown-id', 'en-US'), DESK_BUDDY_PACK_EN);
  assert.equal(getVoicePack(null, 'zh-CN'), DESK_BUDDY_PACK);
  const enList = listVoicePacks('en');
  const zhList = listVoicePacks('zh');
  assert.equal(enList[0].name, DESK_BUDDY_PACK_EN.name);
  assert.equal(zhList[0].name, DESK_BUDDY_PACK.name);
  assert.equal(VOICE_PACK_REGISTRY['desk-buddy'].locales.en, DESK_BUDDY_PACK_EN);
  assert.equal(VOICE_PACK_REGISTRY['desk-buddy'].locales.zh, DESK_BUDDY_PACK);

  // English Five Nevers on entire DESK_BUDDY_PACK_EN corpus
  const enStrings = collectAllStrings(DESK_BUDDY_PACK_EN);
  assert.ok(enStrings.length > 100);
  const enBanned = [
    /\byou should\b/i,
    /\bbe more disciplined\b/i,
    /\byou procrastinated again\b/i,
    /\bno excuses\b/i,
    /\bsweetie\b/i,
    /\bhoney\b/i,
    /\bbestie\b/i,
    /\badhd\b/i,
    /\bdepression\b/i,
  ];
  for (const str of enStrings) {
    for (const re of enBanned) {
      assert.equal(re.test(str), false, `Five Nevers violation (${re}) in: ${str}`);
    }
  }
});

test('engine/time.js and engine/storage.js behave consistently across en and zh locales and fallbacks', async () => {
  const baseMs = Date.parse('2026-05-01T09:00:00Z');
  assert.equal(formatCooldownRemaining(baseMs, baseMs, 'en'), 'Ready now');
  assert.equal(formatCooldownRemaining(baseMs, baseMs, 'zh'), '现在可浇水');
  assert.equal(formatCooldownRemaining(baseMs + 20_000, baseMs, 'en'), 'under 1 min');
  assert.equal(formatCooldownRemaining(baseMs + 20_000, baseMs, 'zh'), '不足 1 分钟');
  assert.equal(formatCooldownRemaining(baseMs + 95 * 60_000, baseMs, 'en'), '1 hour, 35 minutes');
  assert.equal(formatCooldownRemaining(baseMs + 95 * 60_000, baseMs, 'zh'), '1小时35分钟');

  // Verify zero-dependency fallback when Intl.DurationFormat is unavailable
  const prevDurationFormat = globalThis.Intl.DurationFormat;
  try {
    globalThis.Intl.DurationFormat = undefined;
    assert.equal(formatCooldownRemaining(baseMs + 95 * 60_000, baseMs, 'en'), '1 hr 35 min');
    assert.equal(formatCooldownRemaining(baseMs + 120 * 60_000, baseMs, 'en'), '2 hr');
    assert.equal(formatCooldownRemaining(baseMs + 15 * 60_000, baseMs, 'en'), '15 min');
    assert.equal(formatCooldownRemaining(baseMs + 95 * 60_000, baseMs, 'zh'), '1小时35分钟');
  } finally {
    globalThis.Intl.DurationFormat = prevDurationFormat;
  }

  // Storage userSettings.language defaults and sanitization
  assert.equal(DEFAULT_USER_SETTINGS.language, 'auto');
  assert.equal(sanitizeUserSettings({ language: 'en' }).language, 'en');
  assert.equal(sanitizeUserSettings({ language: 'zh' }).language, 'zh');
  assert.equal(sanitizeUserSettings({ language: 'auto' }).language, 'auto');
  assert.equal(sanitizeUserSettings({ language: 'fr-FR' }).language, 'auto');
  assert.equal(sanitizeUserSettings({ language: null }).language, 'auto');

  const storageArea = createMemoryStorageArea();
  await saveSeedProfile(
    { vision: 'Ship CLI MVP', dailyLever: 'Write 15 lines', antiVision: 'Doomscrolling' },
    { storageArea, now: baseMs },
  );
  await updateUserSettings({ language: 'en' }, { storageArea });
  const enArchive = await archiveActiveSeedAndReset('', { storageArea, now: baseMs + 1000, locale: 'en' });
  assert.equal(enArchive.archivedSeed.reason, 'Kindly let go');
  assert.equal(enArchive.archivedSeeds[0].reason, 'Kindly let go');

  await saveSeedProfile(
    { vision: '写完工具脚本', dailyLever: '写 10 行代码', antiVision: '刷手机' },
    { storageArea, now: baseMs + 2000 },
  );
  const zhArchive = await archiveActiveSeedAndReset('', { storageArea, now: baseMs + 3000, locale: 'zh' });
  assert.equal(zhArchive.archivedSeed.reason, '已诚实放下');
  assert.equal(zhArchive.archivedSeeds.at(-1).reason, '已诚实放下');
});

test('engine/matcher.js localizes lever suggestions, pruning summaries, and daily/pruning notes in en and zh', () => {
  const smallerEn = suggestSmallerLever('Read 30 pages of documentation', 'en');
  assert.ok(smallerEn.length > 0);
  assert.equal(/[\u4E00-\u9FFF]/.test(smallerEn), false, `Expected English lever suggestion, got ${smallerEn}`);

  const smallerZh = suggestSmallerLever('每天读 30 页书', 'zh');
  assert.match(smallerZh, /[\u4E00-\u9FFF]/);

  const todayDate = '2026-05-03';
  const avoidLogs = [
    { date: '2026-05-01', state: 'avoid' },
    { date: '2026-05-01', state: 'drift' },
    { date: '2026-05-01', state: 'avoid' },
    { date: '2026-05-02', state: 'drift' },
    { date: '2026-05-02', state: 'avoid' },
    { date: '2026-05-02', state: 'drift' },
    { date: '2026-05-03', state: 'avoid' },
    { date: '2026-05-03', state: 'drift' },
    { date: '2026-05-03', state: 'avoid' },
  ];

  const pruneEn = evaluatePruningNeed({
    checkInLogs: avoidLogs,
    dailyNotes: {},
    memoryDigest: {},
    todayDate,
    locale: 'en',
  });
  assert.equal(pruneEn.shouldPrune, true);
  assert.equal(pruneEn.triggerId, 'avoidance_streak');
  assert.equal(/[\u4E00-\u9FFF]/.test(pruneEn.reasonSummary), false);

  const pruneZh = evaluatePruningNeed({
    checkInLogs: avoidLogs,
    dailyNotes: {},
    memoryDigest: {},
    todayDate,
    locale: 'zh',
  });
  assert.equal(pruneZh.shouldPrune, true);
  assert.equal(pruneZh.triggerId, 'avoidance_streak');
  assert.match(pruneZh.reasonSummary, /[\u4E00-\u9FFF]/);

  const seedEn = {
    vision: 'Publish an essay',
    dailyLever: 'Draft 3 bullet points',
    antiVision: 'Open ten tabs when tired',
    voicePack: 'desk-buddy',
  };
  const enNote = buildLocalDailyNote({
    seedProfile: seedEn,
    checkInLogs: [{ date: todayDate, state: 'progress', note: 'Outlined intro' }],
    dailyNotes: {},
    memoryDigest: {},
    todayDate,
    dayNumber: 1,
    locale: 'en',
  });
  assert.equal(/[\u4E00-\u9FFF]/.test(enNote.noteRecord.aphorism), false);
  assert.equal(/[\u4E00-\u9FFF]/.test(enNote.noteRecord.reflection), false);
  assert.equal(/[\u4E00-\u9FFF]/.test(enNote.noteRecord.microPatch), false);
  assert.equal(enNote.noteRecord.isPruningNote, false);

  const enPruneNote = buildLocalDailyNote({
    seedProfile: seedEn,
    checkInLogs: avoidLogs,
    dailyNotes: {},
    memoryDigest: {},
    todayDate,
    dayNumber: 3,
    globalScope: { navigator: { language: 'en-US' } },
  });
  assert.equal(enPruneNote.noteRecord.isPruningNote, true);
  assert.equal(/[\u4E00-\u9FFF]/.test(enPruneNote.noteRecord.reflection), false);
  assert.equal(typeof enPruneNote.noteRecord.shrinkHint, 'string');
});

test('engine/ai-bridge.js handles bilingual LanguageModel languages, English 3-day semantic friction, length budgets, and session isolation', async () => {
  assert.notEqual(getSessionCacheKey('desk-buddy', 'en'), getSessionCacheKey('desk-buddy', 'zh'));

  // Chrome LanguageModel expects [lang] in availability and download create()
  const availabilityCalls = [];
  const createCalls = [];
  const mockGlobal = {
    LanguageModel: {
      async availability(opts) {
        availabilityCalls.push(opts);
        return 'available';
      },
      async create(opts) {
        createCalls.push(opts);
        return { clone: async () => ({ prompt: async () => '{}', destroy() {} }), destroy() {} };
      },
    },
  };
  assert.equal(await checkChromeAIAvailability(mockGlobal, 'en'), 'available');
  assert.equal(await checkChromeAIAvailability(mockGlobal, 'zh'), 'available');
  assert.deepEqual(availabilityCalls[0].expectedInputs[0].languages, ['en']);
  assert.deepEqual(availabilityCalls[1].expectedInputs[0].languages, ['zh']);

  await downloadChromeAIModel({ globalScope: mockGlobal, locale: 'en' });
  await downloadChromeAIModel({ globalScope: mockGlobal, locale: 'zh' });
  assert.deepEqual(createCalls[0].expectedOutputs[0].languages, ['en']);
  assert.deepEqual(createCalls[1].expectedOutputs[0].languages, ['zh']);

  // System & user prompt localization
  const sysEn = buildSystemPrompt(DESK_BUDDY_PACK_EN, 'en');
  const sysZh = buildSystemPrompt(DESK_BUDDY_PACK, 'zh');
  assert.match(sysEn, /The Five Nevers/);
  assert.match(sysEn, /English aphorism/);
  assert.match(sysZh, /五不原则/);
  assert.match(sysZh, /中文歇后语/);

  assert.equal(resolveYesterdayPatchStatus({}, [], '2026-05-02', 'en'), 'No prior micro-patch record yet');
  assert.equal(resolveYesterdayPatchStatus({}, [], '2026-05-02', 'zh'), '暂无昨日微补丁记录');

  const userPromptEn = buildUserPrompt({
    seedProfile: { vision: 'Ship CLI', dailyLever: 'Write 5 lines', antiVision: 'Feed loop' },
    todayPrimaryLogs: [{ slot: 'morning', state: 'progress', note: 'Started file' }],
    todayAllLogs: [{ slot: 'morning', state: 'progress', note: 'Started file' }],
    yesterdayNote: { microPatch: 'Write 3 lines', patchAccepted: 'accepted' },
    memoryDigest: {},
    matchedCard: DESK_BUDDY_PACK_EN.dailyCards.steady_growth[0],
    pruningEval: { needed: false },
    voicePack: DESK_BUDDY_PACK_EN,
    locale: 'en',
  });
  assert.match(userPromptEn, /Wish:/);
  assert.match(userPromptEn, /Minimum daily step:/);
  assert.match(userPromptEn, /Regular Daily Patch Note\./);

  // English semantic friction detection: cluster cues AND secondary recurring word across 3 active days
  const enClusterLogs = [
    { date: '2026-05-01', state: 'steady', note: 'Too overwhelmed before opening editor' },
    { date: '2026-05-02', state: 'steady', note: 'Felt completely stuck and blocked at the keyboard' },
  ];
  const enClusterHit = detectSemanticFrictionFromNotes(enClusterLogs, '2026-05-03', 'en');
  assert.equal(enClusterHit.detected, true);
  assert.ok(enClusterHit.frictionCue?.length > 0);
  assert.equal(/[\u4E00-\u9FFF]/.test(enClusterHit.frictionCue), false);

  // Non-cluster recurring English word requires >= 3 active days (2 days does NOT trigger)
  const twoDayRepeat = [
    { date: '2026-05-01', state: 'steady', note: 'Dodged formatting invoices before noon' },
    { date: '2026-05-02', state: 'drift', note: 'Put off sorting invoices after lunch' },
  ];
  assert.equal(detectSemanticFrictionFromNotes(twoDayRepeat, '2026-05-03', 'en').detected, false);

  const threeDayRepeat = [
    ...twoDayRepeat,
    { date: '2026-05-03', state: 'avoid', note: 'Closed spreadsheet with pending invoices' },
  ];
  const enWordHit = detectSemanticFrictionFromNotes(threeDayRepeat, '2026-05-03', 'en');
  assert.equal(enWordHit.detected, true);
  assert.match(enWordHit.frictionCue, /invoices/i);
  assert.equal(/[\u4E00-\u9FFF]/.test(enWordHit.frictionCue), false);

  const enCalmLogs = [
    { date: '2026-05-01', state: 'progress', note: 'Shipped invoices helper cleanly' },
    { date: '2026-05-02', state: 'progress', note: 'Reviewed invoices tests calmly' },
    { date: '2026-05-03', state: 'recharge', note: 'Paused invoices work to rest' },
  ];
  assert.equal(detectSemanticFrictionFromNotes(enCalmLogs, '2026-05-03', 'en').detected, false);

  // Locale-specific length budgets on validateAndSanitizeAIOutput
  const longText = 'word '.repeat(70).trim();
  const zhTrimmed = validateAndSanitizeAIOutput(
    {
      aphorism: longText,
      subNote: longText,
      reflection: longText,
      microPatch: longText,
      rollingSummaryUpdate: longText,
    },
    false,
    'zh',
  );
  const enTrimmed = validateAndSanitizeAIOutput(
    {
      aphorism: longText,
      subNote: longText,
      reflection: longText,
      microPatch: longText,
      rollingSummaryUpdate: longText,
    },
    false,
    'en',
  );
  assert.ok(zhTrimmed.aphorism.length <= 64);
  assert.ok(enTrimmed.aphorism.length <= 110);
  assert.ok(enTrimmed.reflection.length > zhTrimmed.reflection.length);
  assert.ok(enTrimmed.reflection.length <= 340);

  // If caller passes a mismatched-locale cached baseSession, generateDailyPatchNote safely rebuilds/falls back without throwing
  const promptCalls = [];
  const clonedSession = {
    async prompt(text) {
      promptCalls.push(text);
      return JSON.stringify({
        aphorism: 'Small step holds steady.',
        subNote: 'Clean trace today.',
        reflection: 'You opened the file despite low energy and logged three calm check-ins.',
        microPatch: 'Write three rough lines after coffee tomorrow.',
        rollingSummaryUpdate: 'Steady progress on small script.',
      });
    },
    destroy() {},
  };
  const enBaseSession = {
    __lpLocale: 'en',
    async clone() {
      return clonedSession;
    },
  };
  const generatedEn = await generateDailyPatchNote({
    seedProfile: { vision: 'Ship CLI', dailyLever: 'Write 5 lines', antiVision: 'Scrolling' },
    checkInLogs: [{ date: '2026-05-03', state: 'progress', note: 'Started draft' }],
    dailyNotes: {},
    memoryDigest: {},
    todayDate: '2026-05-03',
    dayNumber: 1,
    userSettings: { aiProvider: 'chrome-builtin', language: 'en' },
    baseSession: enBaseSession,
    locale: 'en',
  });
  assert.equal(generatedEn.noteRecord.sourceMode, 'chrome-ai');
  assert.equal(generatedEn.noteRecord.aphorism, 'Small step holds steady.');
  assert.equal(promptCalls.length, 1);
  assert.match(promptCalls[0], /Regular Daily Patch Note\./);
});

test('background/service-worker.js dispatches English and Chinese alarm notifications according to resolved locale', async () => {
  const storageArea = createMemoryStorageArea();
  const baseMs = Date.parse('2026-05-01T09:30:00Z');
  await saveSeedProfile(
    { vision: 'Ship portfolio page', dailyLever: 'Write 1 paragraph', antiVision: 'Tab overload' },
    { storageArea, now: baseMs },
  );

  const notifications = [];
  const makeChrome = (uiLang) => ({
    i18n: { getUILanguage: () => uiLang },
    alarms: { async create() {}, async clear() {} },
    action: { async setBadgeText() {}, async setBadgeBackgroundColor() {} },
    notifications: {
      async create(id, opts) {
        notifications.push({ id, opts });
        return id;
      },
    },
  });

  // Auto + en-US UI language -> English nudge
  await updateUserSettings({ language: 'auto', enableNotifications: true }, { storageArea });
  await handleAlarmEvent(
    { name: ALARM_NAMES.FIRST_NUDGE },
    { chromeApi: makeChrome('en-US'), storageArea, now: baseMs },
  );
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].opts.title, DESK_BUDDY_PACK_EN.nudgeNotifications.firstWater.title);
  assert.equal(/[\u4E00-\u9FFF]/.test(notifications[0].opts.message), false);

  // Explicit userSettings.language: 'zh' overrides en-US browser language
  await updateUserSettings({ language: 'zh', enableNotifications: true }, { storageArea });
  await handleAlarmEvent(
    { name: ALARM_NAMES.COOLDOWN_READY },
    { chromeApi: makeChrome('en-US'), storageArea, now: baseMs },
  );
  assert.equal(notifications.length, 2);
  assert.equal(notifications[1].opts.title, DESK_BUDDY_PACK.nudgeNotifications.cooldownReady.title);
  assert.match(notifications[1].opts.message, /[\u4E00-\u9FFF]/);

  // Explicit userSettings.language: 'en' overrides zh-CN browser language
  await updateUserSettings({ language: 'en', enableNotifications: true }, { storageArea });
  await handleAlarmEvent(
    { name: ALARM_NAMES.COOLDOWN_READY },
    { chromeApi: makeChrome('zh-CN'), storageArea, now: baseMs },
  );
  assert.equal(notifications.length, 3);
  assert.equal(notifications[2].opts.title, DESK_BUDDY_PACK_EN.nudgeNotifications.cooldownReady.title);
  assert.equal(/[\u4E00-\u9FFF]/.test(notifications[2].opts.message), false);
});
