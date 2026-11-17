import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildDailyNoteSchema,
  checkChromeAIAvailability,
  detectSemanticFrictionFromNotes,
  downloadChromeAIModel,
  generateDailyPatchNote,
  warmUpChromeAISession,
} from '../engine/ai-bridge.js';
import { getVoicePack } from '../data/voice-packs/index.js';

function assertNoMaxLength(node, path = 'root') {
  assert.equal(typeof node, 'object');
  assert.notEqual(node, null);
  assert.equal(
    Object.prototype.hasOwnProperty.call(node, 'maxLength'),
    false,
    `Schema at ${path} must NOT contain maxLength`
  );
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === 'object') {
      assertNoMaxLength(v, `${path}.${k}`);
    }
  }
}

const SAMPLE_SEED = {
  seedId: 'seed-1',
  createdAt: Date.now() - 86400000 * 5,
  vision: '把搁置很久的个人项目做出一个能跑的小原型',
  dailyLever: '每天打开工程文件推进 1 个小函数或草图',
  antiVision: '一遇到难度就切去刷视频',
  voicePack: 'desk-buddy',
  difficultyMode: 'mirror',
  patchHistory: [],
};

const TODAY = '2026-05-10';

const THREE_LOGS_TODAY = [
  { id: '1', date: TODAY, timestamp: 1, slot: 'morning', state: 'progress', note: '敲了 10 行接口' },
  { id: '2', date: TODAY, timestamp: 2, slot: 'midday', state: 'firefighting', note: '帮同事修了个部署' },
  { id: '3', date: TODAY, timestamp: 3, slot: 'afternoon', state: 'progress', note: '写完测试' },
];

test('buildDailyNoteSchema returns valid JSON schema without maxLength', () => {
  const normalSchema = buildDailyNoteSchema(false);
  assert.equal(normalSchema.type, 'object');
  assert.deepEqual(normalSchema.required, [
    'aphorism',
    'subNote',
    'reflection',
    'microPatch',
    'rollingSummaryUpdate',
  ]);
  assert.equal('shrinkSuggestion' in normalSchema.properties, false);
  assertNoMaxLength(normalSchema);

  const pruningSchema = buildDailyNoteSchema(true);
  assert.equal(pruningSchema.type, 'object');
  assert.equal(pruningSchema.required.includes('shrinkSuggestion'), true);
  assert.equal(pruningSchema.properties.shrinkSuggestion.type, 'string');
  assertNoMaxLength(pruningSchema);
});

test('checkChromeAIAvailability inspects LanguageModel cleanly without legacy APIs', async () => {
  assert.equal(await checkChromeAIAvailability({}), 'unavailable');

  let receivedOptions = null;
  const mockGlobal = {
    LanguageModel: {
      async availability(opts) {
        receivedOptions = opts;
        return 'available';
      },
    },
  };
  assert.equal(await checkChromeAIAvailability(mockGlobal), 'available');
  assert.deepEqual(receivedOptions, {
    expectedInputs: [{ type: 'text', languages: ['en'] }],
    expectedOutputs: [{ type: 'text', languages: ['en'] }],
  });

  const zhGlobal = {
    navigator: { language: 'zh-CN' },
    LanguageModel: mockGlobal.LanguageModel,
  };
  assert.equal(await checkChromeAIAvailability(zhGlobal), 'available');
  assert.deepEqual(receivedOptions, {
    expectedInputs: [{ type: 'text', languages: ['zh'] }],
    expectedOutputs: [{ type: 'text', languages: ['zh'] }],
  });

  assert.equal(await checkChromeAIAvailability(mockGlobal, 'zh'), 'available');
  assert.deepEqual(receivedOptions, {
    expectedInputs: [{ type: 'text', languages: ['zh'] }],
    expectedOutputs: [{ type: 'text', languages: ['zh'] }],
  });

  assert.equal(
    await checkChromeAIAvailability({
      LanguageModel: { availability: async () => 'downloadable' },
    }),
    'downloadable'
  );
  assert.equal(
    await checkChromeAIAvailability({
      LanguageModel: { availability: async () => { throw new Error('boom'); } },
    }),
    'unavailable'
  );
});

test('downloadChromeAIModel forwards downloadprogress and warmUpChromeAISession skips auto-download', async () => {
  let createCalls = 0;
  const downloadableGlobal = {
    LanguageModel: {
      async availability() {
        return 'downloadable';
      },
      async create() {
        createCalls += 1;
        return {};
      },
    },
  };

  // warmUpChromeAISession must NEVER call create when status is 'downloadable'
  const skipped = await warmUpChromeAISession('desk-buddy', downloadableGlobal);
  assert.equal(skipped, null);
  assert.equal(createCalls, 0);

  // Explicit user-gesture downloadChromeAIModel triggers create with monitor
  const progressEvents = [];
  const fakeSession = { clone: async () => ({}), destroy() {} };
  const downloadGlobal = {
    LanguageModel: {
      async create(opts) {
        const listeners = {};
        opts.monitor({
          addEventListener(name, cb) {
            listeners[name] = cb;
          },
        });
        listeners.downloadprogress?.({ loaded: 0.45 });
        listeners.downloadprogress?.({ loaded: 50, total: 100 });
        listeners.downloadprogress?.({ loaded: 1 });
        return fakeSession;
      },
    },
  };

  const session = await downloadChromeAIModel({
    onProgress: (p) => progressEvents.push(p),
    globalScope: downloadGlobal,
  });
  assert.equal(session, fakeSession);
  assert.deepEqual(progressEvents, [0.45, 0.5, 1]);

  // warmUpChromeAISession succeeds when available and embeds Five Nevers in system prompt
  let capturedInitPrompts = null;
  const availableGlobal = {
    LanguageModel: {
      async availability() {
        return 'available';
      },
      async create(opts) {
        capturedInitPrompts = opts.initialPrompts;
        return fakeSession;
      },
    },
  };
  const warmedEn = await warmUpChromeAISession('desk-buddy', availableGlobal);
  assert.equal(warmedEn, fakeSession);
  assert.equal(capturedInitPrompts[0].role, 'system');
  assert.match(capturedInitPrompts[0].content, /The Five Nevers/);
  assert.match(capturedInitPrompts[0].content, /Never preach or judge/);

  const warmedZh = await warmUpChromeAISession(
    'desk-buddy',
    { ...availableGlobal, navigator: { language: 'zh-CN' } },
  );
  assert.equal(warmedZh, fakeSession);
  assert.equal(capturedInitPrompts[0].role, 'system');
  assert.match(capturedInitPrompts[0].content, /五不原则/);
  assert.match(capturedInitPrompts[0].content, /不说教不评判/);
});

test('detectSemanticFrictionFromNotes catches recurring friction within 5 days and ignores stale/positive notes', () => {
  const noFriction = detectSemanticFrictionFromNotes(
    [
      { date: '2026-05-01', state: 'avoid', note: '太累了没法开始' }, // > 5 days ago
      { date: '2026-05-09', state: 'avoid', note: '太累了没法开始' },
      { date: TODAY, state: 'progress', note: '今天睡饱了写得很顺' },
    ],
    TODAY
  );
  assert.equal(noFriction.detected, false);

  const fatigueFriction = detectSemanticFrictionFromNotes(
    [
      { date: '2026-05-07', state: 'avoid', note: '下班太累了完全没法开始' },
      { date: '2026-05-09', state: 'drift', note: '晚上又太累了，只能刷手机' },
    ],
    TODAY
  );
  assert.equal(fatigueFriction.detected, true);
  assert.ok(fatigueFriction.frictionCue);

  const perfectionFriction = detectSemanticFrictionFromNotes(
    [
      { date: '2026-05-08', state: 'avoid', note: '总觉得写出来很蠢' },
      { date: TODAY, state: 'avoid', note: '怕写得差不敢打开文件' },
    ],
    TODAY
  );
  assert.equal(perfectionFriction.detected, true);
});

test('generateDailyPatchNote returns local card cleanly when aiProvider is off', async () => {
  const voicePack = getVoicePack('desk-buddy');
  const res = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 1, lastActiveDate: TODAY, recentCardIds: [] },
    userSettings: { aiProvider: 'off' },
    todayDate: TODAY,
    voicePack,
  });

  assert.equal(res.noteRecord.sourceMode, 'local');
  assert.equal(res.noteRecord.date, TODAY);
  assert.equal(res.noteRecord.archetypeId, 'steady_growth');
  assert.equal(res.rollingSummaryUpdate, null);
  assert.ok(res.noteRecord.aphorism.length > 0);
});

test('generateDailyPatchNote with chrome-builtin clones session, soft-truncates summary, and ALWAYS destroys taskSession', async () => {
  let destroyCount = 0;
  let capturedPromptOpts = null;
  const longSummary = '用户最近总是在下午被临时会议切碎精力，但早上前30分钟如果能先打开工程文件，就能稳稳推进核心原型。'.repeat(3);

  const mockBaseSession = {
    async clone() {
      return {
        async prompt(_prompt, opts) {
          capturedPromptOpts = opts;
          return JSON.stringify({
            aphorism: '铁杵磨成针 —— 今天至少开了个锋',
            subNote: '顶着下午救火还能留出一截给心愿，算很稳了',
            reflection: '白天在工位旁看你切去修部署的时候我捏了把汗，还好下午你把线头接回来了。',
            microPatch: '明早开聊天软件前先把工程文件窗口摆到最前面，约 2 分钟。',
            rollingSummaryUpdate: longSummary,
          });
        },
        destroy() {
          destroyCount += 1;
        },
      };
    },
  };

  const res = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 3, lastActiveDate: TODAY, recentCardIds: ['db-sg-01'] },
    userSettings: { aiProvider: 'chrome-builtin' },
    todayDate: TODAY,
    baseSession: mockBaseSession,
  });

  assert.equal(destroyCount, 1);
  assert.equal(res.noteRecord.sourceMode, 'chrome-ai');
  assert.equal(res.noteRecord.isPruningNote, false);
  assert.ok(capturedPromptOpts.signal instanceof AbortSignal);
  assertNoMaxLength(capturedPromptOpts.responseConstraint);
  assert.ok(res.rollingSummaryUpdate.length <= 120);
  assert.ok(res.rollingSummaryUpdate.endsWith('…'));

  // Failure path: prompt throws -> destroy STILL called & silent fallback to local
  let throwDestroyCount = 0;
  const failingBaseSession = {
    async clone() {
      return {
        async prompt() {
          throw new Error('On-device model OOM');
        },
        destroy() {
          throwDestroyCount += 1;
        },
      };
    },
  };

  const fallbackRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 3, lastActiveDate: TODAY, recentCardIds: [] },
    userSettings: { aiProvider: 'chrome-builtin' },
    todayDate: TODAY,
    baseSession: failingBaseSession,
  });

  assert.equal(throwDestroyCount, 1);
  assert.equal(fallbackRes.noteRecord.sourceMode, 'local');
  assert.ok(fallbackRes.noteRecord.aphorism.length > 0);
});

test('generateDailyPatchNote silently falls back to local on timeout, malformed JSON, or missing fields', async () => {
  // 1. Malformed JSON from Chrome AI
  let malformedDestroyCount = 0;
  const malformedSession = {
    async clone() {
      return {
        async prompt() {
          return '{broken json...';
        },
        destroy() {
          malformedDestroyCount += 1;
        },
      };
    },
  };
  const malformedRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 2, lastActiveDate: TODAY, recentCardIds: [] },
    userSettings: { aiProvider: 'chrome-builtin' },
    todayDate: TODAY,
    baseSession: malformedSession,
  });
  assert.equal(malformedDestroyCount, 1);
  assert.equal(malformedRes.noteRecord.sourceMode, 'local');

  // 2. Missing required field from Chrome AI
  const incompleteSession = {
    async clone() {
      return {
        async prompt() {
          return JSON.stringify({
            aphorism: '只有签面',
            subNote: '没有微补丁',
            reflection: '缺字段',
            microPatch: '',
            rollingSummaryUpdate: '缺了微补丁',
          });
        },
        destroy() {},
      };
    },
  };
  const incompleteRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 2, lastActiveDate: TODAY, recentCardIds: [] },
    userSettings: { aiProvider: 'chrome-builtin' },
    todayDate: TODAY,
    baseSession: incompleteSession,
  });
  assert.equal(incompleteRes.noteRecord.sourceMode, 'local');

  // 3. Timeout abort on slow prompt
  let timeoutDestroyCount = 0;
  const slowSession = {
    async clone() {
      return {
        prompt(_p, { signal }) {
          return new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => {
              reject(signal.reason || new Error('Aborted'));
            });
          });
        },
        destroy() {
          timeoutDestroyCount += 1;
        },
      };
    },
  };
  const timeoutRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 2, lastActiveDate: TODAY, recentCardIds: [] },
    userSettings: { aiProvider: 'chrome-builtin' },
    todayDate: TODAY,
    baseSession: slowSession,
    timeoutMs: 20,
  });
  assert.equal(timeoutDestroyCount, 1);
  assert.equal(timeoutRes.noteRecord.sourceMode, 'local');
});

test('generateDailyPatchNote supports BYOK openai-compatible fetch and falls back on HTTP/network errors', async () => {
  let capturedUrl = '';
  let capturedInit = null;

  const mockFetchOk = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          choices: [
            {
              message: {
                content: [
                  '```json',
                  JSON.stringify({
                    aphorism: '顺藤摸瓜 —— 终于把线头摸出来了',
                    subNote: '哪怕节奏零碎，手里也留住了实在推进',
                    reflection: '我在标签栏旁看着你今天把原型又往前挪了一小段，挺稳的。',
                    microPatch: '明早先花 3 分钟跑一遍今天的草图函数，约 3 分钟。',
                    rollingSummaryUpdate: '早间和下午切换间歇能抓回小步推进。',
                  }),
                  '```',
                ].join('\n'),
              },
            },
          ],
        };
      },
    };
  };

  const okRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 4, lastActiveDate: TODAY, recentCardIds: [] },
    userSettings: {
      aiProvider: 'openai-compatible',
      llmConfig: {
        endpoint: 'https://api.example.com/v1/chat/completions',
        model: 'deepseek-chat',
        apiKey: 'sk-test-123',
      },
    },
    todayDate: TODAY,
    fetchImpl: mockFetchOk,
  });

  assert.equal(capturedUrl, 'https://api.example.com/v1/chat/completions');
  assert.equal(capturedInit.method, 'POST');
  assert.equal(capturedInit.headers.Authorization, 'Bearer sk-test-123');
  assert.ok(capturedInit.signal instanceof AbortSignal);
  assert.equal(okRes.noteRecord.sourceMode, 'byok-llm');
  assert.equal(okRes.rollingSummaryUpdate, '早间和下午切换间歇能抓回小步推进。');

  // HTTP 502 fallback
  const errRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: THREE_LOGS_TODAY,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 4, lastActiveDate: TODAY, recentCardIds: [] },
    userSettings: {
      aiProvider: 'openai-compatible',
      llmConfig: {
        endpoint: 'https://api.example.com/v1/chat/completions',
        model: 'deepseek-chat',
        apiKey: 'sk-test-123',
      },
    },
    todayDate: TODAY,
    fetchImpl: async () => ({ ok: false, status: 502 }),
  });
  assert.equal(errRes.noteRecord.sourceMode, 'local');
});

test('generateDailyPatchNote triggers Rule 4 semantic pruning when lock allows and respects 5-day lock', async () => {
  const semanticLogs = [
    { id: 'a', date: '2026-05-08', timestamp: 1, slot: 'evening', state: 'avoid', note: '今天太累了没法开始' },
    { id: 'b', date: TODAY, timestamp: 2, slot: 'morning', state: 'progress', note: '勉强看了一眼' },
    { id: 'c', date: TODAY, timestamp: 3, slot: 'midday', state: 'progress', note: '继续推进' },
    { id: 'd', date: TODAY, timestamp: 4, slot: 'afternoon', state: 'drift', note: '还是太累了动不了' },
  ];

  const pruningSession = {
    async clone() {
      return {
        async prompt(_p, opts) {
          assert.equal(opts.responseConstraint.required.includes('shrinkSuggestion'), true);
          return JSON.stringify({
            aphorism: '穿小鞋走远路 —— 精力不够时步子要缩',
            subNote: '反复喊累的时候，别硬扛旧门槛',
            reflection: '这几天备注里反复提到太累了，不如把每天的小步再剪轻一点。',
            microPatch: '只打开工程文件看一眼注释就合上，约 2 分钟。',
            rollingSummaryUpdate: '连续在疲惫状态下挣扎启动，需要把单日动作缩至 2 分钟。',
            shrinkSuggestion: '每天只打开文件写 1 行注释即可',
          });
        },
        destroy() {},
      };
    },
  };

  // Allowed: lastPruningDate is 6 days ago
  const pruningRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: semanticLogs,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 6, lastActiveDate: TODAY, lastPruningDate: '2026-05-04', recentCardIds: [] },
    userSettings: { aiProvider: 'chrome-builtin' },
    todayDate: TODAY,
    baseSession: pruningSession,
  });

  assert.equal(pruningRes.noteRecord.sourceMode, 'chrome-ai');
  assert.equal(pruningRes.noteRecord.isPruningNote, true);
  assert.equal(pruningRes.noteRecord.archetypeId, 'semantic_friction');
  assert.equal(pruningRes.noteRecord.shrinkSuggestion, '每天只打开文件写 1 行注释即可');

  // Blocked by 5-day lock: lastPruningDate is 3 days ago
  const normalSession = {
    async clone() {
      return {
        async prompt(_p, opts) {
          assert.equal(opts.responseConstraint.required.includes('shrinkSuggestion'), false);
          return JSON.stringify({
            aphorism: '稳步前行 —— 今日无修枝',
            subNote: '还在修枝冷却期内',
            reflection: '按常规节奏推进。',
            microPatch: '明早先写 3 行代码，约 3 分钟。',
            rollingSummaryUpdate: '近期按常规节奏运行。',
          });
        },
        destroy() {},
      };
    },
  };

  const lockedRes = await generateDailyPatchNote({
    seedProfile: SAMPLE_SEED,
    checkInLogs: semanticLogs,
    dailyNotes: {},
    memoryDigest: { totalActiveDays: 6, lastActiveDate: TODAY, lastPruningDate: '2026-05-07', recentCardIds: [] },
    userSettings: { aiProvider: 'chrome-builtin' },
    todayDate: TODAY,
    baseSession: normalSession,
  });

  assert.equal(lockedRes.noteRecord.isPruningNote, false);
});
