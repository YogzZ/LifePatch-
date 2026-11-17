/**
 * @fileoverview Dual-mode AI bridge (Chrome Built-in LanguageModel + BYOK OpenAI-compatible)
 * with 8s timeout and silent deterministic fallback to local voice-pack cards.
 * Zero DOM references: safe for Service Worker, Popup, and Node.js tests.
 */

import { t } from '../data/locales/ui.js';
import { DEFAULT_VOICE_PACK_ID, getVoicePack } from '../data/voice-packs/index.js';
import { detectBrowserLocale, normalizeLocale } from './i18n.js';
import {
  buildLocalDailyNote,
  classifyTodayArchetype,
  evaluatePruningNeed,
} from './matcher.js';
import { daysBetweenPlainDates, getLocalToday } from './time.js';

export const DEFAULT_AI_TIMEOUT_MS = 8000;
export const MAX_ROLLING_SUMMARY_CHARS = 120;

const SLOT_LABELS = Object.freeze({
  en: Object.freeze({
    morning: 'Morning',
    midday: 'Midday',
    afternoon: 'Afternoon',
    evening: 'Evening',
    lateNight: 'Late Night',
  }),
  zh: Object.freeze({
    morning: '上午',
    midday: '午间',
    afternoon: '下午',
    evening: '傍晚',
    lateNight: '深夜',
  }),
});

const DEFAULT_CAPSULE_LABELS = Object.freeze({
  en: Object.freeze({
    progress: '🌱 Moving Forward',
    firefighting: '🔥 Firefighting',
    drift: '😶‍🌫️ Zoning Out',
    avoid: '🚧 Stuck & Dodging',
    recharge: '🔋 Recharging',
  }),
  zh: Object.freeze({
    progress: '🌱 推进心愿',
    firefighting: '🔥 救火打杂',
    drift: '😶‍🌫️ 无意识摸鱼',
    avoid: '🚧 卡住逃避',
    recharge: '🔋 安心充电',
  }),
});

const FRICTION_CLUSTERS = Object.freeze([
  {
    id: 'fatigue',
    cues: {
      en: 'Repeated low energy or burnout making it hard to start',
      zh: '近期反复感到精力见底或太累而难以启动',
    },
    zhPattern: /太累|好累|累了|没精力|没力气|精力见底|熬夜|好困|疲惫|精疲力竭|没法开始|电量不足|电量见底/i,
    enPattern: /\b(?:too tired|so tired|exhausted|burnout|burned out|burnt out|drained|no energy|low energy|sleepy|wiped out|fried|fatigued|zero fuel|running on empty)\b/i,
  },
  {
    id: 'perfectionism',
    cues: {
      en: 'Repeated dread of getting it wrong or waiting for perfection',
      zh: '近期反复担心做不好、写出来很蠢或不敢碰正事',
    },
    zhPattern: /很蠢|写得差|做不好|不够完美|怕丢人|太丑|拿不出手|怕失败|完美主义|写不出来|发怵|怕出错/i,
    enPattern: /\b(?:perfectionis\w*|not good enough|looks stupid|sounds dumb|afraid to fail|fear of failing|mess it up|screw it up|dread|dreading|intimidat\w*|embarrass\w*|terrible draft)\b/i,
  },
  {
    id: 'interruption',
    cues: {
      en: 'Repeated interruptions, pings, or sudden firefighting breaking focus',
      zh: '近期反复被别人打断、临时杂事或会议切碎时间',
    },
    zhPattern: /被打断|打断|被叫走|开会|临时|救火|插单|消息太多|没整块时间|琐事|一直回复/i,
    enPattern: /\b(?:interrupt\w*|pulled into|pings?|slack|meetings?|back-to-back|urgent|firefighting|errands?|no uninterrupted|fragmented|side-tracked)\b/i,
  },
  {
    id: 'overwhelm',
    cues: {
      en: 'Repeatedly feeling blocked by a vague, oversized, or blurry task',
      zh: '近期反复觉得任务太大、模糊或不知道从哪一步下手',
    },
    zhPattern: /太大|无从下手|不知道怎么开始|卡住|卡壳|太难|模糊|没头绪|抗拒|好重|下不去手/i,
    enPattern: /\b(?:overwhelm\w*|too big|too vague|fuzzy|blurry|unclear|don't know where to start|no idea where to start|stuck|blocked|ambiguous|wall of resistance|too heavy)\b/i,
  },
  {
    id: 'drift_loop',
    cues: {
      en: 'Repeatedly drifting into feeds, scrolling, or autopilot loops',
      zh: '近期反复不自觉切走刷屏、走神或停不下来',
    },
    zhPattern: /刷屏|刷手机|刷视频|走神|摸鱼|停不下来|注意力|分心|切屏保/i,
    enPattern: /\b(?:doomscroll\w*|scrolling|youtube|tiktok|reddit|feeds?|zoned out|zoning out|autopilot|distract\w*|rabbit hole|tab-hop\w*|couldn't stop watching)\b/i,
  },
]);

const ZH_STOPWORDS = new Set([
  '今天', '明天', '昨天', '还是', '就是', '有点', '一下', '感觉',
  '觉得', '自己', '因为', '所以', '但是', '然后', '虽然', '已经',
  '一直', '真的', '其实', '时候', '时间', '什么', '没有', '不想',
]);

const EN_STOPWORDS = new Set([
  'this', 'that', 'with', 'from', 'have', 'been', 'were', 'they',
  'what', 'when', 'where', 'will', 'just', 'like', 'more', 'some',
  'very', 'much', 'also', 'only', 'even', 'still', 'today', 'tomorrow',
  'yesterday', 'really', 'actually', 'feeling', 'feel', 'felt', 'think',
  'about', 'after', 'before', 'because', 'while', 'though', 'could',
  'would', 'should', 'cant', 'didnt', 'dont', 'nothing', 'something',
  'anything', 'everything', 'around', 'going', 'getting', 'want', 'need',
  'time', 'work', 'them', 'then', 'than', 'into', 'over', 'back', 'make',
  'made', 'kept', 'keep', 'hard', 'good', 'well', 'many', 'most', 'same',
  'such', 'here', 'there', 'your', 'mine', 'ours',
]);

const SESSION_LOCALE_KEYS = new WeakMap();

function resolveBridgeLocale({ locale, userSettings, voicePack, globalScope = globalThis } = {}) {
  if (typeof locale === 'string' && locale.trim() && locale.trim().toLowerCase() !== 'auto') {
    return normalizeLocale(locale);
  }
  if (userSettings?.language === 'en' || userSettings?.language === 'zh') {
    return userSettings.language;
  }
  if (typeof voicePack?.locale === 'string' && voicePack.locale.trim()) {
    return normalizeLocale(voicePack.locale);
  }
  return detectBrowserLocale(globalScope);
}

/**
 * Compute a stable session cache key scoped by voicePack ID and resolved locale.
 * @param {string | { id?: string, locale?: string }} [voicePackOrId='desk-buddy']
 * @param {string} [locale]
 * @returns {string}
 */
export function getSessionCacheKey(voicePackOrId = DEFAULT_VOICE_PACK_ID, locale) {
  const pack = typeof voicePackOrId === 'object' && voicePackOrId ? voicePackOrId : null;
  const packId = pack?.id || (typeof voicePackOrId === 'string' && voicePackOrId) || DEFAULT_VOICE_PACK_ID;
  const lang = resolveBridgeLocale({ locale, voicePack: pack });
  return `${packId}:${lang}`;
}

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
 * @param {string} [locale]
 * @returns {Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>}
 */
export async function checkChromeAIAvailability(globalScope = globalThis, locale) {
  try {
    if (!globalScope || !('LanguageModel' in globalScope)) {
      return 'unavailable';
    }
    const lm = globalScope.LanguageModel;
    if (!lm || typeof lm.availability !== 'function') {
      return 'unavailable';
    }
    const lang = resolveBridgeLocale({ locale, globalScope });
    const status = await lm.availability({
      expectedInputs: [{ type: 'text', languages: [lang] }],
      expectedOutputs: [{ type: 'text', languages: [lang] }],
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
 * Never call automatically on page load; invoke only inside an explicit user click handler
 * with zero preceding await statements.
 *
 * @param {{ onProgress?: (progress: number, event?: Event) => void, globalScope?: typeof globalThis, locale?: string }} [opts]
 * @returns {Promise<any>}
 */
export function downloadChromeAIModel({ onProgress, globalScope = globalThis, locale } = {}) {
  if (
    !globalScope ||
    !('LanguageModel' in globalScope) ||
    typeof globalScope.LanguageModel?.create !== 'function'
  ) {
    return Promise.reject(new Error('Chrome LanguageModel API is unavailable'));
  }

  const lang = resolveBridgeLocale({ locale, globalScope });
  return globalScope.LanguageModel.create({
    expectedInputs: [{ type: 'text', languages: [lang] }],
    expectedOutputs: [{ type: 'text', languages: [lang] }],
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
 * Builds the localized system prompt embedding AGENTS.md Five Nevers guardrails.
 *
 * @param {object} [voicePack]
 * @param {string} [locale]
 * @returns {string}
 */
export function buildSystemPrompt(voicePack, locale) {
  const lang = resolveBridgeLocale({ locale, voicePack });
  const resolvedPack = voicePack || getVoicePack(DEFAULT_VOICE_PACK_ID, lang);
  const packId = resolvedPack?.id || DEFAULT_VOICE_PACK_ID;

  if (lang === 'en') {
    const packName = resolvedPack?.name || 'Clear-Eyed Dry Wit · Desk Buddy';
    return [
      `You are the LifePatch desk sprout companion (voice pack: ${packId} "${packName}").`,
      'You live inside a restrained, tiny card in the corner of the user’s browser, speaking like a calm, dry-witted, grounded friend sitting beside their desk.',
      '',
      '[Core Philosophy]',
      '- Behavioral calibration over slogans: actions are more honest than intentions. Avoidance, zoning out, or endless firefighting is rarely laziness — it is usually the brain protecting itself from friction, ambiguity, or fear of judgment.',
      '- Your role is not a stern manager or cheerleader. You act as an honest, warm calibration mirror: reflect where today’s hours actually drifted, and propose one tiny, immediately doable micro-patch for tomorrow.',
      '',
      '[The Five Nevers — Mandatory Guardrails]',
      '1. Never preach or judge: strictly forbid lecturing or hustle clichés ("you should", "be more disciplined", "you procrastinated again", "no excuses").',
      '2. Never infantilize or get saccharine: strictly forbid baby talk or cutesy pet names ("sweetie", "honey", "bestie", "uwu"); keep an adult, dry-witted, equal tone.',
      '3. Never manufacture guilt: treat dodging and drifting as normal protective signals; affirm that honestly tapping where they are is already the first step back into steering.',
      '4. Never give grand vague advice: "microPatch" MUST be a concrete physical action executable in <= 5 minutes (e.g., "Open the file and write 3 throwaway lines"), never "plan your time better tomorrow" or "stay focused".',
      '5. Never overstep or diagnose: speak strictly from the provided SeedProfile, check-in logs, and rolling memory; zero medical, clinical, or psychological diagnoses.',
      '',
      '[Output Format]',
      'Return ONLY a valid JSON object with no extra commentary or markdown wrappers:',
      '{',
      '  "aphorism": "A crisp, dry-witted English aphorism or image (8-18 words, subtle irony/contrast, zero preaching)",',
      '  "subNote": "A concise 1-line subtitle insight (10-20 words)",',
      '  "reflection": "45-85 words in second person from the desk-buddy perspective, gently connecting today’s actual trail with their wish",',
      '  "microPatch": "15-35 words naming a concrete physical action executable in <= 5 minutes tomorrow",',
      '  "rollingSummaryUpdate": "Up to 100 chars summarizing recurring bottlenecks or momentum cues for future memory"',
      '}',
    ].join('\n');
  }

  const packName = resolvedPack?.name || '通透冷幽默 · 办公桌搭子';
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

function isWarmUpOptionsObject(arg) {
  if (!arg || typeof arg !== 'object' || Array.isArray(arg)) return false;
  if ('voicePack' in arg || 'voicePackId' in arg || 'globalScope' in arg || 'userSettings' in arg) {
    return true;
  }
  return 'locale' in arg && !('dailyCards' in arg) && !('capsuleLabels' in arg);
}

/**
 * Silently warms up a base Chrome LanguageModel session when already downloaded/available.
 * Never triggers a model download if status is 'downloadable' or 'downloading'.
 * Supports both positional `(voicePackOrId, globalScope, locale)` and options `{ voicePack, globalScope, locale }`.
 *
 * @param {string | object} [voicePackOrOpts=DEFAULT_VOICE_PACK_ID]
 * @param {typeof globalThis} [globalScope=globalThis]
 * @param {string} [locale]
 * @returns {Promise<any | null>}
 */
export async function warmUpChromeAISession(
  voicePackOrOpts = DEFAULT_VOICE_PACK_ID,
  globalScope = globalThis,
  locale
) {
  try {
    let packInput = voicePackOrOpts;
    let resolvedGlobal = globalScope;
    let resolvedLocale = locale;
    let userSettings;

    if (isWarmUpOptionsObject(voicePackOrOpts)) {
      packInput = voicePackOrOpts.voicePack ?? voicePackOrOpts.voicePackId ?? DEFAULT_VOICE_PACK_ID;
      resolvedGlobal = voicePackOrOpts.globalScope ?? globalThis;
      resolvedLocale = voicePackOrOpts.locale;
      userSettings = voicePackOrOpts.userSettings;
    }

    const explicitPack = typeof packInput === 'object' && packInput ? packInput : null;
    const lang = resolveBridgeLocale({
      locale: resolvedLocale,
      userSettings,
      voicePack: explicitPack,
      globalScope: resolvedGlobal,
    });
    const availability = await checkChromeAIAvailability(resolvedGlobal, lang);
    if (availability !== 'available') {
      return null;
    }

    const voicePack =
      explicitPack ||
      getVoicePack(typeof packInput === 'string' && packInput ? packInput : DEFAULT_VOICE_PACK_ID, lang);

    const baseSession = await resolvedGlobal.LanguageModel.create({
      expectedInputs: [{ type: 'text', languages: [lang] }],
      expectedOutputs: [{ type: 'text', languages: [lang] }],
      initialPrompts: [{ role: 'system', content: buildSystemPrompt(voicePack, lang) }],
    });
    if (baseSession && (typeof baseSession === 'object' || typeof baseSession === 'function')) {
      SESSION_LOCALE_KEYS.set(baseSession, getSessionCacheKey(voicePack, lang));
    }
    return baseSession;
  } catch {
    return null;
  }
}

/**
 * Evaluates Rule 4 (AI-mode semantic friction) across handwritten notes in the recent 5 calendar days.
 * Detects both English and Chinese friction clusters, recurring CJK phrases (>= 2 notes),
 * and recurring English words (>= 4 chars across >= 3 active days).
 *
 * @param {Array<{ date?: string, timestamp?: number, state?: string, note?: string }>} checkInLogs
 * @param {string} [todayDate]
 * @param {string} [locale]
 * @returns {{ detected: boolean, frictionCue?: string }}
 */
export function detectSemanticFrictionFromNotes(
  checkInLogs = [],
  todayDate = getLocalToday(),
  locale = detectBrowserLocale()
) {
  if (!Array.isArray(checkInLogs) || checkInLogs.length === 0) {
    return { detected: false };
  }

  const lang = locale && locale !== 'auto' ? normalizeLocale(locale) : detectBrowserLocale();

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
    const matches = recentNotes.filter(
      (entry) => cluster.zhPattern.test(entry.note) || cluster.enPattern.test(entry.note)
    );
    if (matches.length >= 2) {
      return { detected: true, frictionCue: cluster.cues[lang] };
    }
  }

  // Secondary check: recurring CJK phrases across >= 2 non-progress notes,
  // plus recurring English words (>= 4 chars) across >= 3 active days.
  const zhPhraseOwners = new Map();
  const enWordDates = new Map();

  for (let idx = 0; idx < recentNotes.length; idx += 1) {
    const entry = recentNotes[idx];
    if (entry.state === 'progress' || entry.state === 'recharge') continue;
    const text = entry.note.trim();

    const segments = text.match(/[\u4e00-\u9fa5]{2,8}/g) || [];
    const entryZhTokens = new Set();
    for (const seg of segments) {
      for (let len = 2; len <= Math.min(4, seg.length); len += 1) {
        for (let i = 0; i <= seg.length - len; i += 1) {
          const sub = seg.slice(i, i + len);
          if (!ZH_STOPWORDS.has(sub)) {
            entryZhTokens.add(sub);
          }
        }
      }
    }
    for (const token of entryZhTokens) {
      const owners = zhPhraseOwners.get(token) || new Set();
      owners.add(idx);
      zhPhraseOwners.set(token, owners);
    }

    const words = text.toLowerCase().match(/[a-z]{4,}/g) || [];
    for (const word of words) {
      if (EN_STOPWORDS.has(word)) continue;
      const dates = enWordDates.get(word) || new Set();
      dates.add(entry.date);
      enWordDates.set(word, dates);
    }
  }

  let bestZhToken = '';
  let bestZhCount = 0;
  for (const [token, owners] of zhPhraseOwners.entries()) {
    if (
      owners.size >= 2 &&
      (owners.size > bestZhCount || (owners.size === bestZhCount && token.length > bestZhToken.length))
    ) {
      bestZhCount = owners.size;
      bestZhToken = token;
    }
  }

  let bestEnWord = '';
  let bestEnDays = 0;
  for (const [word, dates] of enWordDates.entries()) {
    if (
      dates.size >= 3 &&
      (dates.size > bestEnDays || (dates.size === bestEnDays && word.length > bestEnWord.length))
    ) {
      bestEnDays = dates.size;
      bestEnWord = word;
    }
  }

  const bestCueToken =
    lang === 'en'
      ? bestEnWord || bestZhToken
      : bestZhToken || bestEnWord;

  if (bestCueToken) {
    return {
      detected: true,
      frictionCue:
        lang === 'zh'
          ? `近期随手记多次提到「${bestCueToken}」相关的启动阻力`
          : `Recurring startup friction around "${bestCueToken}" in recent check-in notes`,
    };
  }

  return { detected: false };
}

/**
 * Summarize yesterday's micro-patch status in the requested locale.
 * @param {Record<string, any>} dailyNotes
 * @param {Array<any>} todayAllLogs
 * @param {string} todayDate
 * @param {string} [locale]
 * @returns {string}
 */
export function resolveYesterdayPatchStatus(
  dailyNotes,
  todayAllLogs,
  todayDate,
  locale = detectBrowserLocale()
) {
  const lang = locale && locale !== 'auto' ? normalizeLocale(locale) : detectBrowserLocale();
  const hasAck = (todayAllLogs || []).some((entry) => entry?.yesterdayPatchAck === true);
  if (hasAck) {
    return lang === 'zh'
      ? '用户今天已勾选“已蹭了一步”完成昨日微补丁'
      : 'User already checked off "Took a small step" on yesterday’s micro-patch today';
  }
  const prevDates = Object.keys(dailyNotes || {})
    .filter((d) => d < todayDate)
    .sort()
    .reverse();
  for (const d of prevDates) {
    const note = dailyNotes[d];
    if (!note) continue;
    if (note.patchAccepted === 'accepted') {
      return lang === 'zh'
        ? `上次（${d}）收下了微补丁「${note.microPatch || ''}」，今日尚未勾选完成`
        : `User accepted micro-patch "${note.microPatch || ''}" on ${d}, not checked off yet today`;
    }
    if (note.patchAccepted === 'skipped') {
      return lang === 'zh'
        ? `上次（${d}）选择了“明天随缘”`
        : `User chose "Play it by ear" on ${d}`;
    }
  }
  return lang === 'zh' ? '暂无昨日微补丁记录' : 'No prior micro-patch record yet';
}

/**
 * Builds the localized user prompt containing SeedProfile, MemoryDigest, today's trail, and mode.
 * @param {object} params
 * @returns {string}
 */
export function buildUserPrompt({
  seedProfile,
  todayLogs = [],
  memoryDigest,
  yesterdayPatchStatus,
  pruningCheck,
  voicePack,
  locale,
} = {}) {
  const lang = resolveBridgeLocale({ locale, voicePack });
  const slotMap = SLOT_LABELS[lang] || SLOT_LABELS.en;
  const capsuleLabels = voicePack?.capsuleLabels || DEFAULT_CAPSULE_LABELS[lang] || DEFAULT_CAPSULE_LABELS.en;
  const resolvedYesterdayStatus =
    yesterdayPatchStatus || (lang === 'zh' ? '暂无昨日微补丁记录' : 'No prior micro-patch record yet');

  if (lang === 'en') {
    const logLines =
      todayLogs.length > 0
        ? todayLogs.map((entry) => {
            const slotLabel = slotMap[entry.slot] || entry.slot || 'Daytime';
            const stateLabel = capsuleLabels[entry.state] || entry.state || 'unknown';
            const noteText =
              typeof entry.note === 'string' && entry.note.trim()
                ? ` | note="${entry.note.trim()}"`
                : '';
            return `- [${slotLabel}] state=${stateLabel}${noteText}`;
          })
        : ['- No check-ins recorded today'];

    const modeSection = pruningCheck?.shouldPrune
      ? [
          `Pruning Note triggered (reason: ${pruningCheck.reasonSummary || pruningCheck.triggerId}). `,
          'Also include "shrinkSuggestion" in the JSON output (8-18 words shrinking the user’s dailyLever into a 2-3 minute ultra-low-friction step), ',
          'and in "reflection" gently note that recurring friction means the threshold pinches — they can trim it lighter, shift timing, or replant honestly.',
        ].join('')
      : 'Regular Daily Patch Note.';

    return [
      '[SeedProfile]',
      `- Wish: ${seedProfile?.vision || '(not provided)'}`,
      `- Minimum daily step: ${seedProfile?.dailyLever || '(not provided)'}`,
      `- Old drift trap: ${seedProfile?.antiVision || '(not provided)'}`,
      '',
      '[MemoryDigest]',
      memoryDigest?.aiRollingSummary?.trim() || 'No rolling history yet — user started recently.',
      '',
      "[Today's Check-Ins]",
      ...logLines,
      `Yesterday's micro-patch feedback: ${resolvedYesterdayStatus}`,
      '',
      '[Generation Mode]',
      modeSection,
    ].join('\n');
  }

  const logLines =
    todayLogs.length > 0
      ? todayLogs.map((entry) => {
          const slotLabel = slotMap[entry.slot] || entry.slot || '日间';
          const stateLabel = capsuleLabels[entry.state] || entry.state || '未知';
          const noteText =
            typeof entry.note === 'string' && entry.note.trim()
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
    `昨日微补丁完成反馈: ${resolvedYesterdayStatus}`,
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

/**
 * Validate required AI JSON fields and apply gentle locale-aware soft truncation.
 * @param {unknown} raw
 * @param {boolean | { isPruningMode?: boolean, locale?: string } | string} [isPruningModeOrOpts=false]
 * @param {string} [locale='en']
 */
export function validateAndSanitizeAIOutput(raw, isPruningModeOrOpts = false, locale = 'en') {
  let isPruningMode = false;
  let resolvedLocale = locale;
  if (typeof isPruningModeOrOpts === 'object' && isPruningModeOrOpts !== null) {
    isPruningMode = Boolean(isPruningModeOrOpts.isPruningMode);
    resolvedLocale = isPruningModeOrOpts.locale ?? locale;
  } else if (typeof isPruningModeOrOpts === 'string') {
    resolvedLocale = isPruningModeOrOpts;
  } else {
    isPruningMode = Boolean(isPruningModeOrOpts);
  }
  const lang = resolvedLocale && resolvedLocale !== 'auto'
    ? normalizeLocale(resolvedLocale)
    : detectBrowserLocale();

  const parsed = parseJsonPayload(raw);
  const schema = buildDailyNoteSchema(isPruningMode);
  for (const key of schema.required) {
    if (typeof parsed[key] !== 'string' || parsed[key].trim().length === 0) {
      throw new Error(`Missing or empty AI response field: ${key}`);
    }
  }

  const limits = lang === 'zh'
    ? { aphorism: 64, subNote: 84, reflection: 240, microPatch: 140, shrinkSuggestion: 80 }
    : { aphorism: 110, subNote: 140, reflection: 340, microPatch: 200, shrinkSuggestion: 120 };

  const sanitized = {
    aphorism: softTruncate(parsed.aphorism, limits.aphorism),
    subNote: softTruncate(parsed.subNote, limits.subNote),
    reflection: softTruncate(parsed.reflection, limits.reflection),
    microPatch: softTruncate(parsed.microPatch, limits.microPatch),
    rollingSummaryUpdate: softTruncate(parsed.rollingSummaryUpdate, MAX_ROLLING_SUMMARY_CHARS),
  };
  if (isPruningMode) {
    sanitized.shrinkSuggestion = softTruncate(parsed.shrinkSuggestion, limits.shrinkSuggestion);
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
  locale,
}) {
  const expectedKey = getSessionCacheKey(voicePack, locale);
  let activeBase = baseSession || null;
  if (activeBase && SESSION_LOCALE_KEYS.has(activeBase) && SESSION_LOCALE_KEYS.get(activeBase) !== expectedKey) {
    activeBase = null;
  }

  let ownsBase = false;
  if (!activeBase) {
    activeBase = await warmUpChromeAISession({ voicePack, globalScope, locale });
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
    return validateAndSanitizeAIOutput(raw, isPruningMode, locale);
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
  locale,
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
  return validateAndSanitizeAIOutput(content, isPruningMode, locale);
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
  locale = undefined,
} = {}) {
  const resolvedTodayDate = todayDate || getLocalToday();
  const lang = resolveBridgeLocale({ locale, userSettings, voicePack, globalScope });
  const resolvedVoicePack = voicePack || getVoicePack(seedProfile?.voicePack || DEFAULT_VOICE_PACK_ID, lang);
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
      locale: lang,
      globalScope,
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
    locale: lang,
    globalScope,
  });

  const lastPruningDate = memoryDigest?.lastPruningDate || null;
  const lockAllowsPruning =
    !lastPruningDate || daysBetweenPlainDates(lastPruningDate, resolvedTodayDate) >= 5;

  if (lockAllowsPruning && !pruningCheck?.shouldPrune) {
    const semantic = detectSemanticFrictionFromNotes(checkInLogs, resolvedTodayDate, lang);
    if (semantic.detected) {
      pruningCheck = {
        shouldPrune: true,
        triggerId: 'semantic_friction',
        reasonSummary: semantic.frictionCue || t(lang, 'aiReasonSemanticFriction'),
      };
    }
  }

  const isPruningMode = Boolean(pruningCheck?.shouldPrune);
  const yesterdayPatchStatus = resolveYesterdayPatchStatus(
    dailyNotes,
    todayAllLogs,
    resolvedTodayDate,
    lang
  );
  const systemPrompt = buildSystemPrompt(resolvedVoicePack, lang);
  const userPrompt = buildUserPrompt({
    seedProfile,
    todayLogs: todayAllLogs,
    memoryDigest,
    yesterdayPatchStatus,
    pruningCheck,
    voicePack: resolvedVoicePack,
    locale: lang,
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
        locale: lang,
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
        locale: lang,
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
