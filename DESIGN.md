# LifePatch 产品与方法论设计白皮书（DESIGN.md）

> **文档定位**：本文档为 **LifePatch**（Chrome MV3 浏览器扩展）的唯一设计事实来源（Single Source of Truth），完整沉淀基于 [blog.md](file:///home/jake/projects/lifepatch/blog.md) 的方法论转译、防社死克制视觉规范、全链路状态机、可插拔词包架构（含首版 `desk-buddy` 全量文案库）、三层本地记忆 Schema 与双模 AI 引擎 Prompt 规范。  
> **当前阶段**：Phase 1（产品与方法论白皮书定稿）。待审阅确认后，再转化为 `AGENTS.md` 与工程实施 `PLAN.md` 进入编码阶段。

---

## 1. 产品概述与可行性评估

### 1.1 一句话产品核心
**LifePatch** 是一枚寄生在浏览器右上角的克制自我校准器——**给偏航的生活系统打补丁**。  
它披着现代极简效率插件的外观，内里住着一颗由你亲手埋下的「心愿种子」与一只 `36×36px` 的简笔小芽精：**普通的许愿树只听你嘴上求什么，LifePatch 只感应你每天的行动实际在走向什么；你每一次诚实的觉察，才是让它发芽的水分。**

### 1.2 为什么同类自我反思工具很难留住人？（四大死穴与破局设计）

基于 [blog.md](file:///home/jake/projects/lifepatch/blog.md) 的心理机制分析，纯靠“定期拷问自己”在产品上几乎必死。LifePatch 针对真实使用场景中的四大阻力做了结构性破局：

| 核心阻力 | 传统打卡 / 反思软件的死法 | LifePatch 的破局设计 |
| :--- | :--- | :--- |
| **1. 自我防御应激** | 直球质问“你今天又逃避了什么”，直接触发大脑的身份防御机制（[blog.md](file:///home/jake/projects/lifepatch/blog.md#L59-L63)），3 天内用户因羞耻感和负罪感而卸载 | **共生投射 + 奖励诚实**：哪怕点选“无意识摸鱼”或“卡住逃避”，小芽精也照样收下这瓢水并给予温和接纳（*“能抓到自己在走神，就算半只脚迈回来了”*），用“看见”代替“审判” |
| **2. 工位社死顾虑** | 满屏高饱和绿草地、卡通宠物蹦爱心，成年职场人在办公室工位根本不敢点开 | **克制生产力外壳**：对标 Linear + Notion AI + 单向历的混合气质。暖白/深石板卡片、极细边框、标本线稿枝条、日历折角印章签，同事或领导余光扫过只觉得是个极简番茄钟或每日格言插件 |
| **3. 高频打字疲劳** | 每次弹窗都要求手写反思日记，打断工作心流，交互成本过高 | **3 秒状态胶囊轻点**：提供融合“情绪 + 行动方向”的 5 枚状态胶囊，点一下即完成浇水（`0.5s` 微表情反馈），可选补充一句话完全不强制 |
| **4. 完美主义断签** | 错过固定早间窗口导致全天奖励作废，或每周强制弹出长篇周报令人望而却步 | **首浇动态冷却 + 按需修枝**：午夜 `00:00` 重置后从首次浇水起算 `2.5h` 动态冷却；取消强制周报，后台记忆仅在检测到连续偏航卡点时，才于晚间折角签中刷出一张「修枝签」 |

### 1.3 可扩展双维架构：陪伴深度（Difficulty）与可插拔词包（VoicePack）

为了兼顾当前 MVP 的聚焦打磨与未来不同性格用户的接受度，底层数据与文案架构在建档期即预留两个正交维度：

1. **陪伴深度档位（`difficultyMode`）**：
   - `mirror`（**温和魔镜档 · MVP 默认与当前唯一实现**）：共生体感映射 + 俏皮冷幽默 + 5 分钟微补丁 + 连续卡壳时按需修枝。
   - `cozy`（*预留：治愈树洞档*）：弱化方向校准与修枝干预，聚焦情绪接纳、低压力陪伴与休整鼓励。
   - `hardcore`（*预留：硬核破局档*）：更直接的 [blog.md](file:///home/jake/projects/lifepatch/blog.md#L173-L182) 式锋利反问、严格对齐每日 2–3 个高杠杆动作（Daily Levers）完成度。
2. **可插拔话术词包（`voicePack`）**：
   - 在**首次种下心愿种子时**，用户可选择小芽精的说话风格（词包接口标准化为统一 JSON 结构，支持后续热插拔扩充多套风格，如「温柔草木系」「禅意留白系」「毒舌教练系」）。
   - **v1 首版完整内置 1 套打磨到位的词包**：`desk-buddy`（**「通透冷幽默 · 办公桌搭子」**），界面上同时展示其余词包槽位（标注“即将开放 / 敬请期待”），为后续快速迭代做好结构留口。

---

## 2. blog.md 方法论转译字典

本节定义 [blog.md](file:///home/jake/projects/lifepatch/blog.md) 七大章节与一日重置协议（Part 1–3）向 LifePatch 具体产品机制的精确映射：

| blog.md 理论锚点 | 原文核心洞察 | 原文直接落地的产品障碍 | LifePatch 转译机制 |
| :--- | :--- | :--- | :--- |
| **I. 身份先于自律**（[L11-L24](file:///home/jake/projects/lifepatch/blog.md#L11-L24)） | 靠意志力硬撑的目标一定会反弹，唯有成为“过着那种生活的人”行为才会自然发生 | 上来谈“重塑人生身份”过于抽象宏大，缺乏日常抓手 | **60 秒埋种**：不谈宏大叙事，只写“接下来一个月做成哪件事会觉得自己没在原地打转”及一个 5–10 分钟最小启动动作 |
| **II. 只相信行动，不相信口号**（[L25-L39](file:///home/jake/projects/lifepatch/blog.md#L25-L39)） | 一切行为都是目的论的（Teleological）；拖延往往是在执行“逃避被评判/保持安全”的隐性目标 | 单纯记录“开心/难过”无法分辨“充实的累”和“逃避后的空虚” | **5 枚轨道状态胶囊**：把情绪与行动方向绑定（`推进心愿` / `救火打杂` / `无意识摸鱼` / `卡住逃避` / `安心充电`），让每一次点击都成为对真实行踪的诚实投票 |
| **III. 身份防御与心理一致性**（[L41-L63](file:///home/jake/projects/lifepatch/blog.md#L41-L63)） | 当旧身份感到被威胁时，大脑会像受惊一样发起情绪防御，加倍固守原有坏习惯 | 批评式反馈会让用户本能关掉插件并找借口合理化 | **第一人称共生体感**：用“我在标签栏旁吹风”的小芽精视角陈述画面感，绝不用“你应该/你又”指责用户 |
| **V. 控制论 Cybernetics**（[L91-L106](file:///home/jake/projects/lifepatch/blog.md#L91-L106)） | 智能系统的本质是“设定目标 → 行动 → 感知现状 → 对比偏差 → 修正再行动”的闭环纠偏 | 用户通常只有“年初定目标”和“年底后悔”，中间缺失低成本高频校准 | **每日折角心愿签**：白天 3 次感知（Sense），晚间折角签对比锚点（Compare），给出 1 个 5 分钟明日微补丁（Steer） |
| **VI. Part 1 心理挖掘：Vision & Anti-Vision**（[L146-L166](file:///home/jake/projects/lifepatch/blog.md#L146-L166)） | 正向愿景拉动 + 对“五年后一成不变的平庸周二”的厌恶（反愿景）推动 | 开局连问 15 道灵魂拷问，90% 新用户会直接关闭标签页 | **前轻后深双层入口**：开局仅填 1 句心愿 + 1 个防杂草老套路；在设置/种子详情抽屉中保留可选的「深度挖掘工作坊」入口 |
| **VI. Part 2 打断自动驾驶**（[L167-L182](file:///home/jake/projects/lifepatch/blog.md#L167-L182)） | 人一天绝大部分行为处于无意识自动驾驶状态，需要外部随机/定时打断来夺回觉察 | 手机闹钟死板重复同一行字，两天后即形成视觉盲区 | **动态冷却轻触达**：每次浇水后间隔 `2.5h`（支持微随机）通过 `💧` 角标与通知唤醒，按早/午/晚切换搭子口吻微提问 |
| **VI. Part 3 & VII. 识别内在敌人与重写游戏规则**（[L183-L221](file:///home/jake/projects/lifepatch/blog.md#L183-L221)） | 真正的敌人是内在限制性模式；目标不是僵化的终点，而是可以不断迭代的视角（Lens） | 传统待办软件把“没完成目标”视作用户失败，导致死磕伪目标内耗 | **按需触发「修枝签」**：发现连续卡壳时主动怀疑“是不是目标本身定硌脚了”，提供「剪轻动作 / 挪向阳时段 / 坦诚换种」三选一松土修复 |

---

## 3. 核心交互闭环与状态机规则

### 3.1 全局主循环流程图

```mermaid
flowchart TD
    A["首次打开 LifePatch: 60 秒埋下心愿种子"] --> B["选择词包 voicePack (默认 desk-buddy) + 填写心愿与防杂草套路"]
    B --> C["写入本地 SeedProfile 并初始化标本枝条"]
    C --> D["每日 00:00 本地时间自动重置当日计数 (0/3)"]
    D --> E{"达到首浇唤起时间 (默认 09:30) 且今日尚未浇水?"}
    E -- "是" --> F["发送首浇系统通知 + 扩展图标点亮水滴角标"]
    E -- "否 / 用户主动打开" --> G["弹出 Popup: 展示昨日微补丁回响 + 本时段搭子微问候"]
    F --> G
    G --> H["用户点选 1 枚状态胶囊 + 可选手打一句话"]
    H --> I["小芽精触发 0.5s 微表情动画 + 弹出冷幽默即时回响 + 计数加 1"]
    I --> J{"今日累计浇水次数 >= 3?"}
    J -- "否" --> K["注册 2.5h 动态冷却 alarm (支持 ±15m 微随机)"]
    K --> L["冷却结束: 再次发送通知并点亮水滴角标"]
    L --> G
    J -- "是" --> M["卡片右下角浮现鼠尾草绿折角印章"]
    M --> N{"后台静默检测近期记忆是否触发修枝阈值 (且距上次修枝 >= 5 天)?"}
    N -- "未触发 (常规日)" --> O["点击印章翻开每日折角心愿签: 歇后语短句 + 共生侧写 + 5分钟明日微补丁"]
    N -- "触发修枝条件" --> P["点击印章翻开特殊修枝签: 点破内在阻力 + 三选一目标修复"]
    O --> Q["收下微补丁 -> 写入明日晨间轻提示 & 标本树生长新叶/果点"]
    P --> R["执行修剪 (改小动作 / 调时段 / 换新种子) -> 更新 SeedProfile & 记录修枝档案"]
```

### 3.2 阶段一：60 秒「埋下心愿种子」（Onboarding 状态机）

首次安装或用户主动“重启一颗新种子”时进入建档页，全流程控制在 2 步核心输入 + 1 个词包选择，**严格禁用任何空白高压长问卷**：

1. **Step 1 · 挑一只陪你吹风的小芽精（词包选择）**：
   - 默认选中：`desk-buddy`（「通透冷幽默 · 办公桌搭子」），附 1 句试听预览句。
   - 预留槽位（置灰可预览标签）：`gentle-moss`（「温柔草木 · 轻声陪伴」，待扩展）、`zen-blade`（「清醒留白 · 直球破局」，待扩展）。
2. **Step 2 · 埋下向阳心愿（Vision 轻锚点）**：
   - 输入框 A（核心心愿 `vision`）：*“接下来一个月，做成哪一件事，会让你觉得自己终于没在原地打转？”*（支持点击下方 6 枚预设灵感词条一键填入后微调）。
   - 输入框 B（最小动作 `dailyLever`）：*“如果每天只允许花 5–10 分钟推进它，最小的那一步是什么？”*
3. **Step 3 · 认出你的老杂草（Anti-Vision 轻锚点）**：
   - 输入框/标签 C（老套路 `antiVision`）：*“哪种情况一出现，你就知道自己又滑回自动驾驶了？”*（提供 6 枚常见打工人陷阱快捷胶囊，点击即选中或支持手写自定义）。
4. **提交仪式**：点击 `[把种子埋进土里]`，卡片平滑过渡到日间主界面，小芽精破土眨眼一次，同时注册当日/次日闹钟。

### 3.3 阶段二：日间浇水与动态冷却精确规则

1. **每日重置点（Location-Agnostic 日历日计算）**：本地时间每天 **`00:00`**（通过定时闹钟 + 打开 Popup 时的跨天日期比对 `lastActiveDate !== todayDate` 双重兜底，防止电脑休眠错过零点导致状态卡死）。
   - **时间 API 铁律**：本地日历日期（`YYYY-MM-DD`）必须使用 **`Temporal.PlainDate`**（`Temporal.Now.plainDateISO().toString()`）获取，首浇提醒钟点使用 **`Temporal.PlainTime`**（`Temporal.PlainTime.from('09:30')`）建模；**严禁使用 `new Date().toISOString().split('T')[0]`**（在 `UTC+8` 时区会导致每天早上 `08:00` 才跨天重置的 8 小时偏移 Bug）。
2. **昨日约定轻回访**：若昨日收下了「明日微补丁」，今日第 1 次浇水前，在卡片顶部以 `11px` 次级灰字展示：`昨日留的小补丁：[微补丁内容]`，旁边配一个无压力小勾选框 `[已蹭了一步]`（不勾选也不会扣分或弹出警告）。
3. **首浇唤起规则**：
   - 用户可配置每日**首浇唤起时间**（默认 `09:30`，通过 `Temporal.PlainTime` 解析并结合 `Temporal.Now.zonedDateTimeISO()` 推算下一次目标触发时间戳，支持关闭）。
   - 若到达该时间时 `todayCount === 0`，Service Worker 触发 1 次轻量桌面通知（见第 5 节文案），并将扩展图标角标设为 `"💧"`（或 `"1"` 配合低饱和绿底色 `#4D7C66`）。
   - 若用户在 `09:30` 之前已主动打开插件完成第 1 次浇水，当日首浇唤起闹钟自动取消，绝不重复打扰。
4. **动态冷却机制（`2.5h` 默认，可调 `120–180` 分钟）**：
   - 用户完成第 1 次或第 2 次浇水后，立即写入 `nextReadyAt = now + cooldownMs`（可选开启 `±15 分钟` 伪随机抖动，防止固定时间产生麻木感），并创建名为 `lifepatch-next-water` 的 `chrome.alarms`。
   - **冷却期内打开 Popup 的行为**：通过 `Temporal.Now.zonedDateTimeISO().until(nextReadyZdt, { largestUnit: 'hour', smallestUnit: 'minute' })` 计算 DST 安全的剩余时长（以 `.sign <= 0` 判断是否到期），并用 `new Intl.DurationFormat('zh-CN', { style: 'long' })` 格式化倒计时（如 `再过 1 小时 42 分钟可浇下一瓢`）；冷却期内禁用常规浇水按钮以避免一口气连刷三次，但**保留一个克制的 `[随手记一笔]` 折叠入口**（允许用户在突发焦虑或灵感时额外记录一条想法，不计入开签连刷，但存入记忆流供晚间 AI/规则参考）。
   - **到点唤醒**：`lifepatch-next-water` 触发后，清除冷却锁、点亮图标角标，并发送克制的桌面通知。
   - **满 3 次之后的记录**：当日达成 `3/3` 解锁折角签后，仍可开放第 4 次及以上的自由补水记录（无冷却限制或保持轻间隔），记录同样计入当晚签文更新（若尚未翻开）或次日记忆。
5. **零惩罚缺席与休眠**：
   - 若用户某天完全没有打开插件（`0/3`），第二天打开时**没有任何红色感叹号、清零警告或枯萎动画**。主卡片温和显示一行过渡语：*“昨天风静，小芽精自己晒了会儿月亮。今天从第一瓢水重新开始。”*

### 3.4 阶段三：每日「单向历式折角心愿签」（`DailyPatchNote`）

当 `todayCount >= 3` 时：
1. **解锁提示**：卡片右下角平滑浮现一枚带有微折角阴影的鼠尾草绿印章（文案：`今日心愿签已结出 · 翻开`）。若用户未在当日点击，该印章会一直保留至当日结束，且**自动归档进标本历史抽屉**，永不丢失。
2. **三段式签文结构**：
   - **① 签面（Aphorism / 歇后语层）**：居中衬线体排版，一句带点生活冷幽默的中文歇后语、自然隐喻或哲思短句 + 简短副标题注脚；右上角标有 `Day N · YYYY.MM.DD`。**设计红线：外人路过屏幕看到这一面，只会以为是单向历式的每日格言卡片。**
   - **② 内里（Symbiotic Mirror · 小芽精共生侧写）**：基于今日 3 次胶囊轨迹 + 手打备注 + `seedProfile`，由小芽精用“工位旁陪你吹风”的第一人称，写出 2–3 句真诚、不评判的画面感回响。
   - **③ 落点（Micro-Patch · 5 分钟明日微补丁）**：给出 1 个**物理动作极具体、耗时 ≤ 5 分钟、几乎不可能失败**的明日微调动作。底部提供两个按钮：
     - `[收下这个小约定]` → 将该句设为明日 `pendingPatch`，印章盖上“已领”微章；
     - `[明天随缘]` → 尊重用户当晚精力状态，不挂任何明日待办，平和关闭。

### 3.5 阶段四：后台按需触发的「修枝签」（`GoalRepairNote`）

**取消一切每周固定时间弹出的周报弹窗。**  
系统仅在每次当日刚满 3 次浇水、准备生成当日折角签的瞬间，在后台静默运行一次记忆扫描器。

#### 触发阈值规则（满足任意 1 条，且距离上次修枝签已满 `>= 5` 个日历日）
1. **连续阻力型（Avoidance Streak）**：在最近 **3 个活跃打卡日**（不必自然日绝对连续，避免周末休息误判）的总计浇水记录中，`🚧 卡住逃避` 与 `😶‍🌫️ 无意识摸鱼` 两项之和占比 **`>= 60%`**。
2. **救火挤压型（Firefighting Squeeze）**：在最近 **4 个活跃打卡日**中，`🔥 救火打杂` 占比 **`>= 70%`**，且期间 `🌱 推进心愿` 次数 **`=== 0`**。
3. **微补丁连续失灵型（Patch Friction）**：最近 **连续 2 次**用户点击了 `[收下这个小约定]`，但在对应的次日全天记录中依然 **`🌱 推进心愿 === 0`**。
4. **语义卡点型（AI 模式专属附加规则）**：开启 AI 引擎时，若最近 5 天的手打备注中连续出现 >= 2 次同类阻力信号（如反复提到“太累了没法开始”“觉得写出来很蠢”“一直被别人打断”），由 AI 判定建议触发修枝。

#### 修枝签交互与目标修复出口（三选一）
修枝签在视觉上继承折角签卡片，仅在顶部标头增加细线剪刀徽记 `✂️ 给种子松松土`，并把第 ③ 段替换为三个零压力修复按钮：
- **`[✂️ 剪轻一点]`（降维减负）**：弹出内联微改框，把当前的 `dailyLever` 缩小到“2 分钟就能碰一下”的极低阻力版本（AI 模式下会自动预填一个缩水版供一键确认）。
- **`[🌤️ 挪个向阳处]`（避开消耗高峰）**：快速调整首浇唤起时间或冷却间隔（如发现连续 3 天下午全在救火，一键将重点唤起时段挪到早间），同时更新 `seedProfile` 备注。
- **`[🌱 坦诚换种]`（卸载伪目标）**：无愧疚感地打开换种面板，把当前心愿封存入历史树洞（标记为 `已诚实放下`），重新种下一颗当下真正让你有感觉的新心愿种子。
- *(底部保留极小文字链：`先保持原样，过几天再说` → 点击后同样触发 5 天冷却锁，绝不反复纠缠。)*

---

## 4. 视觉语言与界面线框规范

### 4.1 审美原则（「Linear + Notion AI + 单向历」）
- **Popup 画布尺寸**：固定宽 **`360px`**，高度随内容自适应在 **`440px ~ 520px`** 之间（禁止出现横向滚动条，尽量避免主视图出现纵向滚动条）。
- **防社死核心铁律**：
  1. 禁用高饱和纯绿/亮黄/粉红，主色相仅使用低饱和鼠尾草绿（Sage）；
  2. 禁用任何游戏式血条、经验值 `LV.9`、`连胜 7 天` 等显眼游戏化标签；
  3. 折角签翻开后，第一视觉焦点永远是衬线体排版的高雅签文，就像在看桌面日历便签。

### 4.2 色彩、防闪烁主题与排版 CSS Design Tokens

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

### 4.3 核心界面 ASCII 线框图（`360px` 宽度）

#### （A）首次埋种页（Onboarding）
```text
+------------------------------------------+
|  LifePatch                     [词包 v1] |
+------------------------------------------+
|                                          |
|              ( 简笔种子图标 )            |
|        先别立太重的 Flag，种颗轻的。     |
|                                          |
|  1. 接下来一个月，想往哪边长一点？       |
|  +------------------------------------+  |
|  | 例如：把搁置的副业原型敲出来...    |  |
|  +------------------------------------+  |
|  [写点自己的东西] [早睡稳住精力] [更多]  |
|                                          |
|  2. 每天最小只花 5 分钟，你会先碰哪步？  |
|  +------------------------------------+  |
|  | 例如：打开编辑器写 10 行或列 3 个点|  |
|  +------------------------------------+  |
|                                          |
|  3. 最容易把你拽回原地的老套路是？       |
|  [用打杂掩盖拖延] [怕做不好不敢开始]    |
|  [报复性刷屏耗空] [+ 自定义一句]         |
|                                          |
|          [ 把这颗种子埋进土里 ]          |
+------------------------------------------+
```

#### （B）日常浇水主视图（Check-in Card）
```text
+------------------------------------------+
|  [🌿 36px小芽精]  LifePatch    💧●○○  ⚙  |
|  心愿：把副业原型敲出来                  |
+------------------------------------------+
|  ↳ 昨日微补丁：打开编辑器前先写3行  [ ]  |
+------------------------------------------+
|  "刚过去这两小时如果拍成默片，观众会觉   |
|   得主角正在往哪儿走呢？"                |
|                                          |
|  +------------------------------------+  |
|  |         [ 极简植物标本枝条图 ]     |  |
|  |            (随天数细线生长)        |  |
|  +------------------------------------+  |
|                                          |
|  [🌱 推进心愿]  [🔥 救火打杂]            |
|  [😶‍🌫️ 无意识摸鱼] [🚧 卡住逃避]          |
|  [🔋 安心充电]                           |
|                                          |
|  +------------------------------------+  |
|  | 顺手补一句现在卡在哪/在忙啥 (可选) |  |
|  +------------------------------------+  |
|                                          |
|  [标本档案]            [ 浇这瓢水 → ]    |
|                   (或右下角: 折角心愿签) |
+------------------------------------------+
```

#### （C）翻开「每日折角心愿签 / 修枝签」视图
```text
+------------------------------------------+
|  ← 返回                       Day 12 · 签|
+------------------------------------------+
|                                          |
|        “ 泥菩萨过江 ——                   |
|          先顾好自己这身泥巴 ”            |
|     — 忙着替所有人灭火，有时只是为了     |
|       躲开独处时那一点不知如何开始的怕   |
|                                          |
|  - - - - - - - - - - - - - - - - - - -   |
|  [小芽精] 今天在标签栏旁看你忙得脚不沾   |
|  地，白天都在扑别人的火，傍晚想碰一下心  |
|  愿手又缩回来啦。电量被抽干时，换谁都会  |
|  挑省力的事躲一躲。                      |
|                                          |
|  ┌────────────────────────────────────┐  |
|  │ 明日微补丁（约 5 分钟）            │  |
|  │ 上午打开消息软件前，先给心愿开个头 │  |
|  └────────────────────────────────────┘  |
|                                          |
|     [ 收下这个小约定 ]    [ 明天随缘 ]   |
+------------------------------------------+
```

### 4.4 `36×36px` 简笔小芽精与植物标本枝条规范

1. **小芽精 SVG 与独立变换动效规范**：
   - 视图框 `viewBox="0 0 36 36"`，所有线条采用 `stroke-width="1.5"`、`stroke-linecap="round"`、`stroke-linejoin="round"`、`fill="none"`，颜色随浅深模式取 `--lp-text-primary`（轮廓/眉眼）与 `--lp-accent`（头顶单叶）。
   - **独立变换属性（Individual Transform Properties）**：在 `.lp-sprite` 与 `.lp-sprite-leaf` 的基础态上**必须声明单位变换基线**（`translate: 0 0; rotate: 0deg; scale: 1;`），防止仅在触发微表情时才新建层叠上下文（Stacking Context）导致周边元素瞬间抖动；微表情动作全部使用独立的 `translate` / `rotate` / `scale` 组合，且**仅包裹在 `@media (prefers-reduced-motion: no-preference)` 内**（严禁使用全局 `* { animation-duration: 0.01ms; }`）。
   - **6 种微表情状态（点击后触发 `350ms–500ms` 弹性动效并平滑回落到平静呼吸态）**：
     - `idle`（静息）：两粒圆眼静静注视，头顶单叶微倾 `12°`。
     - `progress`（`🌱 推进心愿`）：单叶向上弹跳伸展 `scale: 1.12`，双眸微弯成笑弧。
     - `firefighting`（`🔥 救火打杂`）：双眸水平微眯成专注横线，头顶叶子向左侧风斜倾 `rotate: -28deg`。
     - `drift`（`😶‍🌫️ 无意识摸鱼`）：双眸迅速眨两下后往右上方飘移 `translate: 2px -1px`（神游感）。
     - `avoid`（`🚧 卡住逃避`）：整体微歪头 `rotate: -8deg`，头顶叶子软垂弯成轻微弧度，绝不流泪卖惨。
     - `recharge`（`🔋 安心充电`）：双眸闭成两道舒缓下弧线，整体做一次 `450ms` 缓慢上下深呼吸。
2. **植物标本式枝条生长算法（Herbarium Branch SVG）**：
   - 画布高度约 `64px`、宽 `312px`，横卧式或斜向微伸展的极简几何细枝（`1px` 线条），外观类似极简数据可视化折线图或压花标本。
   - **节点规则**：
     - 每产生 **1 个活跃打卡日**，主枝干向右上方按确定性贝塞尔偏移生长一小节（最长保留最近 `21` 天的视觉窗口，老枝收入历史档案）；
     - 当日至少有 1 次 `🌱 推进心愿` 时，该日节点生出 **1 枚鼠尾草绿实心小叶**；
     - 当日仅有其他状态时，节点生出 **1 枚极淡空心芽托**（代表诚实觉察同样留下了生长痕迹，永不留残缺断口）；
     - 当日解锁了折角心愿签时，枝节点旁点缀 **1 颗 `3px` 圆点果**（渲染为无障碍 `<button>` 锚点，按 4.5.3 节 `popover="hint"` + `interestfor` 规范实现悬停与点击预览）。

### 4.5 现代 Web UI 原语与无障碍交互规范

为避免在原生零构建架构中引入臃肿 JS 状态库与定位算力，Popup 界面统一采用现代原生 Web Platform 原语（附轻量兼容兜底）：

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

## 5. v1 词包完整资产库：`desk-buddy`（通透冷幽默办公桌搭子版）

> **模块化设计说明**：所有用户可见话术均抽象为标准化 `VoicePack` 数据结构。本节提供 v1 首版 **`desk-buddy`** 的**完整可上线资产**（含建档提示词、5 大时段×3 套问候语、5 类胶囊×4 套回响、**8 大轨迹母题×3 套完整三段式折角心愿签 = 24 张成品签**、以及 **4 套完整修枝签**）。

### 5.1 建档预设灵感词条（Onboarding Presets）

- **向阳心愿灵感词（`visionPresets` · 6 条）**：
  1. `把搁置很久的个人项目做出一个能跑的小原型`（最小动作：`每天打开工程文件推进 1 个小函数或草图`）
  2. `每周稳稳读完并消化半本真正有用的书`（最小动作：`午休或睡前翻开读 5 页并写 1 句批注`）
  3. `把下班后的精力从无止境的刷屏里赎回来一点`（最小动作：`晚上回家先把手机放远，做 10 分钟伸展或整理`）
  4. `持续输出自己的专业观点，不再只当沉默观众`（最小动作：`在本地草稿箱写下 3 行今天的真实观察`）
  5. `把长期亚健康的作息拉回 11 点半前熄灯`（最小动作：`到点把电脑合上，离开椅子喝半杯温水`）
  6. `系统补齐一个一直靠糊弄过去的核心技能短板`（最小动作：`打开教程只跟着敲完这 1 个最小示例`）

- **防杂草老套路灵感词（`antiVisionPresets` · 6 条）**：
  1. `用处理不重要的小杂事，假装自己今天很努力`
  2. `总怕第一次做不够完美，结果干脆一直不开始`
  3. `一遇到难度或模糊地带，手就自动切去刷视频/看消息`
  4. `把所有精力都用来响应别人的紧急事，自己的事永远排明天`
  5. `白天透支完自制力，晚上靠报复性熬夜找回“掌控感”`
  6. `频繁换新计划寻找新鲜感，一到枯燥深水区就想弃坑`

### 5.2 分时段微问候语库（5 时段 × 3 变体 = 15 条）

| 时段键 (`slot`) | 触发时间段 | 变体文案（轮换展示，避免重复麻木） |
| :--- | :--- | :--- |
| **`morning`** | `05:00 – 11:29` | 1. 早。今天这台精密大脑，打算先给自己的心愿分一点算力，还是先去帮全世界救火？<br>2. 新的一页刚摊开。此刻最想被你忽略、但其实最关键的那件小事是什么？<br>3. 先别急着清未读消息。如果是“你想成为的那个人”，他今天头 15 分钟会先碰什么？ |
| **`midday`** | `11:30 – 13:59` | 1. 上半场刚落幕。刚过去这两小时如果拍成默片，观众会觉得主角正往哪儿走呢？<br>2. 午间中场哨。刚才那阵忙碌，有多少是真正在推进心愿，有多少是在帮别人搬砖？<br>3. 趁大脑还在消化午饭，跟自己对个暗号：上午算顺风局，还是被杂事牵着鼻子走？ |
| **`afternoon`** | `14:00 – 17:29` | 1. 下午茶时间是最容易切进“自动驾驶”的深水区。此刻你是在长叶子，还是在躲太阳？<br>2. 停三秒看一眼现在的标签页——它们是你要去的未来，还是大脑用来逃避的防空洞？<br>3. 如果今天只剩两小时可用，你最不甘心哪件事被拖到明天？ |
| **`evening`** | `17:30 – 21:29` | 1. 快收工了。今天哪个瞬间让你觉得自己像个活生生的人，而不是台自动回复机器？<br>2. 复盘不讲苦劳只看轨迹：今天你把时间主要投给了自己的心愿，还是投给了“不出丑”？<br>3. 天色暗下来了。今天最耗你电量的那件事，是真的重要，还是只是看起来很急？ |
| **`lateNight`** | `21:30 – 04:59` | 1. 还没睡呀。现在醒着，是因为真的在收尾重要事，还是舍不得结束这一天的“自由补偿”？<br>2. 深夜的大脑最会编理由也最脆弱。诚实点一下此刻状态，点完就早点去长树根吧。<br>3. 这一天快合上了。不管刚才在忙啥，先给自己这会儿的清醒记上一笔。 |

### 5.3 状态胶囊即时冷幽默回响（5 类 × 4 变体 = 20 条）

| 状态枚举 | 胶囊文案 | 0.5s 触发后的即时回响池（每次轮换不重复） |
| :--- | :--- | :--- |
| **`progress`** | `🌱 推进心愿` | 1. 收到。哪怕只往前蹭了两厘米，地心引力也拿你没办法了。<br>2. 稳。不用等什么“大块完美时间”，这种边角料里的推进最值钱。<br>3. 树梢上又冒了一丁点新绿。你比昨天那个只敢想不敢动的人强多了。<br>4. 行动是最好的反催眠药。保持这个手感，别急着一口吃成胖子。 |
| **`firefighting`** | `🔥 救火打杂` | 1. 消防队长辛苦。等这阵浓烟散了，记得给我们自己的小树苗留口空气。<br>2. 理解，打工人身不由己的时候多。只是别把“替别人灭火”当成自己的主线任务。<br>3. 忙碌最容易给人“我很充实”的错觉。这堆火扑完，待会儿记得抢回 5 分钟给自己。<br>4. 杂事像蒲公英，吹散一茬还有一茬。干完这一桩就先收手，喘口气。 |
| **`drift`** | `😶‍🌫️ 无意识摸鱼` | 1. 懂，大脑刚切去跑屏保了。能抓到自己在走神，就算半只脚迈回来了。<br>2. 抓个正着。没关系，人不是永动机，把正在刷的那个标签页合上就算赢。<br>3. 走神其实是大脑在抗议“任务太无聊或太模糊”。喝口水，咱们换个小切口再进。<br>4. 自动驾驶模式已被你手动接管。不用自责，刚才那几分钟就当给叶片吹了阵风。 |
| **`avoid`** | `🚧 卡住逃避` | 1. 大脑又在拉防空警报保护你啦？没事，先把这瓢水浇了，天塌不下来。<br>2. 诚实承认“我在躲”，比硬撑着假装很忙高级十倍。先停在原地看它五秒钟。<br>3. 往往不是你懒，是你潜意识里把那件事脑补得太庞大太可怕了。先只看第一步。<br>4. 躲一会儿不丢人。问自己一句：我到底是在怕做不好，还是单纯不想做这件事？ |
| **`recharge`** | `🔋 安心充电` | 1. 理直气壮地歇着，也是一种高级的正事。树根都是趁天黑不声不响长的。<br>2. 电量见底的时候硬推，只会磨出对心愿的厌烦。去晒晒太阳或者放空吧。<br>3. 只要是主动选择休息，而不是逃避后的躺平，这一瓢水就是最滋润的。<br>4. 歇够了再上场。真正想跑远路的人，从来不跟自己的休息时间过不去。 |

### 5.4 每日「折角心愿签」完整库（8 大轨迹母题 × 3 组 = 24 张成品签）

本地规则引擎会先根据当日浇水组合，将今天归入以下 **8 大状态轨迹母题** 之一，再从对应母题池中选取近期未出现过的一张签文（已全部去重并确保三段结构完整、可直接上线）：

#### 母题 1：`steady_growth`（顺风推进型：今日 `progress >= 2`）
1. **签面**：**芝麻开花 —— 节节高，但别忘了它也是一节一节长的**（“真正的复利感，往往藏在并不惊天动地的平淡推进里。”）  
   **共生侧写**：今天我在枝头听见好多声稳稳的脚步声。你没有等什么“状态拉满的完美下午”，而是见缝插针把心愿往前推了一截又一截。看着不炸裂，其实底气全在这儿。  
   **明日微补丁**：明早开始工作前，把今天顺手推进的那个断点文件/页面直接留在桌面上，省掉明天重新启动的摩擦力（约 2 分钟）。
2. **签面**：**水滴石穿 —— 不是水多有劲，是它天天路过同一块地方**（“身份的改变，就是靠这样一次次不声不响的投票。”）  
   **共生侧写**：今天看你切回自己心愿的时候越来越自然了，没有前几天那种“非要咬牙上战场”的沉重感。说明这颗心愿正在从“外来的任务”长成“你顺手就会做的事”。  
   **明日微补丁**：明天不用刻意加码，依然保持今天这个不费力的最小节奏；唯一的小动作是做完后默念一句“我就是会这样做事的人”（约 1 分钟）。
3. **签面**：**老牛拉车 —— 步子不大，但轮子没往泥坑里偏**（“能看清方向地慢走，远胜过蒙着眼狂奔。”）  
   **共生侧写**：今天你几乎没怎么被无关的噪音带跑偏。哪怕中间偶尔停下来喘口气，回过神还是自觉把方向盘拧回了正轨。小芽精今天长势极好，谢谢款待。  
   **明日微补丁**：明天如果遇到别人突然丢过来的杂事，先花 3 分钟把你自己的最小微动作先锁死在日历空隙里再回复对方（约 3 分钟）。

#### 母题 2：`firefighting_drain`（救火透支型：今日 `firefighting >= 2` 且 `progress === 0`）
4. **签面**：**泥菩萨过江 —— 先顾好自己这身泥巴**（“有时候用‘我很忙’当盾牌，只是为了躲开做真正重要的事时那点手足无措。”）  
   **共生侧写**：今天在标签栏旁边看你忙得脚不沾地，从早到晚都在替别人灭火、回消息、补窟窿。晚上回头一看，好像精疲力竭，又好像什么属于自己的东西也没留下。  
   **明日微补丁**：明天上午打开聊天软件和邮箱**之前**，先雷打不动给心愿留出 5 分钟开个头（哪怕只写三行废话），干完再去当好人（约 5 分钟）。
5. **签面**：**猴子掰玉米 —— 抱了一怀零碎，忘了最初找的是啥**（“别人的十万火急，常常只是你心愿的慢性失血。”）  
   **共生侧写**：今天你的屏幕一定切得飞快吧？每一次救火你都响应得很及时、很靠谱，唯独对我们一起埋下的那颗种子说了“等我有空再说”。它倒是不急，只是有点替你心疼这股好精力。  
   **明日微补丁**：明天中午休息前，挑一件其实“晚两小时再回也不会天塌”的杂事故意晾它一会儿，把省下的 5 分钟分给心愿（约 5 分钟）。
6. **签面**：**救急不救穷 —— 天天灭火的人，多半忘了修自己的防火墙**（“忙碌感是最合法的麻醉剂，让人没时间怀疑方向。”）  
   **共生侧写**：被一堆琐事推着跑完一整天，换谁都会觉得麻木又委屈。不怪你今天没空推进心愿，只提醒你轻轻照一眼：今天那些火，真的非你救不可吗？  
   **明日微补丁**：今晚睡前或明早，把明天最可能冲垮你的那个打扰源写在一张便签上，并预设一句温和的“我两点后再处理”（约 3 分钟）。

#### 母题 3：`autopilot_drift`（走神屏保型：今日 `drift >= 2` 且 `progress === 0`）
7. **签面**：**猫抓毛线团 —— 动静挺大，线头没往前走半寸**（“注意力去哪儿了，你的人生体验就在哪儿发芽。”）  
   **共生侧写**：今天大脑好像偷偷切了好几次屏保，刷着刷着一抬头，时间就滑过去了。好在每次点开胶囊时你都没有装作很忙，诚实抓到自己在走神，这本身就已经破掉一半惯性了。  
   **明日微补丁**：明天感觉又想顺手点开摸鱼网页时，先不关掉浏览器，只是站起来接半杯水顺便深呼吸三次再坐回来（约 2 分钟）。
8. **签面**：**风筝断了线 —— 看着在天上飘，其实全由风说了算**（“自动驾驶很舒服，只是它从来不带你去想去的地方。”）  
   **共生侧写**：今天像隔着一层毛玻璃过完了一样，对吧？既没怎么真正放松下来，也没推进心里惦记的那件事，留了一点说不清的空虚感。这种感觉很正常，它是大脑在提醒你“缺锚点了”。  
   **明日微补丁**：明早第一次坐到电脑前，先用 3 分钟在空白文档里写下“今天只做成这一件小事我就满意了”，把线头捏回手里（约 3 分钟）。
9. **签面**：**原地转磨 —— 腿酸得要命，窗外还是同一棵树**（“用低质量的信息投喂大脑，往往是在逃避轻微的焦躁。”）  
   **共生侧写**：我看你今天点进又退出好多零碎页面，其实你心里是有点烦躁想做点什么的，只是被一堆廉价多巴胺糊住了手脚。先把手机反扣过去一会儿，眼睛需要歇歇了。  
   **明日微补丁**：明天下午感到困倦走神那一刻，强行把正在用的工具切到纯白记事本，只凭记忆写 5 分钟不求好坏的草稿（约 5 分钟）。

#### 母题 4：`fear_avoidance`（畏难卡壳型：今日 `avoid >= 2`）
10. **签面**：**对着镜子打拳 —— 真正绊住你的，往往是脑子里的假想敌**（“拖延很少是因为懒，多半是想保护自己不被‘做不好’三个字刺伤。”）  
    **共生侧写**：今天好几次看你站到心愿门口，手放在门把上又缩了回去。我知道那种盯着空白界面却发沉的感觉——你不是不想动，你是把这一步的后果脑补得太重了。  
    **明日微补丁**：明天开始做这件事时，故意把预期降到“我要做一版极丑的垃圾草稿”，只限时 5 分钟，闹钟一响立刻允许自己停下（约 5 分钟）。
11. **签面**：**隔靴搔痒 —— 越不敢碰正主，心口越觉得闷**（“你越是绕着那件事走，它在你心里就会膨胀得越像一头怪兽。”）  
    **共生侧写**：这一天是不是过得有点像鞋里有颗小石子？干别的也不痛快，可要真蹲下来把石子倒掉又一直犯怵。谢谢你今天没有美化自己，坦白点出了“卡住逃避”。  
    **明日微补丁**：明天只做“准备工作”而不是“正式干活”——比如只建好文件夹、起个标题或列 3 个丑陋的关键词（约 3 分钟）。
12. **签面**：**老太太啃核桃 —— 看着外壳硬，其实缺的只是一条小缝**（“把任务拆小到让你觉得可笑，大脑的防空警报才会解除。”）  
    **共生侧写**：今天你的抗拒感很真实，我也在枝头跟着缩了缩脖子。通常出现这种全天候卡壳，说明目前这个动作对你来说太“整块”了，根本找不到抓手。  
    **明日微补丁**：明天拿出一张纸，把卡住你的那件事写成“傻瓜都能做的第 1 小步”，只做那 1 小步就收工（约 4 分钟）。

#### 母题 5：`pure_recharge`（安心回血型：今日 `recharge >= 2`）
13. **签面**：**磨刀不误砍柴工 —— 但前提是真在磨刀，不是躲进山洞**（“主动选择的休息是蓄水，麻木躺平才是漏水。”）  
    **共生侧写**：今天看你很诚实地给自己批了一天假（或者大幅降了档位）。小芽精在枝头也跟着伸了个大懒腰——树不能天天抽新条，地底下的根系正需要这样安静的夜晚。  
    **明日微补丁**：今晚睡前确认一下明天恢复运转的最小开关放在哪儿（比如把水杯和笔记本放好），明早醒来轻轻按一下就行（约 2 分钟）。
14. **签面**：**冬眠的刺猬 —— 把刺收起来晒太阳，明天才有力气赶路**（“不拿内疚感惩罚自己的休息，才能真正恢复心理电量。”）  
    **共生侧写**：难得看到你不跟自己较劲的一天。很多改变半途而废，不是因为偷懒，而是因为弦绷太紧突然啪地断掉。今天这份松弛，算我替你存进土壤里了。  
    **明日微补丁**：明天休息满血后，不要急着把今天没做的加倍补回来；照常做那一个 5 分钟最小动作就好（约 5 分钟）。
15. **签面**：**雨后春笋 —— 破土前那几天，土面上其实啥动静也没有**（“慢下来感受生活本身，心愿才不会变成另一副枷锁。”）  
    **共生侧写**：今天节奏很柔和，你允许自己从“必须产出的机器”退回成了普通人。感受一下刚才休息时有没有哪一刻觉得心里挺踏实的？记住那种感觉。  
    **明日微补丁**：明天挑一个心情最平静的时刻，问自己一句“今天最想顺手干成的一件小事是什么”，然后只做 5 分钟（约 5 分钟）。

#### 母题 6：`busy_then_hide`（先忙后逃型：早/午 `firefighting` 或 `progress`，晚间陷入 `avoid` / `drift`）
16. **签面**：**上坡挑担下坡滑 —— 白天扛住了外界，晚上没扛住自己的惯性**（“决策疲劳后，人最容易躲进不用动脑的舒适区。”）  
    **共生侧写**：前半天你其实表现得相当像个靠谱大人，到了傍晚电量条一红，整个人就滑进了卡壳或刷屏里。这不是人品问题，是人脑在疲惫后最本能的节能模式。  
    **明日微补丁**：明天别指望下班后还有精力靠意志力硬扛了；把心愿的 5 分钟小动作往前挪到上午或午休刚结束时完成（约 5 分钟）。
17. **签面**：**紧绷的橡皮筋 —— 拉了一整天，松手那刻弹得最乱**（“白天压抑了多少真实意愿，晚上就会用多少报复性放空找补回来。”）  
    **共生侧写**：今天我看得可真切：白天你一直在配合外部节奏走，到了晚上好不容易归自己了，却因为太累而不知怎么接手自己的心愿。先抱抱这个累坏了的大脑吧。  
    **明日微补丁**：明天傍晚下班或收工那一瞬间，先强制离屏闭眼呆坐 3 分钟做个“换挡仪式”，再决定接下来干嘛（约 3 分钟）。
18. **签面**：**半途扔扁担 —— 前半程挺稳，临门一脚被疲惫截了胡**（“别在电量低于 10% 的时候跟自己谈自律。”）  
    **共生侧写**：其实你今天并不算原地踏步，只是后半段能量跌破警戒线了。下次发现傍晚又开始原地打转时，干脆大大方方点一个“安心充电”，别一边愧疚一边刷手机。  
    **明日微补丁**：明天下午 4 点前就提前留好 5 分钟把心愿碰一下，晚上就能心安理得彻底关机休息（约 5 分钟）。

#### 母题 7：`late_comeback`（绝地回魂型：早/午 `avoid` 或 `drift`，傍晚出现 `progress`）
19. **签面**：**浪子回头金不换 —— 哪怕只赶上了最后一班车**（“打破‘今天已经废了’的破罐子破摔效应，你就赢了九成人。”）  
    **共生侧写**：老实说，白天看你一直在躲或者发呆，我还以为今天这颗果子要泡汤了。结果傍晚你居然自己把方向盘扳了回来！这种从泥潭里抬起脚的一瞬间，比一直顺风顺水更厉害。  
    **明日微补丁**：记住刚才那个“终于动手破冰”的小瞬间——把你是靠什么契机启动的记在心里，明天一早直接复刻那个开关（约 2 分钟）。
20. **签面**：**亡羊补牢 —— 晚是晚了点，好歹羊圈门终于钉上了**（“任何时候醒过来，都不算太晚。”）  
    **共生侧写**：从一整天的迷雾里硬生生抠出那么一点推进，小芽精头上的叶子今晚可算舒展开了。你看，很多事并没有大脑白昼里想象的那么难啃，对吧？  
    **明日微补丁**：明天早点把今天傍晚让你顺手做起来的那段材料摆在最显眼处，省得明早又要重头克服阻力（约 2 分钟）。
21. **签面**：**压哨三分 —— 前三节梦游，第四节终于想起自己上场了**（“情绪不需要等齐了再干活，动手本身就会制造好情绪。”）  
    **共生侧写**：今天是个漂亮的低开高走。刚才你点下推进心愿的那一刻，整个树梢的空气都亮了一点。别管前面浪费了多少时间，今天结尾是向上走的，这就够了。  
    **明日微补丁**：明天如果上午又出现卡壳预兆，心里默念“就算只做 3 分钟也算压哨得分”，先蹭一脚再说（约 3 分钟）。

#### 母题 8：`tug_of_war`（拉锯混战型：其余混合波动组合，有进有退有杂事）
22. **签面**：**麻雀虽小五脏俱全 —— 进两步退一步，才是正常人的真实一天**（“完美直线只存在于鸡汤书里，现实生长都是锯齿状的。”）  
    **共生侧写**：今天真是热闹的一天——有认真推进，也有被杂事打断和偶尔走神。这恰恰说明你今天没有靠麻木度日，而是在真实的生活里跟各种拉扯过招。很不错了。  
    **明日微补丁**：明天在第一次觉得被杂事拉走时，先喝口水停 10 秒，确认一下此刻是不是真的需要马上响应（约 2 分钟）。
23. **签面**：**摇橹过急滩 —— 看着左右晃悠，其实船头一直没丢**（“允许波动存在，才不会因为一点偏航就全盘放弃。”）  
    **共生侧写**：虽然今天各种状态切换得像天气预报一样多变，但整体上你没有把自己完全交出去。只要每天都有那么一次把注意力收回心愿身上，这棵树就不会歪。  
    **明日微补丁**：明天睡前只回想今天这几个波动里“最让你踏实的那 5 分钟”，明天优先再创造一次那种环境（约 5 分钟）。
24. **签面**：**酸甜苦辣一锅烩 —— 滋味挺杂，好歹没糊锅**（“能看清自己一天的起伏而不评判，本身就是高阶觉察。”）  
    **共生侧写**：今天既有想躲的瞬间，也有硬着头皮顶上去的时刻。我在标签栏旁陪你吹了一天风，觉得你比前几天更诚实、也更松弛了。今晚好好睡一觉。  
    **明日微补丁**：明天一早只给自己定一个比今天再小一圈的切入口，减少切换损耗，顺顺当当开个头（约 4 分钟）。

### 5.5 「修枝签」完整文案库（4 类触发场景 × 1 套 = 4 张成品修枝签）

| 触发场景 | 签面格言 & 共生洞察文案 | 3 个按钮预置导向文案 |
| :--- | :--- | :--- |
| **1. 连续 3 日阻力卡壳** | **穿小鞋走远路 —— 不是腿懒，是鞋硌脚**<br>这几个活跃日下来，每当聊到「{vision}」，你十次有七八次下意识点下逃避或跑去切屏保。别急着怪自己没毅力——按经验看，往往是这颗目标定得“硌脚”了：要么动作太大一想就累，要么这件事只是你“觉得自己应该做”的别人家的心愿。要不要给土壤松松土？ | `✂️ 剪轻一点`（把每天最小动作再砍半到 2–5 分钟）<br>`🌤️ 挪个向阳处`（换一个你精力没那么枯竭的提醒时段）<br>`🌱 坦诚换种`（承认心不在这儿，换一颗真正想长的心愿） |
| **2. 连续 4 日救火零推进** | **替人看瓜园 —— 自家门口早长满稗子了**<br>连续几天全是满屏救火打杂，心愿进度条纹丝未动。我知道你是个靠谱的人，别人找上门总不好推辞；可如果每天 24 小时全是别人的紧急事，这颗心愿就只能一直躺在花盆里当摆设。是时候用一点策略护住自己的小绿芽了，哪怕每天只抢回来五分钟。 | `✂️ 剪轻一点`（改成“早上一坐下先花 3 分钟碰一下再开消息”）<br>`🌤️ 挪个向阳处`（把首浇唤起提前到工作流打扰前）<br>`🌱 坦诚换种`（最近客观环境实在太高压，先换个抗压小目标） |
| **3. 连续 2 次微补丁失灵** | **画了地图不出门 —— 说明起点还是定远了**<br>连着两天你都很真诚地收下了“明日微补丁”，结果第二天忙起来还是没能把那一步迈出去。这说明那个 5 分钟小补丁依然带有摩擦力——你不需要咬牙硬撑，只需要再往回退半步，退到一个你闭着眼都能顺手完成的动作上。 | `✂️ 剪轻一点`（把动作缩成“仅打开文件看一眼”）<br>`🌤️ 挪个向阳处`（换个不容易被截胡的时间窗口）<br>`🌱 坦诚换种`（重新审视这个心愿是不是还值得继续） |
| **4. AI 语义识别重复卡点** | **同一块石头绊三回 —— 别硬跨了，搬开它**<br>翻了翻你最近几天顺手写的备注，发现「{aiDetectedFriction}」这件事反复在扯你的后腿。每次看似是不同的忙，底下卡住的其实是同一根筋。与其每天跟同一堵墙较劲，不如趁今晚一起把这棵树修剪到顺手的位置。 | `✂️ 剪轻一点`（{aiSuggestedTinyLever}）<br>`🌤️ 挪个向阳处`（调整提醒节奏避开当前卡点）<br>`🌱 坦诚换种`（放下内耗，换一个更贴合当下的方向） |

---

## 6. 数据结构与本地/AI 双模引擎规范

### 6.1 `chrome.storage.local` 三层记忆 Schema（TypeScript 契约）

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

### 6.2 基于 `Temporal` 与 `Intl.DurationFormat` 的本地时间引擎

所有日历日期、首浇钟点与冷却倒计时统一使用 `Temporal`（Chrome 144+ 原生内置），并对 Chrome 135–143 提供零依赖的本地日期/毫秒兜底（严禁从 CDN 加载 polyfill，以符合 MV3 CSP）：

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

### 6.3 本地确定性轨迹匹配与去重算法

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

### 6.4 双模 AI 引擎接入与 Prompt 规范

- **渠道 1（零费用浏览器内置 AI — Chrome `LanguageModel` API）**：
  - 仅使用现代标准全局对象 `'LanguageModel' in self`（严禁使用已废弃的 `self.ai.languageModel` 或 `aiLanguageModelOriginTrial` 权限）。
  - **手势驱动下载与可用性检测**：在设置弹窗中先调用 `await LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['zh'] }], expectedOutputs: [{ type: 'text', languages: ['zh'] }] })`。当返回 `'downloadable'` 或 `'downloading'` 时，**绝不在加载时自动调用 `create()`**，必须由用户点击 `[下载/启用浏览器本地模型]` 按钮（用户手势上下文）触发 `LanguageModel.create({ monitor })`，并通过带可访问名称的 `<progress max="1">` 与 `aria-live="polite"` 区域实时播报进度。
  - **会话预热、克隆与显式销毁**：当用户当日已有 2 次浇水记录并打开 Popup 准备完成第 3 次时，可提前用 `initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }]` 预热 `baseSession`；生成签文时调用 `const taskSession = await baseSession.clone()`，在 `try / finally` 中确保任务结束立即调用 `taskSession.destroy()` 释放端侧内存。
  - **结构化输出（`responseConstraint`）与无 `maxLength` 铁律**：将输出 JSON Schema 作为普通对象传入 `taskSession.prompt(userPrompt, { responseConstraint: schema, signal })`。**严禁在 `responseConstraint` 中设置 `maxLength`**（避免端侧模型在接近字数上限时切换成高密度外语或表情乱码），字数裁剪统一在客户端 JS 中温和完成。
- **渠道 2（BYOK 自定义模型）**：用户填写兼容 OpenAI Chat Completions 格式的 Endpoint + Model + API Key（如 DeepSeek、Claude 中转、OpenAI 等）。开启时才按需请求用户配置的单一域名。
- **安全渲染与降级铁律**：
  - 所有 AI 调用均向 `prompt()` 传入 `AbortSignal.timeout(8000)`（注意：`signal` 传给 `prompt()` 而非 `LanguageModel.create()`）；任一环节超时、离线或校验失败，**立刻静默回退至 6.3 本地精品引擎**，绝不向用户报错卡死界面。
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

## 7. 权限边界与下一阶段工程衔接

### 7.1 Chrome Manifest V3 最小权限与运行时安全铁律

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

### 7.2 Phase 2 工程实施衔接路线

待你审阅并微调完本 [DESIGN.md](file:///home/jake/projects/lifepatch/DESIGN.md) 后，下一阶段可直接基于本文档生成：
1. **`AGENTS.md`**：锁定原生零构建 Chrome MV3 架构约定、设计 Token、词包模块化文件组织与安全护栏，并写入以下浏览器支持策略：
   > **Browser Support:** Target Chromium / Chrome Extension MV3 (`minimum_chrome_version` 135, primary runtime Chrome 148+). Allow Newly Available and Chromium-shipped features; never load external CDN polyfills (blocked by MV3 CSP), and only include zero-dependency local fallbacks `<= 20` lines where needed for Chrome 135–150 compatibility.
2. **`PLAN.md`**：拆解可直接加载调试的 MVP 工程实现步骤（`manifest.json`、`background/service-worker.js` 闹钟状态机、`data/voice-packs/desk-buddy.js`、`engine/memory-and-matcher.js`、`popup/` 极简交互与 SVG 小芽精/标本枝条渲染）。
