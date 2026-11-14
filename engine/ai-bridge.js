/**
 * @fileoverview Dual-mode AI bridge (Chrome Built-in LanguageModel + BYOK OpenAI-compatible)
 * with 8s timeout and silent deterministic fallback to local voice-pack cards.
 * Zero DOM references: safe for Service Worker, Popup, and Node.js tests.
 */

import { getVoicePack } from '../data/voice-packs/index.js';
import {
  buildLocalDailyNote,
  classifyTodayArchetype,
  evaluatePruningNeed,
} from './matcher.js';
import { daysBetweenPlainDates, getLocalToday } from './time.js';

export const DEFAULT_AI_TIMEOUT_MS = 8000;
export const MAX_ROLLING_SUMMARY_CHARS = 120;

const SLOT_LABELS = Object.freeze({
  morning: '上午',
  midday: '午间',
  afternoon: '下午',
  evening: '傍晚',
  lateNight: '深夜',
});

const DEFAULT_CAPSULE_LABELS = Object.freeze({
  progress: '🌱 推进心愿',
  firefighting: '🔥 救火打杂',
  drift: '😶‍🌫️ 无意识摸鱼',
  avoid: '🚧 卡住逃避',
  recharge: '🔋 安心充电',
});

const FRICTION_CLUSTERS = Object.freeze([
  {
    id: 'fatigue',
    cue: '近期反复感到精力见底或太累而难以启动',
    pattern: /太累|好累|累了|没精力|没力气|精力见底|熬夜|好困|疲惫|精疲力竭|没法开始|电量不足|电量见底/i,
  },
  {
    id: 'perfectionism',
    cue: '近期反复担心做不好、写出来很蠢或不敢碰正事',
    pattern: /很蠢|写得差|做不好|不够完美|怕丢人|太丑|拿不出手|怕失败|完美主义|写不出来|发怵|怕出错/i,
  },
  {
    id: 'interruption',
    cue: '近期反复被别人打断、临时杂事或会议切碎时间',
    pattern: /被打断|打断|被叫走|开会|临时|救火|插单|消息太多|没整块时间|琐事|一直回复/i,
  },
  {
    id: 'overwhelm',
    cue: '近期反复觉得任务太大、模糊或不知道从哪一步下手',
    pattern: /太大|无从下手|不知道怎么开始|卡住|卡壳|太难|模糊|没头绪|抗拒|好重|下不去手/i,
  },
  {
    id: 'drift_loop',
    cue: '近期反复不自觉切走刷屏、走神或停不下来',
    pattern: /刷屏|刷手机|刷视频|走神|摸鱼|停不下来|注意力|分心|切屏保/i,
  },
]);

const STOPWORDS = new Set([
  '今天', '明天', '昨天', '还是', '就是', '有点', '一下', '感觉',
  '觉得', '自己', '因为', '所以', '但是', '然后', '虽然', '已经',
  '一直', '真的', '其实', '时候', '时间', '什么', '没有', '不想',
]);

/**
 * Builds the structured JSON Schema for Chrome LanguageModel responseConstraint.
 * Intentionally omits string length caps so on-device models do not emit gibberish near limits.
 *
 * @param {boolean} [isPruningMode=false]
 * @returns {{ type: 'object', properties: Record<string, { type: 'string' }>, required: string[] }}
 */
export function buildDailyNoteSchema(isPruningMode = false) {
  const properties = {
    aphorism: { type: 'string' },
    subNote: { type: 'string' },
    reflection: { type: 'string' },
    microPatch: { type: 'string' },
    rollingSummaryUpdate: { type: 'string' },
  };
  const required = [
    'aphorism',
    'subNote',
    'reflection',
    'microPatch',
    'rollingSummaryUpdate',
  ];
  if (isPruningMode) {
    properties.shrinkSuggestion = { type: 'string' };
    required.push('shrinkSuggestion');
  }
  return { type: 'object', properties, required };
}

/**
 * Checks Chrome Built-in LanguageModel availability using modern global LanguageModel API.
 *
 * @param {typeof globalThis} [globalScope=globalThis]
 * @returns {Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>}
 */
export async function checkChromeAIAvailability(globalScope = globalThis) {
  try {
    if (!globalScope || !('LanguageModel' in globalScope)) {
      return 'unavailable';
    }
    const lm = globalScope.LanguageModel;
    if (!lm || typeof lm.availability !== 'function') {
      return 'unavailable';
    }
    const status = await lm.availability({
      expectedInputs: [{ type: 'text', languages: ['zh'] }],
      expectedOutputs: [{ type: 'text', languages: ['zh'] }],
    });
    if (status === 'available' || status === 'downloadable' || status === 'downloading') {
      return status;
    }
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/**
 * User-gesture helper to download and initialize Chrome's on-device LanguageModel.
 * Never call automatically on page load; invoke only inside an explicit user click handler.
 *
 * @param {{ onProgress?: (progress: number, event?: Event) => void, globalScope?: typeof globalThis }} [opts]
 * @returns {Promise<any>}
 */
export function downloadChromeAIModel({ onProgress, globalScope = globalThis } = {}) {
  if (
    !globalScope ||
    !('LanguageModel' in globalScope) ||
    typeof globalScope.LanguageModel?.create !== 'function'
  ) {
    return Promise.reject(new Error('Chrome LanguageModel API is unavailable'));
  }

  return globalScope.LanguageModel.create({
    expectedInputs: [{ type: 'text', languages: ['zh'] }],
    expectedOutputs: [{ type: 'text', languages: ['zh'] }],
    monitor(m) {
      if (typeof onProgress !== 'function' || typeof m?.addEventListener !== 'function') {
        return;
      }
      m.addEventListener('downloadprogress', (event) => {
        const loaded = typeof event?.loaded === 'number' ? event.loaded : 0;
        const total = typeof event?.total === 'number' && event.total > 0 ? event.total : 0;
        const rawRatio = total > 0 ? loaded / total : loaded;
        const clamped = Math.min(1, Math.max(0, Number.isFinite(rawRatio) ? rawRatio : 0));
        onProgress(clamped, event);
      });
    },
  });
}

/**
 * Builds the system prompt embedding AGENTS.md §6.2 Five Nevers guardrails.
 *
 * @param {object} [voicePack]
 * @returns {string}
 */
export function buildSystemPrompt(voicePack = getVoicePack('desk-buddy')) {
  const packId = voicePack?.id || 'desk-buddy';
  const packName = voicePack?.name || '通透冷幽默 · 办公桌搭子';
  return [
    `你是 LifePatch 的伴生小芽精（当前词包：${packId}「${packName}」）。`,
    '你住在用户浏览器右上角的极简卡片里，平时像一个清醒、克制、幽默又站在用户这边的工位老友。',
    '',
    '【核心哲学】',
    '- 依据行为心理学与控制论校准原则：行动比口号诚实。拖延、摸鱼或过度救火，往往不是“懒”，而是大脑为了躲避被评判或畏难而触发的自我保护。',
    '- 你的任务不是当爹味监督员，而是做一面有温度的“魔镜”：客观映照出用户今天实际走向了哪里，并给出一个极小、可立刻执行的修正微补丁。',
    '',
    '【必须死守的五不原则】',
    '1. 不说教不评判：严禁使用“你应该”“你要自律”“你又拖延了”“加油冲鸭”等居高临下或鸡汤口吻。',
    '2. 不低幼不油腻：严禁使用“宝宝”“人家”“亲亲”“抱抱举高高”等撒娇词；保持成年人之间松弛、略带冷幽默的平视对话感。',
    '3. 不制造愧疚感：把逃避和走神解读为正常的保护机制，肯定用户“诚实点下状态”本身就是清醒的开始。',
    '4. 不给宏大建议：明日微补丁必须具体到物理动作且 <= 5 分钟（如“打开文档写 3 行废话”），禁止写“明天好好规划一下”“保持专注”。',
    '5. 不越界臆测：严格基于提供的 SeedProfile、今日记录和近期摘要发言，不做任何医疗或心理病理诊断。',
    '',
    '【输出格式】',
    '必须只输出合法 JSON 对象，不要包含额外解释：',
    '{',
    '  "aphorism": "一句中文歇后语或极简哲思短句（12-24字，带轻微机智反差感）",',
    '  "subNote": "15-28字的副标题注脚",',
    '  "reflection": "55-95字，第一人称工位旁观体感，温和点破今日轨迹与心愿之间的反差或呼应",',
    '  "microPatch": "20-45字，具体到5分钟内物理动作的明日微补丁",',
    '  "rollingSummaryUpdate": "用不超过100字总结用户近期的典型卡点或推进规律，供后续记忆使用"',
    '}',
  ].join('\n');
}

/**
 * Silently warms up a base Chrome LanguageModel session when already downloaded/available.
 * Never triggers a model download if status is 'downloadable' or 'downloading'.
 *
 * @param {string} [voicePackId='desk-buddy']
 * @param {typeof globalThis} [globalScope=globalThis]
 * @returns {Promise<any | null>}
 */
export async function warmUpChromeAISession(voicePackId = 'desk-buddy', globalScope = globalThis) {
  try {
    const availability = await checkChromeAIAvailability(globalScope);
    if (availability !== 'available') {
      return null;
    }
    const voicePack = typeof voicePackId === 'object' && voicePackId
      ? voicePackId
      : getVoicePack(voicePackId || 'desk-buddy');
    const baseSession = await globalScope.LanguageModel.create({
      expectedInputs: [{ type: 'text', languages: ['zh'] }],
      expectedOutputs: [{ type: 'text', languages: ['zh'] }],
      initialPrompts: [{ role: 'system', content: buildSystemPrompt(voicePack) }],
    });
    return baseSession;
  } catch {
    return null;
  }
}

/**
 * Evaluates Rule 4 (AI-mode semantic friction) across handwritten notes in the recent 5 calendar days.
 *
 * @param {Array<{ date?: string, timestamp?: number, state?: string, note?: string }>} checkInLogs
 * @param {string} todayDate
 * @returns {{ detected: boolean, frictionCue?: string }}
 */
export function detectSemanticFrictionFromNotes(checkInLogs = [], todayDate = getLocalToday()) {
  if (!Array.isArray(checkInLogs) || checkInLogs.length === 0) {
    return { detected: false };
  }

  const recentNotes = checkInLogs
    .filter((entry) => {
      if (!entry || typeof entry.date !== 'string') return false;
      if (typeof entry.note !== 'string' || entry.note.trim().length === 0) return false;
      const dayDiff = daysBetweenPlainDates(entry.date, todayDate);
      return Number.isFinite(dayDiff) && dayDiff >= 0 && dayDiff < 5;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.timestamp || 0) - (b.timestamp || 0);
    });

  if (recentNotes.length < 2) {
    return { detected: false };
  }

  for (const cluster of FRICTION_CLUSTERS) {
    const matches = recentNotes.filter((entry) => cluster.pattern.test(entry.note));
    if (matches.length >= 2) {
      return { detected: true, frictionCue: cluster.cue };
    }
  }

  // Secondary check: recurring CJK friction phrases across >= 2 notes on non-progress check-ins
  const phraseOwners = new Map();
  for (let idx = 0; idx < recentNotes.length; idx += 1) {
    const entry = recentNotes[idx];
    if (entry.state === 'progress' || entry.state === 'recharge') continue;
    const text = entry.note.trim();
    const segments = text.match(/[\u4e00-\u9fa5]{2,8}/g) || [];
    const entryTokens = new Set();
    for (const seg of segments) {
      for (let len = 2; len <= Math.min(4, seg.length); len += 1) {
        for (let i = 0; i <= seg.length - len; i += 1) {
          const sub = seg.slice(i, i + len);
          if (!STOPWORDS.has(sub)) {
            entryTokens.add(sub);
          }
        }
      }
    }
    for (const token of entryTokens) {
      const owners = phraseOwners.get(token) || new Set();
      owners.add(idx);
      phraseOwners.set(token, owners);
    }
  }

  let bestToken = '';
  let bestCount = 0;
  for (const [token, owners] of phraseOwners.entries()) {
    if (owners.size >= 2 && (owners.size > bestCount || (owners.size === bestCount && token.length > bestToken.length))) {
      bestCount = owners.size;
      bestToken = token;
    }
  }

  if (bestCount >= 2 && bestToken) {
    return {
      detected: true,
      frictionCue: `近期随手记多次提到「${bestToken}」相关的启动阻力`,
    };
  }

  return { detected: false };
}

function resolveYesterdayPatchStatus(dailyNotes, todayAllLogs, todayDate) {
  if (todayAllLogs.some((entry) => entry?.yesterdayPatchAck === true)) {
    return '用户今天已勾选“已蹭了一步”完成昨日微补丁';
  }
  const prevDates = Object.keys(dailyNotes || {})
    .filter((d) => d < todayDate)
    .sort()
    .reverse();
  for (const d of prevDates) {
    const note = dailyNotes[d];
    if (!note) continue;
    if (note.patchAccepted === 'accepted') {
      return `上次（${d}）收下了微补丁「${note.microPatch || ''}」，今日尚未勾选完成`;
    }
    if (note.patchAccepted === 'skipped') {
      return `上次（${d}）选择了“明天随缘”`;
    }
  }
  return '暂无昨日微补丁记录';
}

function buildUserPrompt({
  seedProfile,
  todayLogs,
  memoryDigest,
  yesterdayPatchStatus,
  pruningCheck,
  voicePack,
}) {
  const capsuleLabels = voicePack?.capsuleLabels || DEFAULT_CAPSULE_LABELS;
  const logLines = todayLogs.length > 0
    ? todayLogs.map((entry) => {
      const slotLabel = SLOT_LABELS[entry.slot] || entry.slot || '日间';
      const stateLabel = capsuleLabels[entry.state] || entry.state || '未知';
      const noteText = typeof entry.note === 'string' && entry.note.trim()
        ? ` | 用户随手记="${entry.note.trim()}"`
        : '';
      return `- [${slotLabel}] 状态=${stateLabel}${noteText}`;
    })
    : ['- 今日暂无记录'];

  const modeSection = pruningCheck?.shouldPrune
    ? [
      `本次已触发「修枝签」机制（触发原因：${pruningCheck.reasonSummary || pruningCheck.triggerId}）。`,
      '请额外在 JSON 中增加 "shrinkSuggestion" 字段（15-30字，把用户的 dailyLever 缩水成 2-3 分钟极低阻力版），',
      '并在 reflection 中温和提醒用户：卡住通常说明目标定得有点硌脚，可以考虑减负、换时段或诚实换种。',
    ].join('')
    : '本次生成常规「每日折角心愿签」。';

  return [
    '【种子锚点 (SeedProfile)】',
    `- 向阳心愿: ${seedProfile?.vision || '未填写'}`,
    `- 最小每日动作: ${seedProfile?.dailyLever || '未填写'}`,
    `- 最容易掉入的老套路: ${seedProfile?.antiVision || '未填写'}`,
    '',
    '【近期浓缩习性 (MemoryDigest)】',
    memoryDigest?.aiRollingSummary?.trim() || '暂无历史摘要，用户刚开始陪伴不久。',
    '',
    '【今日浇水轨迹 (CheckIns)】',
    ...logLines,
    `昨日微补丁完成反馈: ${yesterdayPatchStatus}`,
    '',
    '【生成模式】',
    modeSection,
  ].join('\n');
}

function softTruncate(value, maxCodeUnits) {
  const cleaned = String(value).trim().replace(/\s+/g, ' ');
  if (cleaned.length <= maxCodeUnits) {
    return cleaned;
  }
  let out = '';
  for (const ch of Array.from(cleaned)) {
    if (out.length + ch.length > maxCodeUnits - 1) {
      break;
    }
    out += ch;
  }
  return `${out}…`;
}

function parseJsonPayload(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw !== 'string') {
    throw new Error('AI response is not a JSON string');
  }
  let cleaned = raw.trim();
  const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) {
    cleaned = fenced[1].trim();
  }
  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('AI response JSON is not an object');
  }
  return parsed;
}

function validateAndSanitizeAIOutput(raw, isPruningMode) {
  const parsed = parseJsonPayload(raw);
  const schema = buildDailyNoteSchema(isPruningMode);
  for (const key of schema.required) {
    if (typeof parsed[key] !== 'string' || parsed[key].trim().length === 0) {
      throw new Error(`Missing or empty AI response field: ${key}`);
    }
  }
  const sanitized = {
    aphorism: softTruncate(parsed.aphorism, 64),
    subNote: softTruncate(parsed.subNote, 84),
    reflection: softTruncate(parsed.reflection, 240),
    microPatch: softTruncate(parsed.microPatch, 140),
    rollingSummaryUpdate: softTruncate(parsed.rollingSummaryUpdate, MAX_ROLLING_SUMMARY_CHARS),
  };
  if (isPruningMode) {
    sanitized.shrinkSuggestion = softTruncate(parsed.shrinkSuggestion, 80);
  }
  return sanitized;
}

function validateByokEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || !endpoint.trim()) {
    throw new Error('Missing BYOK endpoint');
  }
  const url = new URL(endpoint.trim());
  const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalhost)) {
    throw new Error('BYOK endpoint must use HTTPS');
  }
  return url.toString();
}

async function generateViaChromeBuiltin({
  baseSession,
  voicePack,
  userPrompt,
  isPruningMode,
  globalScope,
  timeoutMs,
}) {
  let activeBase = baseSession || null;
  let ownsBase = false;
  if (!activeBase) {
    activeBase = await warmUpChromeAISession(voicePack, globalScope);
    ownsBase = true;
  }
  if (!activeBase) {
    throw new Error('Chrome LanguageModel session unavailable');
  }

  let taskSession = null;
  try {
    taskSession = typeof activeBase.clone === 'function'
      ? await activeBase.clone()
      : activeBase;
    const raw = await taskSession.prompt(userPrompt, {
      responseConstraint: buildDailyNoteSchema(isPruningMode),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return validateAndSanitizeAIOutput(raw, isPruningMode);
  } finally {
    if (taskSession && (taskSession !== activeBase || ownsBase)) {
      try {
        await taskSession.destroy?.();
      } catch {
        // Ignore session cleanup errors
      }
    }
    if (ownsBase && activeBase && activeBase !== taskSession) {
      try {
        await activeBase.destroy?.();
      } catch {
        // Ignore base session cleanup errors
      }
    }
  }
}

async function generateViaByokOpenAI({
  llmConfig,
  systemPrompt,
  userPrompt,
  isPruningMode,
  fetchImpl,
  timeoutMs,
}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetch implementation is unavailable');
  }
  const endpoint = validateByokEndpoint(llmConfig?.endpoint);
  const model = typeof llmConfig?.model === 'string' ? llmConfig.model.trim() : '';
  const apiKey = typeof llmConfig?.apiKey === 'string' ? llmConfig.apiKey.trim() : '';
  if (!model || !apiKey) {
    throw new Error('Incomplete BYOK llmConfig');
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response?.ok) {
    throw new Error(`BYOK endpoint returned status ${response?.status ?? 'unknown'}`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  return validateAndSanitizeAIOutput(content, isPruningMode);
}

/**
 * Generates today's DailyPatchNote (or PruningNote) via configured AI provider,
 * silently falling back to deterministic local voice-pack generation on any error or timeout.
 *
 * @param {object} params
 * @returns {Promise<{ noteRecord: object, updatedRecentCardIds: string[], rollingSummaryUpdate: string | null }>}
 */
export async function generateDailyPatchNote({
  seedProfile,
  checkInLogs = [],
  dailyNotes = {},
  memoryDigest = {},
  userSettings = {},
  todayDate = getLocalToday(),
  voicePack = null,
  dayNumber = null,
  baseSession = null,
  globalScope = globalThis,
  fetchImpl = globalThis.fetch,
  randomFn = Math.random,
  timeoutMs = DEFAULT_AI_TIMEOUT_MS,
} = {}) {
  const resolvedTodayDate = todayDate || getLocalToday();
  const resolvedVoicePack = voicePack || getVoicePack(seedProfile?.voicePack || 'desk-buddy');
  const todayAllLogs = (Array.isArray(checkInLogs) ? checkInLogs : [])
    .filter((entry) => entry?.date === resolvedTodayDate);
  const todayPrimaryLogs = todayAllLogs.filter((entry) => !entry?.isBonusLog).slice(0, 3);

  const uniqueDates = new Set(
    (Array.isArray(checkInLogs) ? checkInLogs : [])
      .filter((l) => l?.date && l.date <= resolvedTodayDate)
      .map((l) => l.date)
  );
  const resolvedDayNumber = Number.isFinite(dayNumber) && dayNumber > 0
    ? dayNumber
    : Math.max(
        Number(memoryDigest?.totalActiveDays || 0) +
          (memoryDigest?.lastActiveDate === resolvedTodayDate || uniqueDates.has(resolvedTodayDate)
            ? 0
            : 1),
        uniqueDates.size,
        1
      );

  const fallbackToLocal = () => {
    const localResult = buildLocalDailyNote({
      seedProfile,
      checkInLogs,
      dailyNotes,
      memoryDigest,
      todayDate: resolvedTodayDate,
      voicePack: resolvedVoicePack,
      dayNumber: resolvedDayNumber,
      randomFn,
    });
    return {
      noteRecord: {
        ...localResult.noteRecord,
        sourceMode: 'local',
      },
      updatedRecentCardIds: localResult.updatedRecentCardIds,
      rollingSummaryUpdate: null,
    };
  };

  const provider = userSettings?.aiProvider || 'off';
  if (provider !== 'chrome-builtin' && provider !== 'openai-compatible') {
    return fallbackToLocal();
  }

  let pruningCheck = evaluatePruningNeed({
    checkInLogs,
    dailyNotes,
    memoryDigest,
    todayDate: resolvedTodayDate,
  });

  const lastPruningDate = memoryDigest?.lastPruningDate || null;
  const lockAllowsPruning =
    !lastPruningDate || daysBetweenPlainDates(lastPruningDate, resolvedTodayDate) >= 5;

  if (lockAllowsPruning && !pruningCheck?.shouldPrune) {
    const semantic = detectSemanticFrictionFromNotes(checkInLogs, resolvedTodayDate);
    if (semantic.detected) {
      pruningCheck = {
        shouldPrune: true,
        triggerId: 'semantic_friction',
        reasonSummary: semantic.frictionCue || '近期随手记多次出现同类阻力信号',
      };
    }
  }

  const isPruningMode = Boolean(pruningCheck?.shouldPrune);
  const yesterdayPatchStatus = resolveYesterdayPatchStatus(
    dailyNotes,
    todayAllLogs,
    resolvedTodayDate
  );
  const systemPrompt = buildSystemPrompt(resolvedVoicePack);
  const userPrompt = buildUserPrompt({
    seedProfile,
    todayLogs: todayAllLogs,
    memoryDigest,
    yesterdayPatchStatus,
    pruningCheck,
    voicePack: resolvedVoicePack,
  });

  try {
    let parsed;
    let sourceMode;

    if (provider === 'chrome-builtin') {
      parsed = await generateViaChromeBuiltin({
        baseSession,
        voicePack: resolvedVoicePack,
        userPrompt,
        isPruningMode,
        globalScope,
        timeoutMs,
      });
      sourceMode = 'chrome-ai';
    } else {
      parsed = await generateViaByokOpenAI({
        llmConfig: userSettings?.llmConfig,
        systemPrompt,
        userPrompt,
        isPruningMode,
        fetchImpl,
        timeoutMs,
      });
      sourceMode = 'byok-llm';
    }

    const archetypeId = isPruningMode
      ? pruningCheck.triggerId
      : classifyTodayArchetype(todayPrimaryLogs);

    const noteRecord = {
      date: resolvedTodayDate,
      dayNumber: resolvedDayNumber,
      isPruningNote: isPruningMode,
      archetypeId,
      sourceMode,
      aphorism: parsed.aphorism,
      subNote: parsed.subNote,
      reflection: parsed.reflection,
      microPatch: parsed.microPatch,
      patchAccepted: 'pending',
    };

    if (isPruningMode) {
      const template = resolvedVoicePack?.pruningCards?.[pruningCheck.triggerId];
      noteRecord.triggerId = pruningCheck.triggerId;
      noteRecord.pruningReason = pruningCheck.reasonSummary || '';
      noteRecord.shrinkSuggestion = parsed.shrinkSuggestion;
      noteRecord.shrinkHint = parsed.shrinkSuggestion;
      if (template?.rescheduleHint) noteRecord.rescheduleHint = template.rescheduleHint;
      if (template?.replantHint) noteRecord.replantHint = template.replantHint;
    }

    return {
      noteRecord,
      updatedRecentCardIds: Array.isArray(memoryDigest?.recentCardIds)
        ? [...memoryDigest.recentCardIds]
        : [],
      rollingSummaryUpdate: parsed.rollingSummaryUpdate,
    };
  } catch {
    return fallbackToLocal();
  }
}
