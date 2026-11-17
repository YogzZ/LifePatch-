[English](../PLAN.md) | 简体中文

# LifePatch 产品力迭代计划（PLAN.md）

> **文档定位**：本文档记录 v1 之后的产品力改进计划：问题诊断、方案、涉及模块、验收标准与排期。它是**提案**，不是事实来源；每一项落地时，须同步更新 [PRODUCT.md](PRODUCT.md) 与 [ARCHITECTURE.md](ARCHITECTURE.md)（及英文版），并通过 [AGENTS.md](../../AGENTS.md) 第 7 节的完成清单。
> **约束**：所有方案均须遵守「五不原则」、MV3 最小权限（不新增 `permissions`）、零构建栈与中英词包对等。

---

## 0. 总览

| 编号 | 方向 | 解决的问题 | 优先级 | 主要改动 |
| :--- | :--- | :--- | :--- | :--- |
| P1 | 降低开签门槛 | 核心奖励（折角签）太难拿到 | **P0** | `storage.js`、`matcher.js`、`popup.js`、词包 |
| P2 | 签文个人化与扩容 | 日签不引用种子，约一个月后重复 | **P0** | 词包、`matcher.js`、Check F |
| P3 | 30 天「结果」仪式 | 种子没有到期与回顾环节 | P1 | `storage.js`、`popup/`、词包 |
| P4 | 微补丁闭环反馈 | 勾选「已蹭了一步」没有回应 | P1 | `popup.js`、`matcher.js`、词包 |
| P5 | 通知内一键浇水 | 浇水必须打开 popup | P1 | `service-worker.js`、`storage.js` |
| P6 | 签面图片导出 | 缺少零成本的自然传播 | P2 | `popup/`、`ui.js` |
| P7 | 本地产品指标与反馈入口 | 无法判断产品是否有效 | P2 | `storage.js`、设置弹窗 |

**北极星指标（本地可观察）**：第一周内看到至少 1 张签的用户比例；第 7 / 30 天仍有浇水的比例。
LifePatch 不联网上报，这些指标只能通过 P7 的本地汇总 + 用户自愿反馈获得。

---

## P1. 降低开签门槛（P0）

### 问题
折角签只在当天主浇水满 3 次时解锁（`engine/storage.js` 中 `unlockedDailyNote: todayPrimaryCount >= 3`）。按默认 `09:30` 首浇 + `150` 分钟冷却，用户每次都及时响应，最早也要 `14:30` 开签；漏一次通知就拖到晚上。一天只打开 1–2 次的用户永远看不到签文，而签文是产品最有记忆点的回报。

### 方案
1. **晚间保底开签**：本地时间 `>= 20:00` 且当日主浇水 `>= 1` 次时，允许开签。
   - `3/3`：照常出「完整签」（三段式）。
   - `1–2` 次：出「轻签」，结构相同，`reflection` 更短，并基于实际胶囊选签。
   - 印章文案不提次数，不出现「还差 N 次」之类的提示（五不原则 #3）。
2. **首日见面签**：种下种子后的第 1 次浇水，立即解锁一张 Day 1 签（独立小池，不计入 16 张不重复窗口），让用户在第一次会话就看到回报。
3. 轻签同样写入 `dailyNotes`，同样在标本枝条上结果点。

### 涉及模块
- `engine/time.js`：新增 `isEveningUnlockWindow(now)`（阈值常量 `EVENING_UNLOCK_MINUTES = 20 * 60`）。
- `engine/storage.js`：`recordCheckIn` 返回的 `unlockedDailyNote` 改为调用统一的 `canUnlockDailyNote({ primaryCount, now, isFirstEverCheckIn })`。
- `engine/matcher.js`：`classifyTodayArchetype` 已支持少于 3 条日志；新增 `noteVariant: 'full' | 'light' | 'welcome'` 字段。
- `background/service-worker.js`：`20:00` 增加一个一次性 alarm，满足条件时把角标点亮为 `"✦"`（不发系统通知，避免打扰）。
- 词包：新增 `welcomeCards`（中英各 3 张）与可选的 `lightReflections`。
- `DailyNoteRecord`：新增 `noteVariant`。

### 验收标准
- 单测：`20:00` 前 2 次浇水不解锁；`20:00` 后 1 次浇水解锁轻签；首次浇水解锁见面签且不写入 `recentCardIds`。
- 时区测试：`UTC+8` 下 `20:00` 判定基于本地时间。
- Check F：新增文案通过五不原则审查；中英 ID 与条数对等。

### 风险
- 门槛降低可能削弱「3 次觉察」的仪式感。缓解：完整签与轻签在视觉上有差异（完整签保留鼠尾草绿印章，轻签用细边框），但轻签不带任何「不完整」暗示。

---

## P2. 签文个人化与扩容（P0）

### 问题
- 日签 24 张（8 母题 × 3），`RECENT_CARD_LIMIT = 16`，活跃约一个月后开始重复。
- 只有修枝签使用 `{vision}` 插值，日签完全是通用文案。未开启 AI 的用户（预计是多数）读不到「它在说我」的内容。

### 方案
1. **插值槽**：在日签的 `reflection` / `microPatch` 中允许 `{vision}`、`{dailyLever}`、`{antiVision}` 占位符，由 `matcher.js` 统一替换。
   - 替换值须截断（例如 `dailyLever` 最长 24 个码元，超出加省略号），避免长输入撑破排版。
   - 每个母题至少 1 张卡使用插值，不要求全部使用，保留通用格言的克制感。
2. **扩容**：每个母题从 3 张扩到 5 张（24 → 40 张），中英同步。
3. **（可选）签面与内里拆池**：`aphorism + subNote` 与 `reflection + microPatch` 分别成池、按母题组合，用相同写作量换来更多组合。此项改动 Schema，放到扩容之后再评估。

### 涉及模块
- `data/voice-packs/desk-buddy.js` / `desk-buddy.en.js`：新增卡片与占位符。
- `engine/matcher.js`：新增 `fillSeedPlaceholders(text, seedProfile, { maxCodeUnits })`，复用 `storage.js` 的 `truncateToCodeUnits`。
- `scripts/verify-extension.mjs` Check F：校验占位符只允许白名单字段，且中英同 ID 卡片的占位符集合一致。

### 验收标准
- 单测：占位符被替换；种子字段为空时回退为通用措辞，不残留 `{...}`。
- 连续模拟 40 个活跃日，同一母题内不出现 16 天内重复。
- 渲染仍走 `textContent`（反 XSS 红线不变）。

---

## P3. 30 天「结果」仪式（P1）

### 问题
心愿的问法是「接下来一个月」，但产品里没有第 30 天的收尾。目标只能缩小或更换，不会结束，也缺少长周期的「对比偏差 → 修正」。

### 方案
1. 种子满 `28` 个日历日后，当天开签时改出一张「结果签」：
   - 签面：一句收尾格言。
   - 内里：这一个月的事实回顾，例如实心叶天数、果点数、诚实点选 `drift` / `avoid` 的次数（作为「看见」来呈现，不作为负面指标）。
   - 落点三选一：`[续种这一颗]`（保留种子，重新计 30 天）、`[换一颗新种子]`、`[收进标本档案]`（封存并标记 `harvested`）。
2. 结果签与修枝签冲突时，结果签优先，修枝签顺延。

### 数据前提（重要）
`checkInLogs` 只保留 14 天，标本枝条第 15–21 天在没有签文的日子已经无法还原（`popup.js` 的 `buildHerbariumSummaries` 只能从 `dailyNotes` 推断）。结果仪式需要一份持久的每日汇总：
- 在 `memoryDigest` 中新增 `dailyTally: { [date]: { progress, total, states: {…} } }`，保留 `60` 天，在 `recordCheckIn` 中累加。
- 标本枝条改为优先读取 `dailyTally`，顺带修复上述 15–21 天的缺失。

### 涉及模块
- `engine/storage.js`：`dailyTally` 累加与裁剪；`archiveActiveSeedAndReset` 支持 `reason: 'harvested'`。
- `engine/matcher.js`：`shouldShowHarvest(seedProfile, today)`、`buildHarvestStats(dailyTally, seedId)`。
- `popup/components/herbarium-branch.js`：数据源切换。
- 词包：`harvestCards`（中英各 3 张）。
- 文档：`ARCHITECTURE.md` 第 3 节 Schema 更新。

### 验收标准
- 单测：第 27 天不触发、第 28 天触发；续种后计数重置；`dailyTally` 60 天裁剪。
- 回顾文案里没有任何百分比打分或「完成率」字样。

---

## P4. 微补丁闭环反馈（P1）

### 问题
「昨日微补丁 `[已蹭了一步]`」勾选后没有任何即时回应，只在后台用于 `patch_friction` 判断。用户感受不到这个约定的意义。

### 方案
1. 勾选后，小芽精播放 `progress` 微表情，并显示一句回应（新增 `patchAckEchoes`，中英各 4 条）。
2. 当天选签时，若昨日补丁已勾选：在同分情况下优先 `steady_growth` / `late_comeback` 母题，并允许 `reflection` 提一句「昨天那个小约定」。
3. 不勾选时没有任何变化（零惩罚）。

### 涉及模块
`popup/popup.js`、`engine/matcher.js`（选签时读取 `runtimeState.pendingPatchFromYesterday.acked`）、词包。

### 验收标准
- 单测：已勾选与未勾选时的选签差异；未勾选时文案与现状完全一致。

---

## P5. 通知内一键浇水（P1）

### 问题
浇水必须打开 popup。通知点击会调用 `chrome.action.openPopup()`，但没有聚焦窗口时调用会失败（`service-worker.js` 已在捕获该异常）。

### 方案
1. 冷却结束与首浇通知增加两个按钮：`🌱 推进了` / `先记个随手`（具体文案进词包）。
2. 点击按钮时，Service Worker 直接调用 `recordCheckIn`（`state: 'progress'` 或标记为待补充的中性记录），刷新角标与冷却 alarm。
3. 下次打开 popup 时，提供一次「改选胶囊」机会，可把这条记录改为五枚胶囊中的任意一枚。

### 涉及模块
- `background/service-worker.js`：`chrome.notifications.onButtonClicked` 在模块顶层同步注册（遵守 AGENTS.md 4.3）。
- `engine/storage.js`：新增 `amendLatestCheckInState(state)`。
- `data/locales/ui.js` / 词包：按钮文案。
- 不新增任何权限（`notifications` 已声明）。

### 验收标准
- 单测：按钮回调写入记录、触发冷却；改选只能作用于当日最后一条来自通知的记录。
- Check B：新监听器位于模块顶层。

### 风险
部分平台的原生通知中心会折叠按钮（例如 macOS 显示在「选项」下）。按钮只是快捷方式，点击通知本体打开 popup 的路径保持不变。

---

## P6. 签面图片导出（P2）

### 方案
在折角签视图加一个 `[保存签面]` 按钮，用 `OffscreenCanvas` 在本地绘制 `aphorism + subNote + Day N · 日期`，导出 PNG 下载。**不包含** `reflection`、`microPatch`、心愿或任何个人数据。

### 约束
- 不新增 `downloads` 权限：使用 `<a download>` + `URL.createObjectURL`。
- 字体使用系统衬线字体栈，不加载外部字体（CSP）。
- 浅色 / 深色各一套配色，取自现有 `light-dark()` tokens。

### 验收标准
导出图片中只出现签面字段；中英文签面排版都不溢出。

---

## P7. 本地产品指标与反馈入口（P2）

### 方案
1. `memoryDigest` 新增 `localMetrics`：开签次数（按 `noteVariant` 分）、补丁收下次数 / 勾选次数、修枝动作分布、首次浇水日期。只存汇总计数，不存文本。
2. 设置弹窗加 `给作者反馈` 链接，跳转到 GitHub Discussions（新标签页打开，无需权限）。
3. `exportAllDataJson()` 附带 `localMetrics`，用户自愿分享导出文件时可以帮助诊断。

### 约束
零网络上报；`localMetrics` 不出现在任何 UI 中，避免变成「成绩单」（五不原则 #1、#3）。

---

## 排期建议

| 阶段 | 内容 | 目标 |
| :--- | :--- | :--- |
| **v1.1** | P1 + P2（插值槽与扩容） | 第一周内看到签的用户比例上升 |
| **v1.2** | P4 + P5 + P3 的 `dailyTally` 数据底座（顺带修复标本枝条） | 降低每日操作成本，为结果仪式攒数据 |
| **v1.3** | P3 结果仪式 + P6 + P7 | 补齐长周期闭环与自然传播 |

`dailyTally` 需要先上线并积累约 30 天数据，结果仪式才有内容可回顾，所以它放在 v1.2 先行。

## 暂不做

- 多颗种子并行：与「一颗轻种子」的聚焦定位冲突。
- 任何连胜、等级、完成率展示：违反 6.1 视觉红线。
- `cozy` / `hardcore` 档位与新词包：等 P2 的写作规范稳定后再开。
