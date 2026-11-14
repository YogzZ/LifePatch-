# LifePatch MVP 研发实施计划（PLAN.md）

> **目标产物**：一个零构建依赖、可直接通过 `chrome://extensions`「加载已解压的扩展程序」运行并通过全套单测与 MV3 合规审计的 **LifePatch v0.1.0 MVP**。  
> **规范依据**：所有功能细节对齐 [PRODUCT.md](file:///home/jake/projects/lifepatch/PRODUCT.md)，技术原语与接口契约对齐 [TECH_ARCH.md](file:///home/jake/projects/lifepatch/TECH_ARCH.md)，红线守则对齐 [AGENTS.md](file:///home/jake/projects/lifepatch/AGENTS.md)。

---

## 0. MVP 范围锚定与模块依赖拓扑

### 0.1 MVP 交付范围边界
- **默认且完整实现的档位与词包**：`difficultyMode: 'mirror'`（温和魔镜档）+ `voicePack: 'desk-buddy'`（「通透冷幽默 · 办公桌搭子」全量内置词包：12 枚建档预设、15 条时段问候、20 条胶囊即时回响、24 张折角心愿签、4 张修枝签）。
- **架构预留槽位**：建档页展示 `gentle-moss` 与 `zen-blade` 两个置灰可预览词包槽位；数据结构保留 `cozy` / `hardcore` 档位枚举。
- **双模智能底座**：默认零配置离线运行（本地确定性轨迹引擎 `matcher.js`），设置页支持按需开启 **Chrome 内置 `LanguageModel`** 或 **BYOK OpenAI 兼容接口**（8 秒超时无感回退本地引擎）。

### 0.2 模块依赖与可并行拓扑

```mermaid
flowchart LR
    P0["Phase 0: Skeleton, PNG Icons & manifest.json"] --> P1A["Phase 1A: data/voice-packs/"]
    P0 --> P1B["Phase 1B: engine/time.js"]
    P1A --> P1C["Phase 1C: engine/storage.js & engine/matcher.js"]
    P1B --> P1C
    P1C --> P2["Phase 2: engine/ai-bridge.js"]
    P1C --> P3["Phase 3: background/service-worker.js"]
    P1A --> P4["Phase 4: popup.css & SVG Components"]
    P2 --> P5["Phase 5: popup.html & popup.js"]
    P3 --> P5
    P4 --> P5
    P5 --> P6["Phase 6: MV3 Audit & Manual Smoke Tests"]
```

> **本地执行提示**：本机 Node.js v24.21.0 位于 `/home/jake/.nvm/versions/node/v24.21.0/bin/node`。计划中所有脚本执行与 `node --test` 验证统一直接调用该二进制文件，无需安装任何第三方 npm 包。

---

## Phase 0：工程骨架、精确像素 PNG 图标与 `manifest.json`

### 目标
搭建符合 Chrome Manifest V3 规范的零构建目录骨架，生成尺寸精确匹配的极简鼠尾草绿图标文件，使扩展从第 0 阶段起即可无报错加载进 `chrome://extensions`。

### 交付文件与实现任务
- [ ] **`scripts/gen-icons.mjs` + `icons/icon-{16,48,128}.png`**：
  - 使用 Node.js 内置 `node:zlib` 与 `node:fs` 编写零外部依赖 PNG 编码脚本，生成 `16×16`、`48×48`、`128×128` 三张真实 RGBA PNG 图标。
  - 视觉设计：圆角深石板/暖灰底块配低饱和鼠尾草绿（`#4D7C66` / `#76A88F`）极简芽叶几何图形，严格契合工位防社死调性。
- [ ] **`manifest.json`**：
  - 声明 `"manifest_version": 3`、`"name": "LifePatch"`、`"version": "0.1.0"`、`"minimum_chrome_version": "135"`。
  - 声明 `"permissions": ["storage", "alarms", "notifications"]` 与 `"optional_host_permissions": ["https://*/*"]`（零 `tabs`、零 `scripting`、零 `content_scripts`）。
  - 配置 `"background": { "service_worker": "background/service-worker.js", "type": "module" }`。
  - 配置 `"action"`（`default_title`、`default_popup: "popup/popup.html"`、`default_icon` 映射 `16/48/128`）及顶层 `"icons"`。
- [ ] **最小占位入口**：创建最小合法的 `background/service-worker.js` 与 `popup/popup.html` 占位壳，供后续阶段逐步填充。

### 阶段验收标准
- 运行 `/home/jake/.nvm/versions/node/v24.21.0/bin/node scripts/gen-icons.mjs` 成功生成三张图标。
- 校验三张 PNG 的文件头签名（`89 50 4E 47`）及 `IHDR` 块宽高精确等于 `16×16`、`48×48`、`128×128`，且 `manifest.json` 所有引用路径真实存在。

---

## Phase 1：可插拔词包数据层与纯逻辑核心引擎（`data/` + `engine/`）

### 目标
在不依赖任何浏览器 DOM 的前提下，完整实现 v1 词包资产库、本地日历与动态冷却引擎、三层存储状态机以及轨迹匹配/修枝判定算法，并通过单元测试 100% 锁定业务规则。

### 交付文件与实现任务
- [ ] **`data/voice-packs/desk-buddy.js` & `data/voice-packs/index.js`**：
  - 完整结构化录入 [PRODUCT.md 第 5 节](file:///home/jake/projects/lifepatch/PRODUCT.md#L255-L396) 全部文案资产：
    1. 6 组 `vision` 预设词条（含配对的默认 `dailyLever` 建议）+ 6 枚 `antiVision` 老套路胶囊；
    2. 5 大时段（`morning` / `midday` / `afternoon` / `evening` / `lateNight`）× 3 条微问候（共 15 条）；
    3. 5 类状态胶囊（`progress` / `firefighting` / `drift` / `avoid` / `recharge`）× 4 条冷幽默即时回响（共 20 条）；
    4. 8 大轨迹母题（`steady_growth`、`autopilot_drift`、`firefighting_drain`、`fear_avoidance`、`busy_then_hide`、`late_comeback`、`pure_recharge`、`tug_of_war`）× 3 套完整三段式折角心愿签（共 24 张，每张分配稳定唯一 `cardId`，如 `db-sg-01`）；
    5. 4 套按需修枝签模板（对应 `avoidance_streak`、`firefighting_squeeze`、`patch_friction`、`semantic_friction`）及零惩罚隔日休眠问候语。
  - `data/voice-packs/index.js` 导出 `getVoicePack(id)` 与 `listVoicePacks()`（包含 `desk-buddy` 可用态，以及 `gentle-moss`、`zen-blade` 两条 `available: false` 的试听预览元数据）。
- [ ] **`engine/time.js`**（严格遵循 [TECH_ARCH.md 第 4.1 节](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L310-L361)）：
  - `getLocalToday(now?)`：优先 `Temporal.Now.plainDateISO().toString()`，带本地 `getFullYear/getMonth/getDate` 兜底（严禁 `toISOString()`）。
  - `getCurrentTimeSlot(now?)`：按本地小时映射 5 大时段（`05:00–10:59` `morning`，`11:00–13:59` `midday`，`14:00–17:59` `afternoon`，`18:00–21:59` `evening`，`22:00–04:59` `lateNight`）。
  - `computeNextMidnightEpochMs(now?)` 与 `computeNextNudgeEpochMs(firstNudgeTime)`：基于 `Temporal.PlainTime` 与 `ZonedDateTime` 计算下一次触发毫秒戳。
  - `computeCooldownReadyEpochMs({ nowMs, cooldownMinutes, enableJitter })`：支持 `120–180` 分钟基准及可选 `±15` 分钟伪随机抖动。
  - `formatCooldownRemaining(nextReadyEpochMs)`：优先 `ZonedDateTime.until()` + `diff.sign` + `Intl.DurationFormat('zh-CN', { style: 'long' })`，含 `< 20` 行中文兜底。
  - `daysBetweenPlainDates(startDateStr, endDateStr)`：用于 14 天清理窗口与 5 天修枝冷却锁计算。
- [ ] **`engine/storage.js`**：
  - 封装支持依赖注入存储后端（默认 `chrome.storage.local`，单测可注入内存对象）的异步读写层。
  - 实现默认初始化值（`userSettings`、`memoryDigest`）与核心动作函数：
    - `saveSeedProfile(input)`（新建或「坦诚换种」归档旧种子至 `archivedSeeds`）；
    - `reconcileDayRollover(todayDate)`（跨本地 `00:00` 时：检测昨日是否有未领/已领 `microPatch` 转为今日顶部回访项；若隔日或多日未打卡，返回 `missedDayPeacefulNotice: true`，零惩罚、零清零警告；滑动清理超过 14 天的原始 `checkInLogs`）；
    - `recordCheckIn({ state, note, isBonusLog, yesterdayPatchAck })`（区分前 3 次主浇水与冷却期随手记/第 4+ 次自由补水，更新 `memoryDigest.slotDistribution` 与 `totalActiveDays`，计算 `nextReadyEpochMs`）；
    - `saveDailyNote(noteRecord)`、`respondToMicroPatch(date, decision)`、`applyPruningRepair({ action, payload })`（写入 `SeedProfile.patchHistory` 并更新 `memoryDigest.lastPruningDate`）。
- [ ] **`engine/matcher.js`**：
  - `classifyTodayArchetype(primaryLogs)`：按 [TECH_ARCH.md 第 4.2 节](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L367-L375) 优先级瀑布返回 8 大母题 ID。
  - `selectCardWithoutRepeat(cards, recentCardIds)`：过滤最近 16 条已展示 `cardId` 后抽选并返回更新后的队列。
  - `detectPruningNeed({ checkInLogs, dailyNotes, memoryDigest, todayDate })`：检查 5 个日历日冷却锁（`lastPruningDate`），依次评估规则 1（近 3 活跃日 `avoid + drift >= 60%`）、规则 2（近 4 活跃日 `firefighting >= 70% && progress === 0`）、规则 3（连续 2 次收下微补丁但次日 `progress === 0`）。
- [ ] **`tests/engine.test.mjs`**：
  - 覆盖本地午夜边界（模拟 `UTC+8` 凌晨 `00:15` 不误判为前一天）、8 大母题全部分支、连续 15 天抽签无相邻重复、14 天日志滑动清理、隔日缺席零惩罚提示、3 类确定性修枝触发器及 5 天冷却锁拦截。

### 阶段验收标准
- 运行 `/home/jake/.nvm/versions/node/v24.21.0/bin/node --test tests/engine.test.mjs` 全部用例 100% 通过。

---

## Phase 2：双模 AI 桥接与 8 秒静默降级引擎（`engine/ai-bridge.js`）

### 目标
在离线确定性引擎之上叠加可选的端侧 `LanguageModel` 与 BYOK 自定义大模型能力，确保任何异常、超时或离线场景都在 8 秒内静默回退至本地词包。

### 交付文件与实现任务
- [ ] **`engine/ai-bridge.js`**（严格遵循 [TECH_ARCH.md 第 4.3 节](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L378-L473)）：
  - **内置模型可用性与手势下载助手**：
    - `getChromeAIStatus()`：检查 `'LanguageModel' in self`，调用 `LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['zh'] }], expectedOutputs: [{ type: 'text', languages: ['zh'] }] })`。
    - `triggerChromeAIDownload(onProgress)`：**仅限用户点击下载按钮时调用**，通过 `LanguageModel.create({ monitor(m) { m.addEventListener('downloadprogress', ...) } })` 回传 `[0, 1]` 进度。
  - **会话生命周期管理**：
    - 支持在第 2 次浇水后预热 `baseSession`（传入含「五不原则」的 `initialPrompts`）；生成时 `const taskSession = await baseSession.clone()`，并在 `finally` 中必调 `taskSession.destroy()`。
  - **Prompt 组装与语义卡点检测**：
    - 按模板注入 `SeedProfile`、`memoryDigest.aiRollingSummary`、今日 `checkInLogs`（含随手记）与昨日微补丁完成状态；支持规则 4（近 5 天手打备注重复出现同类情绪/执行阻力时升级修枝建议）。
  - **统一生成入口 `generateDailyPatchNote(context)`**：
    - `aiProvider === 'off'`：直接走 `matcher.js`（`sourceMode: 'local'`）；
    - `aiProvider === 'chrome-builtin'`：使用无 `maxLength` 的 `responseConstraint` JSON Schema + `AbortSignal.timeout(8000)` 调用 `taskSession.prompt()`；
    - `aiProvider === 'openai-compatible'`：使用 `fetch(endpoint, { signal: AbortSignal.timeout(8000), ... })` 请求 JSON 输出；
    - 对返回结果做纯文本类型校验与温和长度收敛，提取 `rollingSummaryUpdate`（裁剪至 `<= 120` 字）更新 `memoryDigest`；任一步骤抛错或字段残缺则立即 `catch` 并回退至 `matcher.js` 本地签文。
- [ ] **`tests/ai-bridge.test.mjs`**：
  - 通过注入模拟 `self.LanguageModel` 与 `globalThis.fetch`，测试：正常结构化生成、Schema 不含 `maxLength` 断言、`taskSession.destroy()` 在成功/抛错双路径均被调用、超过超时或返回损坏 JSON 时无报错静默回退至 `sourceMode: 'local'`。

### 阶段验收标准
- 运行 `/home/jake/.nvm/versions/node/v24.21.0/bin/node --test tests/ai-bridge.test.mjs` 全部用例 100% 通过。

---

## Phase 3：无状态后台 Service Worker 与闹钟/通知编排（`background/`）

### 目标
实现完全无全局变量、耐受 30 秒休眠重启的 MV3 后台事件中心，精准驱动每日 `00:00` 重置、默认 `09:30` 首浇轻唤起、`2.5h` 动态冷却唤醒及鼠尾草绿水滴角标。

### 交付文件与实现任务
- [ ] **`background/service-worker.js`**（严格遵循 [TECH_ARCH.md 第 5 节](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L477-L491)）：
  - **顶层同步注册全部监听器**：`chrome.runtime.onInstalled`、`chrome.runtime.onStartup`、`chrome.alarms.onAlarm`、`chrome.runtime.onMessage`、`chrome.notifications.onClicked`。
  - **三枚命名闹钟编排（`syncAllAlarms()`）**：
    1. `lifepatch-midnight-reset`：指向下一个本地 `00:00`，到点调用 `reconcileDayRollover()`、清空过期冷却并重算次日闹钟；
    2. `lifepatch-first-nudge`：当 `userSettings.firstNudgeTime` 非空时指向当日/次日该时刻；触发时若未埋种或当日主浇水计数 `> 0`，静默跳过绝不打扰；否则点亮角标 `"💧"`（底色 `#4D7C66`）并按开关发送克制系统通知（`iconUrl: chrome.runtime.getURL('icons/icon-128.png')`）；
    3. `lifepatch-cooldown-ready`：在第 1 次或第 2 次主浇水后按 `nextReadyEpochMs` 注册单次 `when` 闹钟；冷却结束点亮 `"💧"` 角标并发送搭子口吻轻通知。
  - **角标状态同步（`syncActionBadge()`）**：
    - 待浇水且不在冷却中：`badgeText = '💧'`，`#4D7C66`；
    - 冷却期内：`badgeText = ''`；
    - 当日已满 `3/3` 且今日折角签尚未翻阅：`badgeText = '✦'`（翻阅后清零为 `''`）。
  - **Popup 通信协议**：处理 `{ type: 'LP_SYNC_STATE' }`、`{ type: 'LP_SCHEDULE_COOLDOWN', when }`、`{ type: 'LP_MARK_NOTE_OPENED' }`，内部统一 `async` IIFE + `return true`。
- [ ] **`tests/service-worker.test.mjs`**：
  - 搭建轻量 `chrome.*` 内存桩环境，验证：模块加载即同步挂载 5 类监听器、早上 `08:50` 用户已主动浇过第 1 瓢水时 `09:30` 首浇闹钟不弹重复通知、冷却闹钟触发后正确更新角标且重启 SW 后状态不丢失。

### 阶段验收标准
- 运行 `/home/jake/.nvm/versions/node/v24.21.0/bin/node --test tests/service-worker.test.mjs` 全部用例 100% 通过。

---

## Phase 4：工位防社死视觉系统与 SVG 组件层（`popup/popup.css` + `popup/components/`）

### 目标
构建 `360px` 宽的「Linear + Notion AI + 单向历」现代 CSS 视觉系统，并封装小芽精微表情 SVG 与 21 天植物标本几何枝条组件。

### 交付文件与实现任务
- [ ] **`popup/popup.css`**（对齐 [PRODUCT.md 第 4 节](file:///home/jake/projects/lifepatch/PRODUCT.md#L142-L252) 与 [TECH_ARCH.md 第 2 节](file:///home/jake/projects/lifepatch/TECH_ARCH.md#L40-L223)）：
  - `:root` 完整声明 `color-scheme: light dark;`、`light-dark()` 双主题语义变量（含 `@media (prefers-color-scheme: dark)` 回退）、`accent-color` 与无过渡 `scrollbar-color`。
  - `360px` 固定宽度卡片容器（`min-height: 440px; max-height: 540px; overflow-x: hidden`），衬线签面字体栈（`--lp-font-serif`）与无衬线界面字体栈。
  - 短标题 `text-wrap: balance`、正文 `text-wrap: pretty`、折角印章伪元素 `content: " →"; content: " →" / "";`。
  - 原生单选胶囊 `.lp-capsule:has(input:checked)` 选中态、建档必填项 `.lp-field:has(:user-invalid)` 柔和警示态。
  - 随手记 `<textarea>` 自适应高度：`field-sizing: content; width: 100%; height: auto; min-block-size: 2lh; max-block-size: 5lh;`。
  - `<dialog>` 与 `[popover].lp-hint-popover` 的 `@starting-style` 入场/退场过渡，且 `transition-behavior: allow-discrete;` 独立成行。
  - `@supports (position-area: block-start)` 包裹果点提示卡锚点定位与 `@container anchored(fallback: flip-block)` 箭头翻转，配 `@supports not (position-area: block-start)` 底部固定预览回退。
  - `::view-transition-group(patch-seal)` 动效与 `@media (prefers-reduced-motion: reduce)` 降级保护。
- [ ] **`popup/components/sprout-sprite.js`**：
  - 渲染 `36×36px`（`viewBox="0 0 36 36"`，`stroke-width="1.5"` 圆头极细线条）简笔小芽精 SVG。
  - 基础类 `.lp-sprite` 与 `.lp-sprite-leaf` 预设 `translate: 0 0; rotate: 0deg; scale: 1;` 单位变换基线。
  - 导出 `setSpriteMood(svgEl, state)`：触发 `idle` / `progress` / `firefighting` / `drift` / `avoid` / `recharge` 6 种 `350ms–500ms` 独立变换微表情（仅在 `prefers-reduced-motion: no-preference` 下执行位移缩放），随后平滑回落至平静注视态。
- [ ] **`popup/components/herbarium-branch.js`**：
  - 在 `312×64px` SVG 画布中根据最近最多 `21` 个活跃日的记录，确定性绘制平滑三次贝塞尔主枝干。
  - 每日节点按是否有 `progress` 分别绘制鼠尾草绿实心小叶或极淡空心芽托（永不断裂留白）。
  - 对已结出心愿签的日期渲染可聚焦果点按钮 `<button type="button" class="lp-fruit-dot" interestfor="fruit-hint-N" popovertarget="fruit-hint-N" popovertargetaction="show" aria-label="...">` 及紧邻的 `<div id="fruit-hint-N" popover="hint" role="tooltip" class="lp-hint-popover"><div class="lp-hint-card">...</div></div>`，附带 Chrome `< 151` 的捕获阶段 `beforetoggle` `popover="auto"` 降级处理。

### 阶段验收标准
- 静态与组件渲染测试确认：无 `scrollbar-color` 过渡、`allow-discrete` 独立成行、`popovertargetaction="show"` 完整存在、SVG 节点全部使用 `createElementNS` + `textContent` 安全构造。

---

## Phase 5：Popup 全链路视图、翻页过渡、修枝闭环与设置抽屉（`popup/`）

### 目标
串联「60 秒埋种 → 日常 3 秒胶囊浇水 / 动态冷却随手记 → 单向历折角心愿签 / 按需修枝签 → 设置与标本档案抽屉」完整交互闭环。

### 交付文件与实现任务
- [ ] **`popup/popup.html`**：
  - `<head>` 首行紧接 `<meta charset="utf-8">` 放置 `<meta name="color-scheme" content="light dark">`，引入 `popup.css`。
  - 布置三大主视图语义容器（`#view-onboarding`、`#view-checkin`、`#view-patch-note`）与全局礼貌播报区 `<div id="lp-announcer" class="visually-hidden" aria-live="polite"></div>`。
  - 布置三个原生 `<dialog closedby="any" aria-labelledby="...">` 模态层，按钮统一使用 `commandfor` / `command="show-modal"` / `command="close"`（绝不混用 `popovertarget`）：
    1. `#settings-dialog`（首浇时间、冷却时长 `120–180m`、微随机抖动、通知开关、AI 引擎三选一配置与内置模型下载进度条、可选深度挖掘备注、JSON 数据导出）；
    2. `#archive-dialog`（历史折角签时间轴浏览与曾放下的旧种子树洞记录）；
    3. `#pruning-dialog`（「剪轻一点 / 挪个向阳处」内联微调确认面板）。
- [ ] **`popup/popup.js`**：
  - **视图过渡与无障碍焦点路由**：封装 `switchView(targetId, { morphSeal })`，支持 `document.startViewTransition()` 时仅在折角印章与签文页头间挂载 `view-transition-name: patch-seal`（`width: fit-content`），并在 `transition.finished.finally()` 中移除临时名称且调用新视图主标题（`tabindex="-1"`）的 `.focus()`。
  - **视图 A · 60 秒埋种控制器**：
    - 词包选择条（默认选中 `desk-buddy` 并展示试听句；点击置灰槽位轻提示“首版先由办公桌搭子陪你，更多词包即将开放”）；
    - 点击 6 枚 `vision` 预设胶囊一键填入心愿与建议最小动作，点击 6 枚 `antiVision` 胶囊填入老套路；
    - 提交校验同步 `aria-invalid` 与 `#lp-announcer`，保存 `SeedProfile` 后切换至主卡并通知 SW 注册闹钟。
  - **视图 B · 日常浇水主卡控制器**：
    - 顶部展示小芽精 SVG、当前心愿锚点、水滴进度点（`●○○` / `●●○` / `●●●`）及设置按钮；
    - 若存在昨日已收下的 `microPatch` 且今日尚未勾选，渲染轻量回访栏 `[ ] 昨日小补丁：...`；若隔日回归，温和显示晒月亮欢迎语；
    - 渲染当前时段 `desk-buddy` 问候语、21 天标本枝条、5 枚状态单选胶囊与 140 字随手记 `<textarea>`（绑定 `keydown` 时严守 `if (event.isComposing || event.keyCode === 229) return;`）；
    - 点击浇水后：触发小芽精对应微表情 + 显示冷幽默即时回响；若主计数为 `1` 或 `2` 则进入冷却态（展示 `formatCooldownRemaining` 倒计时与可折叠 `[随手记一笔]` 补充入口；第 2 次浇水后若开启了内置 AI 则静默预热 `baseSession`）；
    - 当主计数 `>= 3` 时：右下角浮现鼠尾草绿折角印章 `[今日心愿签已结出 · 翻开]`（若当日尚未生成签文，点击或解锁时调用 `generateDailyPatchNote` 生成并持久化归档）。
  - **视图 C · 折角心愿签 & 修枝签控制器**：
    - 全部动态文案通过 `textContent` 写入（签文区置 `lang="zh-CN"`，AI 生成等待期间置 `aria-busy="true"`）；
    - **常规日模式**：展示衬线体歇后语签面 + 副标题、小芽精共生侧写、5 分钟明日微补丁，以及 `[收下这个小约定]` / `[明天随缘]` 双按钮；
    - **修枝签模式（`isPruningNote === true`）**：顶部展示 `✂️ 给种子松松土` 徽记，底部展示三大零压力修复出口：
      1. `[✂️ 剪轻一点]`：打开内联框（AI 模式下预填 `shrinkSuggestion`），一键将 `dailyLever` 缩减为 2 分钟版；
      2. `[🌤️ 挪个向阳处]`：一键将 `firstNudgeTime` 调整至精力更稳的早间/午后并微调冷却间隔；
      3. `[🌱 坦诚换种]`：将旧种子温和归档为 `已诚实放下`，跳转回埋种视图种下新种子；
      4. 底部附 `[先保持原样，过几天再说]`（写入 `lastPruningDate` 启动 5 天免打扰锁）。
  - **设置面板安全授权细节**：
    - Chrome `< 134` 的 `<dialog>` 遮罩矩形点击关闭兜底（`<= 15` 行）；
    - 内置 AI 下载按钮直接绑定用户点击触发 `triggerChromeAIDownload` 并实时更新 `<progress max="1">`；
    - BYOK 保存按钮在点击回调**第一行同步解析 URL Origin 并调用 `chrome.permissions.request({ origins: [`${origin}/*`] })`（前方零 `await`）**，授权通过后再写入 `chrome.storage.local`。

### 阶段验收标准
- 全部页面交互逻辑连通；全局扫描 `.html` 与 `.js` 确认零内联脚本、零 `innerHTML` 动态拼接、零前置 `await` 破坏权限手势。

---

## Phase 6：自动化静态合规审计与 Chrome 实机验收矩阵

### 目标
通过自动化审计脚本与标准化手工冒烟测试，确保交付产物 100% 满足 `AGENTS.md` 中的 MV3、Modern Web 与产品调性要求。

### 6.1 自动化验收脚本（`scripts/verify-extension.mjs`）
- [ ] 编写并运行 `/home/jake/.nvm/versions/node/v24.21.0/bin/node scripts/verify-extension.mjs`，一次性自动校验：
  1. `manifest.json` 字段合法性（MV3、`minimum_chrome_version === "135"`、最小权限集、无多余敏感权限、所有引用文件存在）；
  2. `icons/icon-{16,48,128}.png` 二进制 PNG 签名与精确像素尺寸匹配；
  3. 静态代码红线扫描：`.html` 包含 `<meta name="color-scheme" content="light dark">` 且无内联 `<script>` / `on*=`；`.js` 无 `toISOString().split('T')[0]`、无动态 `innerHTML`、Schema 无 `maxLength`；`.css` 无 `scrollbar-color` 过渡且包含独立 `transition-behavior: allow-discrete`；
  4. 串联运行 `/home/jake/.nvm/versions/node/v24.21.0/bin/node --test tests/*.test.mjs` 确保全套单测 100% 绿灯。

### 6.2 Chrome 实机手工冒烟测试矩阵（`chrome://extensions`）
1. **加载检查**：打开 `chrome://extensions` 开启开发者模式 →「加载已解压的扩展程序」选择 `/home/jake/projects/lifepatch`，确认卡片**零错误（Errors = 0）且零警告**，工具栏图标清晰。
2. **深浅色零闪白检查**：在系统亮色与深色模式间切换并反复点开 Popup，确认 `360px` 画布无横向滚动条、深色首帧无白光闪烁。
3. **60 秒埋种流**：首次点开选择预设心愿与老套路，提交后平滑过渡至日常主卡，检查 `chrome://extensions` 后台 Service Worker 控制台中 `lifepatch-midnight-reset` 与 `lifepatch-first-nudge` 闹钟已成功注册。
4. **胶囊浇水与中文输入法测试**：选中一枚状态胶囊，在随手记中使用中文拼音输入法敲 `Enter` 选词确认**不会误触提交**，点击 `[浇这瓢水 →]` 观察小芽精 `0.5s` 微表情、冷幽默回响与冷却倒计时切换，并测试冷却期 `[随手记一笔]`。
5. **每日折角心愿签翻开体验**：模拟完成当日第 3 次浇水，点击右下角鼠尾草绿折角印章，确认单向历翻页过渡流畅、键盘焦点自动落在新视图标题、衬线签文排版克制雅致，点击 `[收下这个小约定]` 后标本枝条结出果点且悬停可预览。
6. **按需修枝签触发验证**：在 DevTools 存储面板注入连续 3 个活跃日高占比 `avoid`/`drift` 样本后触发当日成签，确认自动升级为 `✂️ 给种子松松土` 修枝签，测试「剪轻一点 / 挪个向阳处 / 坦诚换种」三选一闭环及 5 天冷却锁。
7. **SW 休眠恢复测试**：在 `chrome://extensions` 手动点击停止（Stop）Service Worker，随后等待闹钟触发或重新打开 Popup，确认无任何状态丢失报错。

---

## 附：Post-MVP（v1.1+）演进储备池（不在本轮实现范围）
- 扩充第 2、3 套可插拔词包：`gentle-moss`（「温柔草木 · 轻声陪伴」）与 `zen-blade`（「清醒留白 · 直球破局」）。
- 开放 `difficultyMode` 中的 `cozy`（治愈树洞档）与 `hardcore`（[blog.md](file:///home/jake/projects/lifepatch/blog.md#L173-L182) 每日高杠杆动作严格对齐档）。
- 在设置抽屉中完善完整的交互式「Vision / Anti-Vision 深度挖掘工作坊」引导卡片。
