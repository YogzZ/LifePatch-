# LifePatch（生活补丁）

[English](../../README.md) | 简体中文

**克制自我校准器——给偏航的生活系统打补丁。**

LifePatch 是一款基于零构建原生技术栈（Vanilla HTML5 + Modern CSS + 原生 ES Modules）开发的 Chrome Manifest V3 扩展程序。它不做焦虑感十足的“连续打卡连胜”、经验值血条或爹味倒计时，而是把日常生活视为一套**控制论（Cybernetics）转向系统**：用极低摩擦的日间采样察觉偏航，不带愧疚地接纳当天轨迹，并为明天留下一枚 `<= 5` 分钟可执行的微补丁。

---

## 为什么是控制论，而不是习惯打卡

绝大多数效率工具失效，是因为它们在度量“服从度”，而不是校准“航向”。基于 [行为心理学与控制论方法论](METHODOLOGY.md)，LifePatch 将自我校准压缩为每天可轻松完成的轻量仪式：

| 控制论概念 | LifePatch 对应机制 | 核心作用 |
| :--- | :--- | :--- |
| **目标 / 愿景（Goal / Vision）** | **生命种子档案**（`vision`、`dailyLever`、`antiVision`） | 锚定 30 天方向、每天 5–10 分钟最小杠杆，以及明确拒绝滑回的自动驾驶陷阱。 |
| **传感器 / 采样（Sensor）** | **5 枚轨迹胶囊 + 可选 140 字随手记** | 不写日记负担，随时诚实采样状态（`推进心愿`、`救火打杂`、`无意识摸鱼`、`卡住逃避`、`安心充电`）。 |
| **误差信号（Error Signal）** | **8 大轨迹母题 + 语义摩擦扫描** | 根据当天状态分布判定真实轨迹（如*静水推进*、*救火耗竭*、*破窗逃避*、*深夜反扑*），而非连胜天数。 |
| **控制器 / 补丁（Controller）** | **单日签 + `<= 5` 分钟微补丁** | 呈现一张克制的复盘回响，并留下明早可落地的具体物理微动作。 |
| **系统重校准（Recalibration）** | **按需修枝（On-Demand Pruning）** | 仅当连续 3～7 天触发偏航阈值时提供 `Shrink / Reschedule / Replant` 调校（并锁定 5 天防打扰）。 |

---

## 每日闭环如何运转

1. **60 秒埋种**：选择搭子词包（`desk-buddy`），填写 1 个 `vision`、1 根小杠杆 `dailyLever` 和 1 个常见陷阱 `antiVision`（支持快捷预设）。
2. **日间采样（`0/3` -> `3/3`）**：本地 `00:00` 自动翻篇后，在 `firstNudgeTime`（默认 `09:30`）前后亮起轻柔的 `💧` 角标。全天可按 5 个本地时段点选状态胶囊；主打卡受默认 `150` 分钟（`2.5` 小时，可配 `120–180` 分钟，含可选 `±15m` 抖动）冷却间隔保护，避免强迫刷卡。
3. **解锁单日补丁签（`✦`）**：累计完成 `3` 次主打卡后，右下角鼠尾草绿折角印章亮起（`✦` 角标），通过 View Transitions 平滑翻开当日复盘签与明日 `<= 5` 分钟微补丁。
4. **21 天标本枝条与按需修枝**：有记录的日子会在 21 天几何植物标本 SVG 上长出温和的叶芽与果点；仅当持续偏航或摩擦跨过阈值时，才替换为 **修枝签** 温和调参。

---

## 8 大轨迹母题与按需修枝

- **8 大日间轨迹母题**（`engine/matcher.js`）：不做二元及格判定，而是把每日采样分布识别为 `steady_growth`、`firefighting_drain`、`autopilot_drift`、`fear_avoidance`、`pure_recharge`、`busy_then_hide`、`late_comeback` 与 `tug_of_war`（`desk-buddy` 内置 `24` 张日签，由 `16` 卡防重复队列调度）。
- **4 规则按需修枝（`>= 5` 天防打扰锁）**：
  - **规则 1（`avoidance_streak`）**：近期活跃日持续出现逃避或无意识摸鱼信号。
  - **规则 2（`firefighting_squeeze`）**：持续处于救火打杂且缺少推进心愿（`progress`）记录。
  - **规则 3（`patch_friction`）**：连续 2 次已收下（`accepted`）的微补丁在对应下一个活跃日依然 `progress === 0`。
  - **规则 4（`semantic_friction`）**：在最近 140 字随手记中高频复现疲惫、完美主义卡顿、频繁被打断、范围过载或注意力漂移语义簇（中英双语兼容）。
- **可插拔伴侣词包**：v1 内置双语 `desk-buddy`（**Clear-Eyed Dry Wit · Desk Buddy** / **通透冷幽默 · 办公桌搭子**：`6` 组愿景预设、`6` 个陷阱预设、`15` 条时段问候、`20` 条胶囊回响、`24` 张日常签、`4` 张修枝签）；`gentle-moss` 与 `zen-blade` 预留槽位注册于 [data/voice-packs/index.js](../../data/voice-packs/index.js)。

---

## 核心能力

- **三层本地记忆模型**：全部数据保存在本地 `chrome.storage.local`：
  1. `seedProfile` —— 当前 `vision`、`dailyLever`、`antiVision`、`voicePack`、`patchHistory` 与归档记录。
  2. `checkInLogs`（滚动保留 `14` 天原始采样）与 `dailyNotes`（保留最近 `60` 个自然日的单日签）。
  3. `memoryDigest` —— `lastPruningDate`（5 天修枝冷却锁）、`recentCardIds`（`16` 张防重复队列）与 `aiRollingSummary`（`<= 120` 字滚动摘要）。
- **确定性本地匹配引擎**：8 大轨迹母题覆盖 `desk-buddy` 词包（中英双语各 `24` 张日常签 + `4` 张修枝签），搭配 4 条按需修枝规则与 `>= 5` 天防打扰锁定。
- **双模 AI 桥接与 8 秒静默降级**：
  - **端侧内置模型**：先探测 Chrome 内置 `LanguageModel.availability()`；仅当用户主动点击设置按钮时才触发模型下载。
  - **自定义接口（BYOK）**：兼容任意 OpenAI Chat Completions 接口（导出 JSON 时自动将 `apiKey` 脱敏为 `[REDACTED]`）。
  - **无感兜底**：基于结构化 JSON Schema（严禁设 `maxLength`）与 **`8000 ms`** 超时信号（`AbortSignal.timeout(8000)`）；超时、断网或 JSON 异常时静默回退至 `engine/matcher.js`。
- **工位防社死植物标本美学（`360px` 画布）**：融合 Linear、Notion 与单向历克制风格及 `light-dark()` 自适应色板，配有 `36×36px` `1.5px` 极细描边小芽精（`6` 种微表情）与 21 天几何枝条——零血条、零连胜徽章、零植物枯萎画面。
- **原生中英双语（`en` / `zh`）**：支持扩展 `_locales/{en,zh_CN}/messages.json`、纯零 DOM 语言解析（`engine/i18n.js`，支持 `'auto' | 'en' | 'zh'`）、集中式界面字典（`data/locales/ui.js`）以及双语 `desk-buddy` 词包。

---

## 产品人格红线（「五不原则」）

无论是本地签文还是 AI System Prompt，均严格遵守五条不可逾越的边界：

1. **不说教不评判**：绝不出现“你要自律”“又拖延了”等爹味说教或鸡汤。
2. **不低幼不油腻**：保持成年工位老友间通透、克制、微带冷幽默的平视感，拒绝低幼撒娇词。
3. **不制造愧疚感**：哪怕漏签多日或诚实点选 `drift` / `avoid`，也温和接纳，视作有效校准采样。
4. **不给宏大建议**：明日 `microPatch` 必须是 `<= 5` 分钟内可落地的具体物理动作。
5. **不越界臆测**：严格依据 `SeedProfile`、采样轨迹与滚动摘要回应，绝不做任何医疗或心理病理贴标签。

---

## 隐私、MV3 极简边界与现代 Web 原语

- **极简权限**：`manifest.json` 仅申请 `["storage", "alarms", "notifications"]`（`minimum_chrome_version: "135"`）。
- **零网页窥探**：绝不申请 `tabs`、`activeTab`、`scripting`、`history`、`<all_urls>`，也不注入任何 `content_scripts`，永不读取用户浏览内容。
- **用户手势域授权**：仅当用户在设置保存时主动启用自定义 BYOK 接口，才在点击同步调用栈内申请 `optional_host_permissions`（`["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]`）；`http://` 仅允许用于 Ollama、LM Studio 等本地服务。
- **零构建现代平台原语**：原生采用 `light-dark()`、`Temporal` + `Intl.DurationFormat`、`document.startViewTransition`、`<dialog closedby="any">` + `commandfor`、`popover="hint"` + CSS Anchor Positioning、`field-sizing: content` 及中文 IME 防误触拦截——无打包器、无外链 CDN、无 `node_modules`。

---

## 快速开始（60 秒上手）

### 在 Chrome（`135+`）加载运行

1. 克隆或下载本仓库到本地。
2. 打开 `chrome://extensions`，开启右上角 **开发者模式（Developer mode）**。
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择 `lifepatch` 仓库根目录。
4. 在工具栏固定 **LifePatch**，点击图标即可在 60 秒内种下第一颗生命种子。

> **AI 可选增强**：Chrome 内置 `LanguageModel` 需要浏览器开启端侧 Gemini Nano 支持；未开启时也可无感运行本地确定性签文池或自行配置 BYOK 接口。

### 切换语言与配置可选 AI

1. 点击弹窗右上角齿轮图标（`⚙`）打开设置。
2. 在 **界面语言** 中选择 **跟随浏览器语言（`auto`）**、**English（`en`）** 或 **简体中文（`zh`）**——保存后立即热切换，无需重启弹窗。
3. 在 **智能签文引擎** 中选择：
   - **仅本地精品词包（`off`）**：100% 离线运行，零网络请求。
   - **Chrome 内置本地 AI（`chrome-builtin`）**：先检测 `LanguageModel.availability()`，仅当主动点击 **下载 / 启用浏览器本地模型** 时才下载端侧权重。
   - **自定义 BYOK 接口（`openai-compatible`）**：仅在保存时请求对应域名权限，并在超时（`8000 ms`）或断网时无感回退本地签文池。

### 运行静态审计与单元测试（Node.js `22+ / 24+`）

无需安装任何第三方依赖，直接使用 Node 运行 MV3/CSP/图标/时区校验脚本与 `node:test` 测试矩阵：

```bash
node scripts/verify-extension.mjs
node --test tests/*.test.mjs
```

---

## 目录结构

```text
lifepatch/
├── manifest.json                 # Chrome MV3 清单 (default_locale: "en", min Chrome 135)
├── _locales/                     # 扩展元数据本地化 (en, zh_CN)
├── icons/                        # 精确尺寸 RGBA PNG 图标 (16, 48, 128)
├── background/
│   └── service-worker.js         # 无状态 MV3 闹钟、角标与通知调度中心
├── data/
│   ├── locales/ui.js             # 零 DOM 双语界面文案字典 (en, zh)
│   └── voice-packs/              # desk-buddy (zh)、desk-buddy.en (en) 与词包注册表
├── engine/
│   ├── i18n.js                   # 零 DOM 语言检测与解析 ('auto' | 'en' | 'zh')
│   ├── time.js                   # Temporal + Intl.DurationFormat 本地日历与冷却
│   ├── storage.js                # 三层 chrome.storage.local 状态读写与 14 天清理
│   ├── matcher.js                # 8 大轨迹母题、16 卡去重、按需修枝阈值扫描
│   └── ai-bridge.js              # Chrome LanguageModel + BYOK + 8 秒静默降级
├── popup/
│   ├── popup.html                # 声明式弹窗 (View Transitions, dialog, popover)
│   ├── popup.css                 # light-dark() Tokens, :has(), @starting-style, 锚点定位
│   ├── popup.js                  # 视图状态机、焦点迁移、IME 中文防误触
│   └── components/               # 小芽精 (sprout-sprite.js) 与标本枝条 (herbarium-branch.js)
├── scripts/                      # 零依赖 PNG 图标生成与 MV3 静态审计脚本
├── tests/                        # node:test 单元测试套件 (engine, ai, sw, popup, ui, packs)
├── docs/                         # 中英文文档目录 (docs/ 与 docs/zh/)
├── AGENTS.md                     # 工程与产品全局守则
└── README.md                     # 英文主页 README
```

---

## 文档导航

| 文档 | English | 简体中文 |
| :--- | :--- | :--- |
| **项目概览** | [README.md](../../README.md) | [docs/zh/README.md](README.md) |
| **产品规格与词包** | [docs/PRODUCT.md](../PRODUCT.md) | [docs/zh/PRODUCT.md](PRODUCT.md) |
| **技术架构规范** | [docs/ARCHITECTURE.md](../ARCHITECTURE.md) | [docs/zh/ARCHITECTURE.md](ARCHITECTURE.md) |
| **控制论方法论** | [docs/METHODOLOGY.md](../METHODOLOGY.md) | [docs/zh/METHODOLOGY.md](METHODOLOGY.md) |
| **产品力迭代计划** | [docs/PLAN.md](../PLAN.md) | [docs/zh/PLAN.md](PLAN.md) |
| **工程开发守则** | [AGENTS.md](../../AGENTS.md) | — |
