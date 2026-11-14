# AGENTS.md — LifePatch 工程与产品守则

本文档定义 `/home/jake/projects/lifepatch` 工作区的全局架构红线、Chrome Manifest V3 规范、现代 Web Platform 原语约束以及产品人格护栏。所有在此仓库中编写代码、修改文案或审查实现的 Agent 与开发者均须严格遵守。

---

## 1. 唯一事实来源（Single Sources of Truth）

任何需求或技术细节存在疑问时，按以下优先级查阅文档，**严禁自行臆造规则或回退到传统打卡/宠物养成套路**：

1. **[PRODUCT.md](file:///home/jake/projects/lifepatch/PRODUCT.md)**：产品定位、[blog.md](file:///home/jake/projects/lifepatch/blog.md) 控制论方法论映射、60 秒埋种与日间动态冷却闭环、按需修枝阈值、防社死视觉线框，以及 v1 `desk-buddy` 完整词包资产（预设词、15 条时段问候、20 条胶囊回响、24 张折角心愿签、4 张修枝签）。
2. **[TECH_ARCH.md](file:///home/jake/projects/lifepatch/TECH_ARCH.md)**：目录职责边界、CSS `light-dark()` Tokens、现代 Web UI 原语规范、`chrome.storage.local` 三层记忆 Schema、`Temporal` 时间引擎、本地确定性匹配器、双模 AI 桥接与 MV3 最小权限规范。
3. **[PLAN.md](file:///home/jake/projects/lifepatch/PLAN.md)**：MVP 分阶段实施路线图、单测矩阵与验收清单。
4. **[DESIGN.md](file:///home/jake/projects/lifepatch/DESIGN.md)**：早期合并版设计白皮书归档（若与 `PRODUCT.md` / `TECH_ARCH.md` 细节不一致，一律以前两者为准）。

---

## 2. 技术栈边界与浏览器支持策略

- **零构建原生架构（Zero-Build Vanilla Stack）**：
  - 仅使用 **Vanilla HTML5 + Modern CSS + 原生 ES Modules (`.js` / `.mjs`)**。
  - **严禁引入** Webpack、Vite、Rollup、Parcel、Babel、TypeScript 编译链、React/Vue/Svelte、Tailwind CSS 或任何运行时 npm 依赖，确保仓库根目录可直接通过 `chrome://extensions`「加载已解压的扩展程序」运行。
  - 如需类型标注，统一在 `.js` 文件中使用标准 JSDoc（`@typedef` / `@param` / `@returns`），严格对齐 [TECH_ARCH.md](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L230-L303) 的数据结构。
- **Browser Support**: Target Chromium / Chrome Extension MV3 (`minimum_chrome_version` 135, primary runtime Chrome 148+). Allow Newly Available and Chromium-shipped features; never load external CDN polyfills (blocked by MV3 CSP), and only include zero-dependency local fallbacks `<= 20` lines where needed for Chrome 135–150 compatibility.
- **本地开发与单测运行时**：
  - 当前宿主环境的 Node.js（v24.21.0）位于 `/home/jake/.nvm/versions/node/v24.21.0/bin/node`（非交互式 Shell 的默认 `PATH` 可能未加载 nvm）。运行脚本或 `node:test` 单元测试时，优先直接调用该绝对路径二进制文件。

---

## 3. 目录结构与模块解耦铁律

```text
lifepatch/
├── manifest.json                 # Chrome MV3 清单 (minimum_chrome_version: "135")
├── icons/                        # 精确尺寸 PNG 图标: icon-16.png, icon-48.png, icon-128.png
├── background/
│   └── service-worker.js         # 无状态事件中心 (ES Module)
├── data/
│   └── voice-packs/
│       ├── index.js              # 词包注册表与元数据 (含预留槽位 gentle-moss / zen-blade)
│       └── desk-buddy.js         # MVP 首版「通透冷幽默·办公桌搭子」完整词包资产
├── engine/
│   ├── time.js                   # Temporal + Intl.DurationFormat 本地日历与冷却引擎
│   ├── storage.js                # chrome.storage.local 三层记忆读写、跨日重置与 14 天清理
│   ├── matcher.js                # 8 大轨迹母题判定、16 卡去重轮询、按需修枝阈值扫描
│   └── ai-bridge.js              # Chrome LanguageModel + BYOK OpenAI 兼容接口 + 8s 静默降级
├── popup/
│   ├── popup.html                # <meta name="color-scheme" content="light dark"> + 声明式弹窗
│   ├── popup.css                 # light-dark() Tokens, @starting-style, :has(), anchor positioning
│   ├── popup.js                  # 视图状态机、View Transitions 焦点迁移、IME 安全输入
│   └── components/
│       ├── sprout-sprite.js      # 36×36px 1.5px 描边小芽精 SVG 与 6 种微表情控制器
│       └── herbarium-branch.js   # 21 天植物标本几何枝条 SVG 与果点悬停提示卡
├── scripts/                      # 零依赖构建辅助与校验脚本 (如图标生成、MV3 静态审计)
└── tests/                        # 基于 node:test 的纯逻辑与模拟环境单元测试
```

- **单向依赖红线**：`data/*` 与 `engine/*` **严禁引用 `document`、`window` 或任何 Popup DOM API**，确保它们可以在 `background/service-worker.js`、`popup/popup.js` 以及 Node.js `node:test` 环境中无差别运行。
- **话术与逻辑解耦**：所有面向用户的问候语、胶囊回响、预设词条与本地签文**必须从 `data/voice-packs/` 读取**，严禁把 `desk-buddy` 的文案硬编码进 `engine/` 或 `popup/` 组件逻辑。

---

## 4. Chrome Extension Manifest V3 强制红线

1. **纯净 MV3 清单**：必须使用 `"manifest_version": 3` 与 `"minimum_chrome_version": "135"`；严禁出现 `browser_action`、持久化 `background.page` 等 MV2 废弃字段。
2. **极小化权限边界（守住心理隐私安全感）**：
   - `"permissions"` **仅允许 `["storage", "alarms", "notifications"]`**。
   - **严禁申请** `tabs`、`activeTab`、`scripting`、`history`、`bookmarks` 或必选 `<all_urls>` 权限；**严禁注入任何 `content_scripts`**。插件绝不读取用户正在浏览的网页。
3. **无状态 Service Worker（`background/service-worker.js`）**：
   - **顶层同步监听**：`chrome.runtime.onInstalled`、`chrome.runtime.onStartup`、`chrome.alarms.onAlarm`、`chrome.runtime.onMessage`、`chrome.notifications.onClicked` **必须在模块顶层同步注册**，严禁嵌套在 `async` 函数或回调之后注册。
   - **零内存全局状态**：严禁使用模块级全局变量缓存业务状态（SW 闲置约 30 秒即休眠销毁）；所有状态读写必须经由 `chrome.storage.local`（或瞬态 `chrome.storage.session`）。
   - **禁用定时器**：严禁在 SW 中使用 `setTimeout` / `setInterval` 做定时调度，一律使用 `chrome.alarms`。
   - **异步消息约定**：统一使用 `async/await`；`chrome.runtime.onMessage` 如需异步调用 `sendResponse`，内部使用 `async` IIFE 包裹并在顶层同步 `return true`。
4. **CSP 与真实图标校验**：
   - HTML 中**严禁任何内联 `<script>` 或内联事件属性**（如 `onclick`、`onsubmit`），所有交互统一在外部模块 JS 中绑定或使用原生声明式属性（`commandfor` / `popovertarget`）。
   - `manifest.json` 的 `icons` / `action.default_icon` 与 `chrome.notifications.create()` 的 `iconUrl` **必须指向真实存在且像素尺寸严格匹配的 PNG 文件**（`16×16`、`48×48`、`128×128`），严禁引用缺失路径或尺寸不符的图片。
5. **BYOK 可选域名授权的用户手势铁律**：
   - 在 `manifest.json` 声明 `"optional_host_permissions": ["https://*/*"]`。
   - 当用户在设置面板启用 `openai-compatible` 自定义接口并点击保存时，**必须在点击事件处理函数的首个同步执行栈内立即调用 `chrome.permissions.request({ origins: [originPattern] })`**——在此调用之前**绝不能有任何 `await` 语句**（如提前 `await chrome.storage.local.get(...)` 会消耗用户手势上下文并导致 Chrome 直接拒绝弹窗报错）。

---

## 5. 现代 Web Platform 与无障碍实现红线

### 5.1 主题、色彩与排版（`popup.html` / `popup.css`）
- **首帧防闪白（No Dark-Mode FOUC）**：`popup.html` 的 `<head>` 中必须在 `<link rel="stylesheet">` **之前**声明 `<meta name="color-scheme" content="light dark">`。
- **响应式语义色板**：`:root` 声明 `color-scheme: light dark;`、`accent-color: var(--lp-accent);`、`scrollbar-width: thin; scrollbar-color: var(--lp-border-strong) transparent;`，并使用 `light-dark()` 定义全部语义 Token（保留 `@media (prefers-color-scheme: dark)` 兜底，详见 [TECH_ARCH.md](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L55-L147)）。**严禁对 `scrollbar-color` 添加任何 CSS `transition`**。
- **中文排版与读屏降噪**：
  - `text-wrap: balance` **仅限用于 `<= 6` 行的短标题与引导语**（`.lp-aphorism-title`、`.lp-slot-prompt`），严禁全局应用；多行正文（`.lp-reflection`、`.lp-micro-patch`）使用 `text-wrap: pretty`。
  - 纯装饰性伪元素字符必须提供空读屏替代文本并保留旧语法回退：`content: " →"; content: " →" / "";`。

### 5.2 本地日历与冷却时间引擎（`engine/time.js`）
- **严禁 UTC 零点漂移 Bug**：每日进度必须在**用户本地时间 `00:00`** 重置。**绝对禁止**使用 `new Date().toISOString().split('T')[0]` 获取当日日期（在 `UTC+8` 时区会导致早上 `08:00` 才重置）。
- **优先使用 `Temporal` 与 `Intl.DurationFormat`**：使用 `Temporal.Now.plainDateISO()`、`Temporal.PlainTime`、`Temporal.ZonedDateTime.until()`（检查 `diff.sign <= 0`）配合 `new Intl.DurationFormat('zh-CN', { style: 'long' })`，并保留 [TECH_ARCH.md](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L314-L360) 中 `<= 20` 行的零依赖本地 `Date` 回退逻辑。

### 5.3 双模 AI 引擎与不可信输出防护（`engine/ai-bridge.js`）
- **Chrome 内置 `LanguageModel` 规范**：
  - 仅检测全局 `'LanguageModel' in self`（**严禁**使用已废弃的 `window.ai.languageModel` 或 `aiLanguageModelOriginTrial`）。
  - 先调用 `LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['zh'] }], expectedOutputs: [{ type: 'text', languages: ['zh'] }] })`；当状态为 `'downloadable'` 或 `'downloading'` 时，**绝不在页面加载时自动触发下载**，必须由用户在设置中点击明确按钮触发 `LanguageModel.create({ monitor })`，并通过带标签的 `<progress max="1">` 与 `aria-live="polite"` 展示下载进度。
  - 会话通过 `initialPrompts` 注入 System Prompt，单次生成调用 `await baseSession.clone()`，并在 `try ... finally` 中确保执行 `taskSession.destroy()`。
  - 结构化输出使用 `responseConstraint: schema` 对象，**Schema 中严禁设置 `maxLength`**（防止端侧模型临近长度上限时吐出高密度外语或乱码表情）；字数收敛在 JS 端温和截断。
- **8 秒超时与静默降级铁律**：
  - 向 `taskSession.prompt(userPrompt, { responseConstraint, signal: AbortSignal.timeout(8000) })` 及外部 BYOK `fetch(..., { signal: AbortSignal.timeout(8000) })` 传入超时信号（注意：`signal` 传给 `prompt()` 而非 `create()`）。
  - 任何超时、网络离线、权限拒绝或 JSON 字段缺失，**必须无感静默回退至 `engine/matcher.js` 本地精品签文池**，严禁弹窗报错阻塞用户看签。
- **防 XSS 渲染红线**：AI 生成字段与用户手打备注一律通过 `element.textContent = value` 渲染（容器标注 `lang="zh-CN"` 与 `aria-live="polite"`，生成中置 `aria-busy="true"`），**严禁使用 `innerHTML`**。

### 5.4 交互原语、动效与输入无障碍（`popup/`）
- **单向历翻页过渡（View Transitions）**：
  - 视图切换统一走 `document.startViewTransition(() => renderView(next))`（带特性检测回退）。
  - 仅在右下角折角印章与签文卡片标题之间共享单一 `view-transition-name: patch-seal`（标题设 `width: fit-content`），过渡完成后立即在 `transition.finished.finally()` 中清理临时名称，并**编程将焦点移动到新视图的 `tabindex="-1"` 主标题上**。
- **声明式 `<dialog>` 与顶层动画**：
  - 设置、标本档案与修枝微调弹窗统一使用 `<dialog closedby="any" aria-labelledby="...">` 搭配 `<button type="button" commandfor="..." command="show-modal | close">`（**严禁在同一按钮上同时放置 `popovertarget` 和 `commandfor`**），并为 Chrome `< 134` 补充 `<= 15` 行的点击遮罩边界关闭回退。
  - `<dialog>` 与 `[popover]` 退场动画采用 `@starting-style` + `transition-property: opacity, scale, display, overlay;`，**`transition-behavior: allow-discrete;` 必须单独成行写在其他 `transition-*` 属性之后**。
- **标本果点悬停预览（`popover="hint"` + Anchor Positioning）**：
  - 果点按钮声明 `<button type="button" class="lp-fruit-dot" interestfor="fruit-hint-N" popovertarget="fruit-hint-N" popovertargetaction="show" aria-label="...">`——**必须显式指定 `popovertargetaction="show"`**，避免悬停已打开时点击反而关闭。
  - CSS 锚点定位（`position-area: block-start; position-try-fallbacks: flip-block; container-type: anchored;` 与 `@container anchored(fallback: flip-block)`）必须包裹在 `@supports (position-area: block-start)` 中，并提供 `@supports not (...)` 底部预览条回退与 Chrome `< 151` 的 `beforetoggle` `popover="auto"` 降级。
- **自适应输入框与中文 IME 防误触**：
  - 140 字随手记 `<textarea>` 使用 `field-sizing: content; width: 100%; height: auto; min-block-size: 2lh; max-block-size: 5lh;`（**必须保留显式 `width: 100%`** 防止空内容水平塌缩）。
  - 所有监听 `Enter` 快捷键的输入控件**必须先拦截 `if (event.isComposing || event.keyCode === 229) return;`**，防止中文拼音选词回车误触提交。
- **`:has()` 状态驱动与独立变换动效**：
  - 5 枚状态胶囊使用原生 `<input type="radio">` + `.lp-capsule:has(input:checked)` 控制选中样式；建档校验使用 `.lp-field:has(:user-invalid)` 并同步更新 `aria-invalid` 与礼貌播报区。
  - 小芽精 `.lp-sprite` 与 `.lp-sprite-leaf` 基础态必须预先声明单位变换基线 `translate: 0 0; rotate: 0deg; scale: 1;`（防止触发动画瞬间新建层叠上下文引起抖动）；所有位移/缩放微表情必须包裹在 `@media (prefers-reduced-motion: no-preference)` 内（**严禁**写 `* { animation-duration: 0.01ms !important; }`）。

---

## 6. 产品美学与文案人格红线（「五不原则」）

### 6.1 工位防社死视觉底线
- **画布尺寸**：Popup 固定宽度 **`360px`**，自适应高度控制在 **`440px ~ 520px`**，严禁出现横向滚动条。
- **气质锚点**：**Linear + Notion AI + 单向历**。低饱和鼠尾草绿（Light `#4D7C66` / Dark `#76A88F`）、暖白纸感/深石板底色、`36×36px` `1.5px` 极细描边小芽精、`21` 天植物标本几何枝条、右下角日历折角印章。
- **绝对禁用元素**：卡通宝箱爆炸动效、高饱和草地/粉红爱心、游戏式血条/经验条（`XP` / `LV.9`）、`连续打卡 N 天` 连胜徽章、断签红色感叹号或植物枯萎死亡画面。

### 6.2 话术与 AI Prompt 必须死守的「五不原则」
1. **不说教不评判**：严禁出现“你应该”“你要自律”“你又拖延了”“加油冲鸭”等爹味监督或廉价鸡汤。
2. **不低幼不油腻**：严禁出现“宝宝”“人家”“亲亲”“抱抱举高高”等低幼撒娇词，保持成年工位老友间松弛、通透、略带冷幽默的平视感。
3. **不制造愧疚感**：哪怕用户连点“无意识摸鱼”或“卡住逃避”，甚至连续几天未打开插件，也一律给予温和接纳（把诚实看见状态本身视为校准的起点）。
4. **不给宏大建议**：所有「明日微补丁」必须具体到 **5 分钟内可完成的物理动作**（如“打开文档先敲 3 行废话”），禁止“明天做好时间规划”之类的空话。
5. **不越界臆测**：严格基于用户的 `SeedProfile`、打卡轨迹与手打随手记回应，绝不做任何医疗或心理病理贴标签。

---

## 7. 交付前自检清单（Definition of Done）

每次完成功能开发或修改后，Agent 必须在结束回合前逐项确认：

- [ ] **单测全绿**：执行 `/home/jake/.nvm/versions/node/v24.21.0/bin/node --test tests/*.test.mjs` 全部通过。
- [ ] **MV3 与图标合规**：`manifest.json` 合法且所有引用文件路径存在；`icons/icon-{16,48,128}.png` 为真实 PNG 且宽高像素精确对应。
- [ ] **CSP 零违规**：全局扫描 `.html` 无内联 `<script>` 与 `on*=` 属性；全局扫描 `.js` 无动态 `innerHTML` 注入。
- [ ] **时区与手势安全**：代码中无 `toISOString().split('T')[0]`；`chrome.permissions.request` 与 `LanguageModel.create` 下载分支之前无前置 `await`。
- [ ] **无障碍与动效合规**：`<head>` 含 `<meta name="color-scheme" content="light dark">`；`View Transitions` 含焦点路由；IME `isComposing` 已拦截；`prefers-reduced-motion` 已覆盖。
