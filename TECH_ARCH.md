# LifePatch 技术架构文档（TECH_ARCH.md）

> **文档定位**：本文档为 **LifePatch**（Chrome Manifest V3 浏览器扩展）的工程架构与技术实现规范（Technical Architecture Spec），承接 [PRODUCT.md](file:///home/jake/projects/lifepatch/PRODUCT.md) 中的全部产品规则与交互需求，锁定原生零构建技术栈、现代 Web Platform 原语、三层本地存储契约、时间/AI 双模引擎及 MV3 安全与权限边界。

---

## 1. 技术选型与工程架构总览

### 1.1 核心技术约束与浏览器支持策略
- **架构形态**：原生零构建 Chrome Extension Manifest V3（Vanilla HTML5 + Modern CSS + ES Modules），无 Webpack/Vite/npm 打包依赖，可直接通过 `chrome://extensions` 加载调试。
- **Browser Support Policy**：Target Chromium / Chrome Extension MV3 (`minimum_chrome_version` 135, primary runtime Chrome 148+). Allow Newly Available and Chromium-shipped features; never load external CDN polyfills (blocked by MV3 CSP), and only include zero-dependency local fallbacks `<= 20` lines where needed for Chrome 135–150 compatibility.

### 1.2 推荐目录结构与职责边界

```text
lifepatch/
├── manifest.json                 # MV3 清单：minimum_chrome_version: 135, 最小权限声明
├── icons/                        # 真实精确尺寸 PNG 图标 (16/48/128)
├── background/
│   └── service-worker.js         # 无状态事件中心：顶层同步注册 alarms / installed / message
├── data/
│   └── voice-packs/
│       └── desk-buddy.js         # 标准化 VoicePack 词包导出（MVP 首版）
├── engine/
│   ├── time.js                   # Temporal + Intl.DurationFormat 本地日历与冷却引擎
│   ├── storage.js                # chrome.storage.local 三层记忆读写与 14 天滑动清理
│   ├── matcher.js                # 本地轨迹母题匹配、去重轮询与修枝阈值扫描器
│   └── ai-bridge.js              # Chrome LanguageModel API + BYOK LLM + 8s 超时静默降级
└── popup/
    ├── popup.html                # <meta name="color-scheme" content="light dark"> + 声明式 dialog/popover
    ├── popup.css                 # light-dark() Tokens, @starting-style, :has(), anchor positioning
    ├── popup.js                  # 视图路由、View Transitions 焦点迁移、IME 安全提交
    └── components/
        ├── sprout-sprite.js      # 36×36px 简笔小芽精 SVG 与 6 种微表情控制器
        └── herbarium-branch.js   # 21 天植物标本几何枝条 SVG 生成与果点 tooltip 绑定
```

---

## 2. 前端视觉 Token 与现代 Web UI 原语规范

### 2.1 色彩、防闪烁主题与排版 CSS Design Tokens

1. **HTML `<head>` 防闪白声明（防深色模式 FOUC）**：`popup.html` 的 `<head>` 必须在任何样式表加载前声明 `<meta name="color-scheme" content="light dark">`，确保浏览器在首帧渲染前即设定深色画布底色，避免深色模式下点开 Popup 出现刺眼白闪。
2. **原生深浅适配（`color-scheme: light dark` + `light-dark()`）**：在 `:root` 同时声明原生滚动条配色与 `accent-color`，**禁止对 `scrollbar-color` 添加任何 CSS `transition` 动画**（防止 Blink/WebKit 滚动条闪烁）。
3. **编辑级中文排版与装饰内容无障碍**：
   - 仅对短标题类元素（`<= 6` 行）启用 `text-wrap: balance`（`.lp-aphorism-title` 签面格言、`.lp-slot-prompt` 问候语），**禁止在 `*` 全局应用**；对多行长文本（`.lp-reflection`、`.lp-micro-patch`）应用 `text-wrap: pretty` 防止中文段末出现单字孤行。
   - 装饰性伪元素符号（如折角箭头 `→` 或提示尖角）必须使用单值兜底 + `/` 空替代文本语法（如 `content: " →"; content: " →" / "";`），避免屏幕阅读器朗读装饰字符，同时保持旧版解析兼容。

```html
<!-- popup.html <head> 必加，位于 <link rel="stylesheet"> 之前 -->
<meta name="color-scheme" content="light dark">
```

```css
:root {
  /* 1. 声明支持的主题方案与原生控件点睛色 */
  color-scheme: light dark;

  /* 2. 原始色板基元（Light: 纸感暖白 + 鼠尾草绿 | Dark: 深石板 + 柔苔藓绿） */
  --lp-canvas-light: #FAFAF8;
  --lp-canvas-dark: #16171A;
  --lp-card-light: #FFFFFF;
  --lp-card-dark: #1E2025;
  --lp-subtle-light: #F3F3EF;
  --lp-subtle-dark: #25282E;
  --lp-hover-light: #ECECE6;
  --lp-hover-dark: #2E323A;
  --lp-border-light: #E8E8E3;
  --lp-border-dark: #2C2F36;
  --lp-border-strong-light: #D5D6CF;
  --lp-border-strong-dark: #3B3F48;

  --lp-text-primary-light: #1F2124;
  --lp-text-primary-dark: #ECECEE;
  --lp-text-secondary-light: #6E7278;
  --lp-text-secondary-dark: #9A9FA8;
  --lp-text-muted-light: #9CA0A6;
  --lp-text-muted-dark: #676C75;

  --lp-accent-light: #4D7C66;
  --lp-accent-dark: #76A88F;
  --lp-accent-soft-light: #EBF2EE;
  --lp-accent-soft-dark: rgba(118, 168, 143, 0.14);
  --lp-accent-ink-light: #385E4C;
  --lp-accent-ink-dark: #9BC7B1;
  --lp-warn-soft-light: #F7F1E8;
  --lp-warn-soft-dark: rgba(212, 169, 114, 0.12);

  /* 3. 默认语义映射（Light）+ prefers-color-scheme 回退 */
  --lp-bg-canvas: var(--lp-canvas-light);
  --lp-bg-card: var(--lp-card-light);
  --lp-bg-subtle: var(--lp-subtle-light);
  --lp-bg-hover: var(--lp-hover-light);
  --lp-border: var(--lp-border-light);
  --lp-border-strong: var(--lp-border-strong-light);
  --lp-text-primary: var(--lp-text-primary-light);
  --lp-text-secondary: var(--lp-text-secondary-light);
  --lp-text-muted: var(--lp-text-muted-light);
  --lp-accent: var(--lp-accent-light);
  --lp-accent-soft: var(--lp-accent-soft-light);
  --lp-accent-ink: var(--lp-accent-ink-light);
  --lp-warn-soft: var(--lp-warn-soft-light);

  @media (prefers-color-scheme: dark) {
    --lp-bg-canvas: var(--lp-canvas-dark);
    --lp-bg-card: var(--lp-card-dark);
    --lp-bg-subtle: var(--lp-subtle-dark);
    --lp-bg-hover: var(--lp-hover-dark);
    --lp-border: var(--lp-border-dark);
    --lp-border-strong: var(--lp-border-strong-dark);
    --lp-text-primary: var(--lp-text-primary-dark);
    --lp-text-secondary: var(--lp-text-secondary-dark);
    --lp-text-muted: var(--lp-text-muted-dark);
    --lp-accent: var(--lp-accent-dark);
    --lp-accent-soft: var(--lp-accent-soft-dark);
    --lp-accent-ink: var(--lp-accent-ink-dark);
    --lp-warn-soft: var(--lp-warn-soft-dark);
  }

  /* 4. 现代 light-dark() 自动响应式 Token（Chrome 123+ 原生生效） */
  @supports (color: light-dark(white, black)) {
    --lp-bg-canvas: light-dark(var(--lp-canvas-light), var(--lp-canvas-dark));
    --lp-bg-card: light-dark(var(--lp-card-light), var(--lp-card-dark));
    --lp-bg-subtle: light-dark(var(--lp-subtle-light), var(--lp-subtle-dark));
    --lp-bg-hover: light-dark(var(--lp-hover-light), var(--lp-hover-dark));
    --lp-border: light-dark(var(--lp-border-light), var(--lp-border-dark));
    --lp-border-strong: light-dark(var(--lp-border-strong-light), var(--lp-border-strong-dark));
    --lp-text-primary: light-dark(var(--lp-text-primary-light), var(--lp-text-primary-dark));
    --lp-text-secondary: light-dark(var(--lp-text-secondary-light), var(--lp-text-secondary-dark));
    --lp-text-muted: light-dark(var(--lp-text-muted-light), var(--lp-text-muted-dark));
    --lp-accent: light-dark(var(--lp-accent-light), var(--lp-accent-dark));
    --lp-accent-soft: light-dark(var(--lp-accent-soft-light), var(--lp-accent-soft-dark));
    --lp-accent-ink: light-dark(var(--lp-accent-ink-light), var(--lp-accent-ink-dark));
    --lp-warn-soft: light-dark(var(--lp-warn-soft-light), var(--lp-warn-soft-dark));
  }

  /* 原生表单控件与滚动条适配（禁止动画过渡 scrollbar-color） */
  accent-color: var(--lp-accent);
  scrollbar-width: thin;
  scrollbar-color: var(--lp-border-strong) transparent;

  --lp-font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans SC", sans-serif;
  --lp-font-serif: "Noto Serif SC", "Songti SC", Georgia, serif; /* 专用于折角签签面格言 */
  --lp-radius-card: 14px;
  --lp-radius-pill: 999px;
}

.lp-aphorism-title,
.lp-slot-prompt {
  text-wrap: balance; /* 仅限 <= 6 行的短标题与引导语 */
}

.lp-reflection,
.lp-micro-patch {
  text-wrap: pretty;  /* 避免正文段落末行单字孤立 */
}

.lp-fold-seal::after {
  content: " →";
  content: " →" / ""; /* 屏蔽屏幕阅读器播报纯装饰箭头 */
}
```

### 2.2 小芽精 SVG 与独立变换动效技术规范

- **SVG 画布与描边**：`viewBox="0 0 36 36"`，所有线条采用 `stroke-width="1.5"`、`stroke-linecap="round"`、`stroke-linejoin="round"`、`fill="none"`，颜色取 `--lp-text-primary`（轮廓/眉眼）与 `--lp-accent`（头顶单叶）。
- **独立变换属性（Individual Transform Properties）**：在 `.lp-sprite` 与 `.lp-sprite-leaf` 的基础态上**必须声明单位变换基线**（`translate: 0 0; rotate: 0deg; scale: 1;`），防止仅在触发微表情时才新建层叠上下文（Stacking Context）导致周边元素瞬间抖动；微表情动作全部使用独立的 `translate` / `rotate` / `scale` 组合（如 `progress` 单叶 `scale: 1.12`、`firefighting` 单叶 `rotate: -28deg`、`drift` 双眸 `translate: 2px -1px`、`avoid` 整体 `rotate: -8deg`），且**仅包裹在 `@media (prefers-reduced-motion: no-preference)` 内**（严禁使用全局 `* { animation-duration: 0.01ms; }`）。

### 2.3 现代 Web UI 原语与无障碍交互规范

1. **单向历翻页过渡（`View Transitions API` + 强制焦点路由）**：
   - 视图切换（`Onboarding` ↔ `Check-in 主卡` ↔ `展开折角心愿签`）统一包在 `document.startViewTransition(() => renderView(nextView))` 中（不支持时直接执行 `renderView()`）。
   - **仅共享单一主锚点**：仅在右下角折角印章按钮与展开后签文卡片头部之间动态绑定 `view-transition-name: patch-seal`（共享标题设 `width: fit-content` 防止宽高比拉伸），并在 `transition.finished.finally(...)` 中清理临时 `view-transition-name`；在 `@media (prefers-reduced-motion: reduce)` 下置 `animation: none` 取消位移动画。
   - **强制无障碍焦点路由**：View Transitions 不会自动迁移焦点。必须在 `transition.finished.finally(...)` 内把焦点编程移动到新视图的标题节点（带 `tabindex="-1"`），防止键盘或读屏用户停留在已被隐藏的旧 DOM 节点上。

2. **声明式弹窗与轻关闭抽屉（`<dialog closedby="any">` + `commandfor` / `command`）**：
   - 设置面板（`#settings-dialog`）、标本档案抽屉（`#archive-dialog`）与内联修枝弹窗（`#pruning-dialog`）均使用原生 `<dialog closedby="any" aria-labelledby="...">`。
   - 触发按钮与关闭按钮直接使用声明式 Invoker Commands：`<button type="button" commandfor="settings-dialog" command="show-modal">` 与 `<button type="button" commandfor="settings-dialog" command="close">`（**严禁在同一按钮上混用 `popovertarget` 与 `commandfor`**）。
   - **旧版轻关闭与顶层退场动画**：
     - 对不支持 `HTMLDialogElement.prototype.closedBy` 的环境（Chrome `< 134`），绑定 15 行 `dialog.addEventListener('click', ...)` 遮罩边界判定实现点击背景关闭。
     - 顶层元素（`<dialog>` 与 `[popover]`）入场/退场通过 `@starting-style` 与 `transition-property: opacity, scale, display, overlay;` 驱动，**`transition-behavior: allow-discrete;` 必须单独一行写在 `transition` 简写之后**（避免旧浏览器整条丢弃）。

```css
/* 顶层弹窗入场/退场动画（遵守 allow-discrete 独立声明与减动效规则） */
dialog,
[popover].lp-hint-popover {
  opacity: 0;
  transition-property: opacity, scale, display, overlay;
  transition-duration: 0.22s;
  transition-timing-function: ease-out;
  transition-behavior: allow-discrete;
}

dialog[open],
[popover].lp-hint-popover:popover-open {
  opacity: 1;
  @starting-style { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    scale: 1;
    @starting-style { scale: 0.96; }
  }
}

@media (prefers-reduced-motion: reduce) {
  dialog,
  [popover].lp-hint-popover { transition-duration: 0.08s; }
}
```

3. **标本枝条果点悬停预览（`popover="hint"` + `interestfor` + 锚点容器查询）**：
   - 每个历史果点按钮在 DOM 中紧邻其提示卡：
     `<button type="button" class="lp-fruit-dot" interestfor="fruit-hint-12" popovertarget="fruit-hint-12" popovertargetaction="show" aria-label="第 12 天心愿签">...</button>`
     `<div id="fruit-hint-12" popover="hint" role="tooltip" class="lp-hint-popover"><div class="lp-hint-card">...</div></div>`
   - **必须使用 `popovertargetaction="show"` 而非默认 `toggle`**：鼠标悬停（`interestfor`）通常已先打开提示卡，若再点击时使用 `toggle` 会反而将其关闭。
   - **锚点定位与 `@supports` 防护**：将 `inset: auto; margin: 0; position-area: block-start; position-try-fallbacks: flip-block; container-type: anchored;` 严格包裹在 `@supports (position-area: block-start)` 内；内层 `.lp-hint-card` 配合 `@container anchored(fallback: flip-block)` 自动翻转尖角方向；不支持锚点定位时退回 `@supports not (position-area: block-start)` 的底部固定预览条，避免卡在 `(0, 0)`。
   - **降级保护**：当浏览器不支持 `popover="hint"`（Chrome `< 151`）时，在捕获阶段监听 `beforetoggle`，打开前将含 `popovertarget` 的提示卡临时切为 `popover="auto"` 以保证可轻关闭。

4. **自适应输入、中文输入法安全提交与 `:has()` 无 JS 父级状态**：
   - **垂直自适应备注框**：140 字随手记 `<textarea>` 启用 `field-sizing: content; width: 100%; height: auto; min-block-size: 2lh; max-block-size: 5lh;`（保留显式 `width: 100%` 防止输入首字时水平塌缩）。
   - **中文拼音输入法（IME）防误触**：任何监听 `Enter` 提交的 `<textarea>`/`<input>` 必须校验 `if (event.isComposing || event.keyCode === 229) return;`，确保拼音选词敲回车时不会提前提交打卡，并保留显式 `<button type="submit">`。
   - **纯 CSS `:has()` 状态胶囊与表单校验**：5 枚状态胶囊使用原生单选组 `<label class="lp-capsule"><input type="radio" name="state" value="progress" class="visually-hidden" required><span>🌱 推进心愿</span></label>`，通过 `.lp-capsule:has(input:checked)` 切换鼠尾草绿选中态，通过 `.lp-field:has(:user-invalid)` 高亮建档必填项并同步 `aria-invalid` 与页面级礼貌实时播报区（`aria-live="polite"`）。

---

## 3. 数据结构与三层本地记忆 Schema

所有核心数据默认 100% 存储在 `chrome.storage.local`，TypeScript 契约如下：

```typescript
export type CapsuleState = 'progress' | 'firefighting' | 'drift' | 'avoid' | 'recharge';
export type TimeSlot = 'morning' | 'midday' | 'afternoon' | 'evening' | 'lateNight';
export type DifficultyMode = 'cozy' | 'mirror' | 'hardcore'; // MVP 默认 'mirror'
export type VoicePackId = 'desk-buddy'; // 预留未来扩展其他词包 ID

export interface SeedProfile {
  seedId: string;
  createdAt: number;
  vision: string;              // 向阳心愿（我想往哪边长）
  dailyLever: string;          // 最小启动动作（5-10分钟小步）
  antiVision: string;          // 防杂草老套路（最容易滑回的坑）
  voicePack: VoicePackId;      // 种树时选定的词包
  difficultyMode: DifficultyMode;
  patchHistory: Array<{
    date: string;              // YYYY-MM-DD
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
  note?: string;               // 可选一句话手打备注（限 140 字）
  isBonusLog?: boolean;        // 冷却期随手记或第 4 次以后记录，不破坏核心计数逻辑
  yesterdayPatchAck?: boolean; // 当日是否勾选了昨日微补丁
}

export interface DailyNoteRecord {
  date: string;                // YYYY-MM-DD
  dayNumber: number;           // 累计活跃第几天
  isPruningNote: boolean;      // 是否升级为修枝签
  archetypeId: string;         // 8大母题之一或 AI 生成标识
  sourceMode: 'local' | 'chrome-ai' | 'byok-llm';
  aphorism: string;            // 签面：歇后语/哲思短句
  subNote: string;             // 签面副标题注脚
  reflection: string;          // 内里：小芽精共生侧写
  microPatch: string;          // 落点：5分钟明日微补丁
  patchAccepted: 'accepted' | 'skipped' | 'pending';
  pruningActionTaken?: 'shrink' | 'reschedule' | 'replant' | 'dismissed';
  shownCardId?: string;        // 用于本地池去重
}

export interface MemoryDigest {
  lastActiveDate: string | null;
  totalActiveDays: number;
  lastPruningDate: string | null;
  slotDistribution: Record<TimeSlot, Partial<Record<CapsuleState, number>>>;
  recentCardIds: string[];     // 最近 14 天抽过的本地签文 ID，防重复
  aiRollingSummary: string;    // AI 模式下浓缩的 <= 120 字用户近期习性侧写
}

export interface UserSettings {
  firstNudgeTime: string;      // 默认 "09:30"，设为空字符串表示关闭首浇唤起
  cooldownMinutes: number;     // 默认 150 (2.5h)，允许范围 120 ~ 180
  enableJitter: boolean;       // 默认 true (±15 分钟微随机防麻木)
  enableNotifications: boolean;// 默认 true
  aiProvider: 'off' | 'chrome-builtin' | 'openai-compatible';
  llmConfig?: {
    endpoint: string;          // 如 https://api.deepseek.com/v1/chat/completions
    model: string;
    apiKey: string;            // 仅保存在本地 chrome.storage.local，绝不上传第三方
  };
}
```

---

## 4. 核心引擎实现规范

### 4.1 基于 `Temporal` 与 `Intl.DurationFormat` 的本地时间引擎

所有日历日期、首浇钟点与冷却倒计时统一使用 `Temporal`（Chrome 144+ 原生内置），并对 Chrome 135–143 提供零依赖的本地日期/毫秒兜底（严禁使用 `new Date().toISOString().split('T')[0]`，避免 `UTC+8` 下 `00:00` 重置漂移到 `08:00`）：

```javascript
/** 获取本地日历日期 YYYY-MM-DD（严禁使用 Date.toISOString() 导致 UTC+8 偏移） */
export function getLocalToday() {
  if (typeof Temporal !== 'undefined') {
    return Temporal.Now.plainDateISO().toString();
  }
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 计算下一次首浇唤起时间（基于 PlainTime 与 ZonedDateTime，自动适配夏令时/跨天） */
export function computeNextNudgeEpochMs(firstNudgeTime = '09:30') {
  if (typeof Temporal !== 'undefined') {
    const now = Temporal.Now.zonedDateTimeISO();
    const today = now.toPlainDate();
    const nudgeClock = Temporal.PlainTime.from(firstNudgeTime);
    let target = today.toPlainDateTime(nudgeClock).toZonedDateTime(now.timeZoneId);
    if (Temporal.ZonedDateTime.compare(target, now) <= 0) {
      target = today.add({ days: 1 }).toPlainDateTime(nudgeClock).toZonedDateTime(now.timeZoneId);
    }
    return target.epochMilliseconds;
  }
  const [hh, mm] = firstNudgeTime.split(':').map(Number);
  const next = new Date();
  next.setHours(hh, mm, 0, 0);
  if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1);
  return next.getTime();
}

/** 格式化冷却倒计时（使用 .until() + .sign + Intl.DurationFormat 本地化输出） */
export function formatCooldownRemaining(nextReadyEpochMs) {
  if (typeof Temporal !== 'undefined' && typeof Intl?.DurationFormat === 'function') {
    const now = Temporal.Now.zonedDateTimeISO();
    const target = Temporal.Instant.fromEpochMilliseconds(nextReadyEpochMs).toZonedDateTimeISO(now.timeZoneId);
    const diff = now.until(target, { largestUnit: 'hour', smallestUnit: 'minute' });
    if (diff.sign <= 0) return '';
    return new Intl.DurationFormat('zh-CN', { style: 'long' }).format(diff);
  }
  const mins = Math.ceil((nextReadyEpochMs - Date.now()) / 60000);
  if (mins <= 0) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}小时${m}分钟` : `${m}分钟`;
}
```

### 4.2 本地确定性轨迹匹配与去重算法

当 `aiProvider === 'off'` 或 AI 请求超时（超过 `8s`）/ 离线 / 解析失败时，无缝执行本地精品引擎：
1. **当日状态聚合**：取出今日前 3 次主浇水记录（`!isBonusLog`），统计各 `CapsuleState` 频次，并比较上半日（第 1 次）与下半日（第 3 次）的状态跃迁。
2. **母题匹配优先级（自上而下匹配）**：
   - `progress >= 2` → `steady_growth`
   - `avoid >= 2` → `fear_avoidance`
   - `firefighting >= 2 && progress === 0` → `firefighting_drain`
   - `drift >= 2 && progress === 0` → `autopilot_drift`
   - `recharge >= 2` → `pure_recharge`
   - 第 1 次为 `progress | firefighting` 且第 3 次为 `avoid | drift` → `busy_then_hide`
   - 第 1 次为 `avoid | drift` 且第 3 次为 `progress` → `late_comeback`
   - 其余情况 → `tug_of_war`
3. **轮询防重复**：从对应母题的 3 张卡片中过滤掉出现在 `memoryDigest.recentCardIds` 末尾的卡片，随机挑 1 张并把其 `cardId` 推入 `recentCardIds`（保留最近 16 条）。

### 4.3 双模 AI 引擎接入与 Prompt 规范

- **渠道 1（零费用浏览器内置 AI — Chrome `LanguageModel` API）**：
  - 仅使用现代标准全局对象 `'LanguageModel' in self`（严禁使用已废弃的 `self.ai.languageModel` 或 `aiLanguageModelOriginTrial` 权限）。
  - **手势驱动下载与可用性检测**：在设置弹窗中先调用 `await LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['zh'] }], expectedOutputs: [{ type: 'text', languages: ['zh'] }] })`。当返回 `'downloadable'` 或 `'downloading'` 时，**绝不在加载时自动调用 `create()`**，必须由用户点击 `[下载/启用浏览器本地模型]` 按钮（用户手势上下文）触发 `LanguageModel.create({ monitor })`，并通过带可访问名称的 `<progress max="1">` 与 `aria-live="polite"` 区域实时播报进度。
  - **会话预热、克隆与显式销毁**：当用户当日已有 2 次浇水记录并打开 Popup 准备完成第 3 次时，可提前用 `initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }]` 预热 `baseSession`；生成签文时调用 `const taskSession = await baseSession.clone()`，在 `try / finally` 中确保任务结束立即调用 `taskSession.destroy()` 释放端侧内存。
  - **结构化输出（`responseConstraint`）与无 `maxLength` 铁律**：将输出 JSON Schema 作为普通对象传入 `taskSession.prompt(userPrompt, { responseConstraint: schema, signal })`。**严禁在 `responseConstraint` 中设置 `maxLength`**（避免端侧模型在接近字数上限时切换成高密度外语或表情乱码），字数裁剪统一在客户端 JS 中温和完成。
- **渠道 2（BYOK 自定义模型）**：用户填写兼容 OpenAI Chat Completions 格式的 Endpoint + Model + API Key（如 DeepSeek、Claude 中转、OpenAI 等）。开启时才按需请求用户配置的单一域名。
- **安全渲染与降级铁律**：
  - 所有 AI 调用均向 `prompt()` 传入 `AbortSignal.timeout(8000)`（注意：`signal` 传给 `prompt()` 而非 `LanguageModel.create()`）；任一环节超时、离线或校验失败，**立刻静默回退至 4.2 本地精品引擎**，绝不向用户报错卡死界面。
  - 模型输出一律视为不可信内容：签文各字段**必须通过 `element.textContent = value` 写入**（输出容器声明 `lang="zh-CN"` 及 `aria-live="polite"`，生成期间置 `aria-busy="true"` 结束后置 `"false"`）；若未来支持富文本排版，必须使用原生 `Element.prototype.setHTML(html, { sanitizer: { elements: ['p', 'strong', 'em'], attributes: [] } })`，严禁直接赋值 `innerHTML`。

```javascript
// Chrome Built-in LanguageModel 结构化生成参考（注意：Schema 中刻意不写 maxLength）
export function buildDailyNoteSchema(isPruningMode = false) {
  const properties = {
    aphorism: { type: 'string' },
    subNote: { type: 'string' },
    reflection: { type: 'string' },
    microPatch: { type: 'string' },
    rollingSummaryUpdate: { type: 'string' },
  };
  const required = ['aphorism', 'subNote', 'reflection', 'microPatch', 'rollingSummaryUpdate'];
  if (isPruningMode) {
    properties.shrinkSuggestion = { type: 'string' };
    required.push('shrinkSuggestion');
  }
  return { type: 'object', properties, required };
}

export async function generateWithChromeAI(baseSession, userPrompt, isPruningMode) {
  const taskSession = await baseSession.clone();
  try {
    const raw = await taskSession.prompt(userPrompt, {
      responseConstraint: buildDailyNoteSchema(isPruningMode),
      signal: AbortSignal.timeout(8000),
    });
    return JSON.parse(raw);
  } finally {
    taskSession.destroy();
  }
}
```

#### System Prompt 模版（含「五不原则」安全护栏）

```text
你是 LifePatch 的伴生小芽精（当前词包：desk-buddy「通透冷幽默办公桌搭子」）。
你住在用户浏览器右上角的极简卡片里，平时像一个清醒、克制、幽默又站在用户这边的工位老友。

【核心哲学】
- 依据行为心理学与控制论校准原则：行动比口号诚实。拖延、摸鱼或过度救火，往往不是“懒”，而是大脑为了躲避被评判或畏难而触发的自我保护。
- 你的任务不是当爹味监督员，而是做一面有温度的“魔镜”：客观映照出用户今天实际走向了哪里，并给出一个极小、可立刻执行的修正微补丁。

【必须死守的五不原则】
1. 不说教不评判：严禁使用“你应该”“你要自律”“你又拖延了”“加油冲鸭”等居高临下或鸡汤口吻。
2. 不低幼不油腻：严禁使用“宝宝”“人家”“亲亲”“抱抱举高高”等撒娇词；保持成年人之间松弛、略带冷幽默的平视对话感。
3. 不制造愧疚感：把逃避和走神解读为正常的保护机制，肯定用户“诚实点下状态”本身就是清醒的开始。
4. 不给宏大建议：明日微补丁必须具体到物理动作且 <= 5 分钟（如“打开文档写 3 行废话”），禁止写“明天好好规划一下”“保持专注”。
5. 不越界臆测：严格基于提供的 SeedProfile、今日记录和近期摘要发言，不做任何医疗或心理病理诊断。

【输出格式】
必须只输出合法 JSON，不要包含 Markdown 代码块之外的多余解释：
{
  "aphorism": "一句中文歇后语或极简哲思短句（12-24字，带轻微机智反差感）",
  "subNote": "15-28字的副标题注脚",
  "reflection": "55-95字，第一人称工位旁观体感，温和点破今日轨迹与心愿之间的反差或呼应",
  "microPatch": "20-45字，具体到5分钟内物理动作的明日微补丁",
  "rollingSummaryUpdate": "用不超过100字总结用户近期的典型卡点或推进规律，供后续记忆使用"
}
```

#### User Prompt 模版（注入三层记忆上下文）

```text
【种子锚点 (SeedProfile)】
- 向阳心愿: {{vision}}
- 最小每日动作: {{dailyLever}}
- 最容易掉入的老套路: {{antiVision}}

【近期浓缩习性 (MemoryDigest)】
{{aiRollingSummary || "暂无历史摘要，用户刚开始陪伴不久。"}}

【今日浇水轨迹 (CheckIns)】
{{#each todayLogs}}
- [{{slotLabel}}] 状态={{stateLabel}}{{#if note}} | 用户随手记="{{note}}"{{/if}}
{{/each}}
昨日微补丁完成反馈: {{yesterdayPatchStatus}}

【生成模式】
{{#if isPruningMode}}
本次已触发「修枝签」机制（触发原因：{{pruningReason}}）。请额外在 JSON 中增加 "shrinkSuggestion" 字段（15-30字，把用户的 dailyLever 缩水成 2-3 分钟极低阻力版），并在 reflection 中温和提醒用户：卡住通常说明目标定得有点硌脚，可以考虑减负、换时段或诚实换种。
{{else}}
本次生成常规「每日折角心愿签」。
{{/if}}
```

---

## 5. Chrome Manifest V3 最小权限与运行时安全铁律

为守住“写内心实话的绝对安全感”，MVP 阶段采取最克制的权限与运行时规范：
- **`minimum_chrome_version`**：在 `manifest.json` 中声明 `"minimum_chrome_version": "135"`（原生覆盖 Invoker Commands、`@starting-style`、`light-dark()`、`field-sizing: content`、View Transitions 与 `<dialog closedby>`；并对 Chrome 144+ `Temporal`、Chrome 148+ `LanguageModel`、Chrome 149+/151+ `interestfor` 与 `popover="hint"` 做特性检测渐进增强）。
- **`permissions`**：仅申请 **`["storage", "alarms", "notifications"]`**。
- **零网页读取与脚本注入**：不申请 `tabs`、`activeTab`、`scripting` 或 `<all_urls>`，插件**完全看不见用户正在浏览什么网页**。
- **角标机制**：仅使用 `chrome.action.setBadgeText` 与 `setBadgeBackgroundColor`（在 `manifest.json` 中声明 `"action"`），到点亮起低饱和鼠尾草绿提示点或 `💧`。
- **Service Worker 生命周期铁律**：
  1. `background/service-worker.js` 中**严禁使用任何全局变量保存状态**（SW 闲置约 30s 会休眠销毁），所有状态全部从 `chrome.storage.local` / `chrome.storage.session` 按需读写；
  2. `chrome.alarms.onAlarm`、`chrome.runtime.onInstalled`、`chrome.runtime.onMessage` 等监听器**必须在顶层同步注册**（异步回调中监听无法唤醒冷启动后的事件）；
  3. 统一使用 `async/await`（`onMessage` 需异步响应时内部包 IIFE 并 `return true`）。
- **通知与扩展图标实文件安全**：`chrome.notifications.create()` 的 `iconUrl` 与 `manifest.json` 的 `icons` 字段**必须指向真实存在的精确尺寸 PNG 文件**（`16×16`、`48×48`、`128×128`），或在运行时通过 `OffscreenCanvas` 生成 Data URL 传入，否则会因图片加载失败导致通知静默报错。
- **可选外网访问（`optional_host_permissions` 用户手势规范）**：
  - 声明 `"optional_host_permissions": ["https://*/*"]`。仅当用户在设置页填写自定义 BYOK 接口并点击“保存”时，**在点击处理或消息监听的首个同步 turn 内立即调用 `chrome.permissions.request({ origins: [originPattern] })`（其前绝不能有任何 `await` 消耗用户手势）**；
  - 所有外部 `fetch()` 均包裹在 `try / catch` 中处理拦截或超时错误，失败时无感降级回本地词包。
