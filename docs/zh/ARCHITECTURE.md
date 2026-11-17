[English](../ARCHITECTURE.md) | 简体中文

# LifePatch 技术架构文档（ARCHITECTURE.md）

> **文档定位**：本文档为 **LifePatch**（Chrome Manifest V3 浏览器扩展）的工程架构与技术实现规范（Technical Architecture Spec），承接 [PRODUCT.md](PRODUCT.md) 中的全部产品规则与交互需求，锁定原生零构建技术栈、现代 Web Platform 原语、三层本地存储契约、中英双语 i18n 架构、时间/AI 双模引擎及 MV3 安全与权限边界。

---

## 1. 技术选型与工程架构总览

### 1.1 核心技术约束与浏览器支持策略
- **架构形态**：原生零构建 Chrome Extension Manifest V3（Vanilla HTML5 + Modern CSS + 原生 ES Modules），无 Webpack/Vite/Rollup/npm 打包依赖，可直接通过 `chrome://extensions`「加载已解压的扩展程序」运行。
- **浏览器支持策略**：面向 Chromium / Chrome Extension MV3（`minimum_chrome_version`: `"135"`，主运行环境 Chrome 148+）。允许使用 Newly Available 与 Chromium 已上线原语；严禁加载外部 CDN polyfill（会被 MV3 CSP 拦截），针对 Chrome 135–150 的兼容兜底必须控制在 `<= 20` 行的零依赖本地实现内。
- **英文优先工程注释规范**：代码注释、JSDoc 类型标注、测试用例描述及主工程文档（`README.md`、`AGENTS.md`、`docs/*.md`）统一使用地道英文编写；中文面向用户文案严格收敛在本地化词典、中文词包及 `docs/zh/*.md` 中。

### 1.2 目录结构与职责边界

```text
lifepatch/
├── README.md                     # 英文开源入口 README
├── AGENTS.md                     # 仓库工程与产品人格守则
├── manifest.json                 # MV3 清单 (default_locale: "en", min Chrome 135)
├── _locales/
│   ├── en/messages.json          # 英文 MV3 扩展名称、简介与操作标题
│   └── zh_CN/messages.json       # 简体中文 MV3 扩展元数据
├── icons/                        # 真实精确尺寸 RGBA PNG 图标 (16/48/128)
├── background/
│   └── service-worker.js         # 无状态事件中心：顶层同步注册 alarms / installed / message
├── data/
│   ├── locales/
│   │   └── ui.js                 # 零 DOM 双语界面词典 ('en' / 'zh')
│   └── voice-packs/
│       ├── index.js              # 按语言解析的 VoicePack 注册表与查询助手
│       ├── desk-buddy.js         # 简体中文 desk-buddy 词包 (DESK_BUDDY_PACK)
│       └── desk-buddy.en.js      # 地道英文 desk-buddy 词包 (DESK_BUDDY_PACK_EN)
├── engine/                       # 纯逻辑零 DOM 模块（SW / Popup / Node 通用）
│   ├── i18n.js                   # 语言探测、归一化、偏好解析与 toHtmlLang
│   ├── time.js                   # Temporal + Intl.DurationFormat 本地日历与冷却引擎
│   ├── storage.js                # chrome.storage.local 三层记忆读写与 14 天清理
│   ├── matcher.js                # 8 大轨迹母题判定、16 卡去重与按需修枝扫描器
│   └── ai-bridge.js              # Chrome LanguageModel + BYOK LLM + 8s 超时静默降级
├── popup/
│   ├── popup.html                # <meta name="color-scheme" content="light dark"> + 声明式弹窗
│   ├── popup.css                 # light-dark() Tokens, @starting-style, :has(), anchor positioning
│   ├── popup.js                  # 视图状态机、View Transitions 焦点迁移、IME 安全提交
│   └── components/
│       ├── sprout-sprite.js      # 36×36px 1.5px 描边小芽精 SVG 与 6 种微表情控制器
│       └── herbarium-branch.js   # 21 天植物标本几何枝条 SVG 与果点 popover="hint" 绑定
├── docs/                         # 中英双语文档目录（英文主干 + zh/ 中文版）
├── scripts/
│   ├── gen-icons.mjs             # 零依赖 RGBA PNG 图标生成脚本
│   └── verify-extension.mjs      # MV3/CSP/CSS/JS/五不原则静态审计 + 全量单测执行器
└── tests/                        # 基于 node:test 的单元测试集 (*.test.mjs)
```

- **单向依赖红线**：`data/*` 与 `engine/*` **严禁出现 `document` 或 `window` 引用**，由 [scripts/verify-extension.mjs](../../scripts/verify-extension.mjs) 静态强制拦截。

---

## 2. 前端视觉 Token 与现代 Web UI 原语规范

### 2.1 色彩、防闪烁主题与排版 CSS Design Tokens

1. **HTML `<head>` 防闪白声明（防深色模式 FOUC）**：`popup/popup.html` 的 `<head>` 必须在 `<link rel="stylesheet">` 之前声明 `<meta name="color-scheme" content="light dark">`，确保首帧即以深色画布渲染。
2. **原生深浅适配（`color-scheme: light dark` + `light-dark()`）**：`:root` 定义基础浅/深色调色板、`@media (prefers-color-scheme: dark)` 兜底及 `@supports (color: light-dark(white, black))` 语义 Token（`--lp-bg-canvas`、`--lp-bg-card`、`--lp-bg-subtle`、`--lp-bg-hover`、`--lp-border`、`--lp-border-strong`、`--lp-text-primary`、`--lp-text-secondary`、`--lp-text-muted`、`--lp-accent`、`--lp-accent-soft`、`--lp-accent-ink`、`--lp-warn-soft`、`--lp-invalid`、`--lp-prune-dot`），并设置 `accent-color: var(--lp-accent);`、`scrollbar-width: thin; scrollbar-color: var(--lp-border-strong) transparent;`。**禁止对 `scrollbar-color` 添加 CSS `transition`。**
3. **编辑级排版与读屏降噪**：
   - 仅对 `<= 6` 行的短标题与引导语启用 `text-wrap: balance`（`.lp-aphorism-title`、`.lp-slot-prompt`、`.lp-view-heading`），**严禁写入 `*` 全局规则**；多行正文（`.lp-reflection`、`.lp-micro-patch`）使用 `text-wrap: pretty`。
   - 装饰性伪元素箭头提供空读屏替代文本与旧语法回退：
     ```css
     .lp-fold-seal::after {
       content: " →";
       content: " →" / "";
     }
     ```

### 2.2 小芽精 SVG 与独立变换动效（`popup/components/sprout-sprite.js`）
- `36×36px` 画布（`viewBox="0 0 36 36"`、`stroke-width="1.5"`、`stroke-linecap="round"`、`stroke-linejoin="round"`、`fill="none"`），描边取自 `--lp-text-primary`、`--lp-accent` 与 `--lp-border-strong`。
- `.lp-sprite` 与 `.lp-sprite-leaf` 在静息基线必须声明 `translate: 0 0; rotate: 0deg; scale: 1;`，防止触发微表情时新建层叠上下文引起邻近元素抖动。
- `triggerSpriteMood()` / `setSpriteMood()` 驱动 6 种微表情（`idle` / `progress` / `firefighting` / `drift` / `avoid` / `recharge`），位移与缩放动画严格包裹在 `@media (prefers-reduced-motion: no-preference)` 内（严禁 `* { animation-duration: 0.01ms !important; }`）。

### 2.3 现代 Web UI 原语与无障碍交互规范

1. **单向历翻页过渡（`View Transitions API` + 强制焦点路由）**：
   - 视图切换（`view-onboarding` ↔ `view-checkin` ↔ `view-patch-note`）统一包在 `document.startViewTransition(...)` 中（不支持时直接切换）。
   - 仅在折角印章按钮与 `#patch-aphorism-heading`（`width: fit-content`）间共享单一 `view-transition-name: patch-seal`（`.lp-seal-morph`），并在 `transition.finished.finally(...)` 中清除临时类名同时将焦点 `.focus({ preventScroll: true })` 迁移至新视图的 `tabindex="-1"` 主标题。
2. **声明式 `<dialog closedby="any">` 与顶层动画**：
   - `#settings-dialog`、`#archive-dialog`、`#pruning-dialog` 均使用 `<dialog closedby="any" aria-labelledby="...">` 搭配 `commandfor` + `command="show-modal" | "close"`（**严禁在同一按钮混用 `popovertarget` 与 `commandfor`**），并为 Chrome `< 134` 提供 `<= 15` 行遮罩边界点击关闭回退（`installDialogClosedByFallback`）。
   - 顶层弹窗入/退场采用 `@starting-style` + `transition-property: opacity, scale, display, overlay;`，且 **`transition-behavior: allow-discrete;` 必须单独成行写在其他 `transition-*` 属性之后**。
3. **标本果点悬停预览（`popover="hint"` + `interestfor` + 锚点定位）**：
   - 果点按钮声明 `<button type="button" class="lp-fruit-dot" interestfor="fruit-hint-N" popovertarget="fruit-hint-N" popovertargetaction="show" aria-label="...">`——**必须显式指定 `popovertargetaction="show"`**，避免悬停已打开时点击反而关闭。
   - `position-area: block-start`、`position-try-fallbacks: flip-block`、`container-type: anchored` 与 `@container anchored(fallback: flip-block)` 严格包裹在 `@supports (position-area: block-start)` 内，提供 `@supports not (...)` 底部预览条回退。`popover="hint"` 自 Chrome 133 起已原生支持，低于 `minimum_chrome_version` `135`，因此无需任何降级回退。
4. **自适应输入框、中文 IME 防误触与 `:has()`**：
   - 140 字随手记 `<textarea>` 使用 `field-sizing: content; width: 100%; height: auto; min-block-size: 2lh; max-block-size: 5lh;`（必须保留显式 `width: 100%`）。
   - 所有监听 `Enter` 的输入控件先执行 `if (event.isComposing || event.keyCode === 229) return;` 防止中文拼音选词回车误提交。
   - 胶囊选中态（`.lp-capsule:has(input:checked)`）与建档校验（`.lp-field:has(:user-invalid)`）由纯 CSS `:has()` 驱动，并同步 `aria-invalid` 与 `#lp-announcer` 播报区。

---

## 3. 数据结构与三层本地记忆 Schema

所有核心数据默认 100% 存储在 `chrome.storage.local`（测试可通过 `createMemoryStorageArea` 注入内存桩）：

```typescript
export type CapsuleState = 'progress' | 'firefighting' | 'drift' | 'avoid' | 'recharge';
export type TimeSlot = 'morning' | 'midday' | 'afternoon' | 'evening' | 'lateNight';
export type DifficultyMode = 'cozy' | 'mirror' | 'hardcore'; // MVP 默认 'mirror'
export type VoicePackId = 'desk-buddy';
export type SupportedLocale = 'en' | 'zh';
export type LanguagePreference = 'auto' | SupportedLocale;

export interface SeedProfile {
  seedId: string;
  createdAt: number;
  vision: string;              // 1 个月向阳心愿
  dailyLever: string;          // 5–10 分钟最小启动动作
  antiVision: string;          // 最容易滑回的老套路
  voicePack: VoicePackId;
  difficultyMode: DifficultyMode;
  patchHistory: Array<{
    date: string;              // 本地日期 YYYY-MM-DD
    action: 'shrink' | 'reschedule' | 'replant';
    beforeSummary: string;
    afterSummary: string;
  }>;
  archivedSeeds?: Array<{
    vision: string;
    archivedAt: number;
    reason: string;
  }>;
}

export interface CheckInEntry {
  id: string;
  date: string;                // 本地日期 YYYY-MM-DD
  timestamp: number;
  slot: TimeSlot;
  state: CapsuleState;
  note?: string;               // 可选手打备注（限 140 字）
  isBonusLog?: boolean;        // 冷却期随手记或第 4 次以后补水
  yesterdayPatchAck?: boolean;
}

export interface DailyNoteRecord {
  date: string;
  dayNumber: number;
  isPruningNote: boolean;
  triggerId?: 'avoidance_streak' | 'firefighting_squeeze' | 'patch_friction' | 'semantic_friction';
  archetypeId: string;
  sourceMode: 'local' | 'chrome-ai' | 'byok-llm';
  aphorism: string;
  subNote: string;
  reflection: string;
  microPatch: string;
  patchAccepted: 'accepted' | 'skipped' | 'pending';
  openedAt?: number;
  pruningActionTaken?: 'shrink' | 'reschedule' | 'replant' | 'dismissed';
  shrinkSuggestion?: string;
  shrinkHint?: string;
  rescheduleHint?: string;
  replantHint?: string;
  pruningReason?: string;
  shownCardId?: string;
}

export interface MemoryDigest {
  lastActiveDate: string | null;
  totalActiveDays: number;
  lastPruningDate: string | null;
  slotDistribution: Record<TimeSlot, Partial<Record<CapsuleState, number>>>;
  recentCardIds: string[];     // 最近 16 张本地签文 ID，防相邻重复
  aiRollingSummary: string;    // AI 模式下浓缩的 <= 120 字近期习性侧写
}

export interface UserSettings {
  language?: LanguagePreference; // 'auto'（跟随浏览器）| 'en' | 'zh'
  firstNudgeTime: string;        // 默认 '09:30'，空字符串关闭首浇提醒
  cooldownMinutes: number;       // 默认 150，范围 120~180
  enableJitter: boolean;         // 默认 true（±15 分钟微随机抖动）
  enableNotifications: boolean;  // 默认 true
  aiProvider: 'off' | 'chrome-builtin' | 'openai-compatible';
  llmConfig?: {
    endpoint: string;
    model: string;
    apiKey: string;              // 仅存本地 chrome.storage.local，导出时自动脱敏为 '[REDACTED]'
  };
}
```

- **保留策略与隐私脱敏（`engine/storage.js`）**：`reconcileDayRollover()` 在本地午夜重置过期冷却、迁移昨日已收下的微补丁、识别无惩罚缺席状态，并执行 **14 天原始 `checkInLogs` 滑动清理** 与 **按日期清理超过 60 个自然日的 `dailyNotes`**（按天龄，不按张数）；`exportAllDataJson()` 会自动把 `llmConfig.apiKey` 脱敏为 `'[REDACTED]'`，`version` 字段取自 `chrome.runtime.getManifest().version`。所有“读-改-写”存储操作都在同一个 Web Locks 互斥锁（`navigator.locks`，锁名 `lifepatch-storage`）内执行，避免弹窗与 Service Worker 交错写入；打开中的弹窗会监听 `chrome.storage.onChanged`，在其他上下文完成跨日重置后自动刷新。

---

## 4. 核心引擎实现规范

### 4.1 中英双语 i18n 架构（`_locales/`、`engine/i18n.js`、`data/locales/ui.js`、`data/voice-packs/`）

1. **MV3 扩展清单本地化（`_locales/{en,zh_CN}/messages.json`）**：
   - `manifest.json` 声明 `"default_locale": "en"`，并通过 `__MSG_extName__`、`__MSG_extDescription__`、`__MSG_extActionTitle__` 引用 `_locales/en/messages.json` 与 `_locales/zh_CN/messages.json`。
2. **纯函数语言解析引擎（`engine/i18n.js`）**：
   - 导出 `SUPPORTED_LOCALES`（`['en', 'zh']`）、`LANGUAGE_PREFERENCES`（`['auto', 'en', 'zh']`）、`DEFAULT_LOCALE`（`'en'`）、`normalizeLocale(rawLocale)`、`detectBrowserLocale(globalScope = globalThis)`、`resolveLocale({ preferredLanguage, locale, globalScope })` 及 `toHtmlLang(locale)`（`'zh-CN'` 或 `'en'`）。
   - `detectBrowserLocale(globalScope)` **严格只读取传入的 `globalScope`**（依次检查 `chrome.i18n.getUILanguage()`、`navigator.languages[0]`、`navigator.language`），绝不泄露宿主全局 `navigator`。
   - `userSettings.language` 支持 `'auto' | 'en' | 'zh'`，默认 `'auto'` 自动跟随 Chrome 界面语言。
3. **双语 UI 字符串词典（`data/locales/ui.js`）**：
   - 零 DOM 纯数据模块，导出 `UI_COPY`（完整 `'en'` / `'zh'` 映射）、`getUiCopy(locale)` 与 `t(locale, key, vars)`，覆盖全部 HTML 静态文案、占位符、`aria-label`、`title`、校验报错、存档空态、标本提示卡、存储归档原因、匹配器原因摘要与设置控件。
4. **双语词包注册表（`data/voice-packs/index.js`）**：
   - `desk-buddy` 同时绑定中文主包 [desk-buddy.js](../../data/voice-packs/desk-buddy.js)（`DESK_BUDDY_PACK`）与英文地道包 [desk-buddy.en.js](../../data/voice-packs/desk-buddy.en.js)（`DESK_BUDDY_PACK_EN`），并为 `gentle-moss` 与 `zen-blade` 提供双语预览元数据。
   - 导出 `DEFAULT_VOICE_PACK_ID`、`DESK_BUDDY_PACK`、`DESK_BUDDY_PACK_EN`、`VOICE_PACK_REGISTRY`、`getVoicePack(voicePackId, locale)` 与 `listVoicePacks(locale)`。

### 4.2 本地时间引擎（`engine/time.js`）
- 优先使用 `Temporal`（`Temporal.Now.plainDateISO()`、`Temporal.PlainTime`、`Temporal.ZonedDateTime.until()` + `diff.sign <= 0`）与 `Intl.DurationFormat`，附 `<= 20` 行零依赖本地 `Date` 回退。
- **严禁**使用 `new Date().toISOString().split('T')[0]`（防止 `UTC+8` 凌晨 00:00–07:59 跨天错位）。
- 5 大本地时段：`morning`（`05:00–11:29`）、`midday`（`11:30–13:59`）、`afternoon`（`14:00–17:29`）、`evening`（`17:30–21:29`）、`lateNight`（`21:30–04:59`）。
- `formatCooldownRemaining()` 按激活语言（`'en'` / `'zh-CN'`）输出自然倒计时。

### 4.3 本地确定性轨迹匹配与修枝引擎（`engine/matcher.js`）
- **`classifyTodayArchetype(primaryLogs)`** 自上而下优先级瀑布：
  1. `progress >= 2` → `steady_growth`
  2. `avoid >= 2` → `fear_avoidance`
  3. `firefighting >= 2 && progress === 0` → `firefighting_drain`
  4. `drift >= 2 && progress === 0` → `autopilot_drift`
  5. `recharge >= 2` → `pure_recharge`
  6. 首条为 `progress | firefighting` 且末条为 `avoid | drift` → `busy_then_hide`
  7. 首条为 `avoid | drift` 且末条为 `progress` → `late_comeback`
  8. 其余情况 → `tug_of_war`
- **`selectNonRepeatingCard()`**：避开最近 `16` 张已展示 `cardId` 轮询选签。
- **`evaluatePruningNeed()`**：校验 5 个日历日冷却锁（`lastPruningDate`）后评估规则 1–3（`avoidance_streak`、`firefighting_squeeze`、`patch_friction`）。

### 4.4 双模 AI 桥接与双语 Prompt 规范（`engine/ai-bridge.js`）
- **Chrome 内置 `LanguageModel` API**：
  - 仅检测 `'LanguageModel' in globalScope`（禁用已废弃的 `window.ai` / `self.ai` / `aiLanguageModelOriginTrial`）。
  - `checkChromeAIAvailability()` 按当前激活语言（`['en']` 或 `['zh']`）探测可用性；当状态为 `'downloadable'` 或 `'downloading'` 时绝不自动下载，仅由用户点击触发 `downloadChromeAIModel({ onProgress })`。
  - 预热 `warmUpChromeAISession()`、克隆 `baseSession.clone()`、在 `finally` 中必调 `taskSession.destroy()`；结构化约束 `buildDailyNoteSchema(isPruningMode)` **刻意不含 `maxLength`**，向 `prompt()` 传入 `AbortSignal.timeout(8000)`。
- **BYOK OpenAI 兼容接口**：校验 HTTPS（允许 `localhost` / `127.0.0.1`），8 秒超时请求 JSON 输出并温和截断长度。
- **双语 Prompt 与语义卡点识别**：
  - 根据解析后的语言选择英文或中文 System/User Prompt 模板（死守「五不原则」与三段式 JSON 协议），`detectSemanticFrictionFromNotes()` 同时覆盖中英文阻塞信号词簇（疲劳、完美主义、打断、过载、刷屏循环）与重复短语。
  - 任意异常或超时无感静默回退 `buildLocalDailyNote()`；Popup 渲染全部使用 `.textContent` 并同步容器 `lang` 属性（`'en'` / `'zh-CN'`）。

---

## 5. Chrome Manifest V3 最小权限与运行时安全铁律

- **最小权限边界（`manifest.json`）**：
  - `"permissions": ["storage", "alarms", "notifications"]`；严禁 `tabs`、`activeTab`、`scripting`、`history`、`bookmarks`、`<all_urls>` 或 `content_scripts`。
  - `"optional_host_permissions": ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]`：两个 `http://` 条目仅用于本地 BYOK 服务（任意端口，如 Ollama、LM Studio）；仅在保存 BYOK 时请求目标 Origin 权限，且 **`chrome.permissions.request` 之前绝不能有任何 `await`**。
- **无状态 Service Worker（`background/service-worker.js`）**：
  - 5 类监听器（`onInstalled`、`onStartup`、`alarms.onAlarm`、`runtime.onMessage`、`notifications.onClicked`）必须在模块顶层同步注册；零模块级业务状态；禁用 `setTimeout` / `setInterval`。
  - 编排 3 枚命名闹钟（`lifepatch-midnight-reset`、`lifepatch-first-nudge`、`lifepatch-cooldown-ready`），按存储状态同步角标（`'💧'` / `'✦'` / `''`），并按语言解析通知文案。
- **图标实文件与全量自动化审计**：
  - [scripts/gen-icons.mjs](../../scripts/gen-icons.mjs) 生成真实 `16×16`、`48×48`、`128×128` RGBA PNG；
  - [scripts/verify-extension.mjs](../../scripts/verify-extension.mjs) 自动验证 Checks A–G（Manifest、PNG 尺寸、HTML CSP、CSS 现代原语、JS 静态安全、五不原则词包审查及全套 `node --test` 单测）。`tests/time-temporal.test.mjs` 会以 `--harmony-temporal` 在多个时区（含夏令时缺口与跳过午夜的时区）重新运行自身，断言 `engine/time.js` 每个函数在 `Temporal` 路径与 `Date` 兜底路径上的结果完全一致。
