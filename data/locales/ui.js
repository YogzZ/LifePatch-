/**
 * Bilingual UI string dictionary and lightweight interpolation helper.
 * Pure zero-DOM module: safe in Service Worker, Popup, and Node.js tests.
 */

import { normalizeLocale } from '../../engine/i18n.js';

export const UI_COPY = Object.freeze({
  en: Object.freeze({
    // App & shared controls
    appTitle: 'LifePatch',
    cancel: 'Cancel',
    close: 'Close',
    saveSettings: 'Save Settings',
    confirmChanges: 'Apply Change',
    backArrow: '← Back',

    // View 1: 60-second Onboarding / Replant
    onboardingTagNew: 'Voice Pack v1',
    onboardingTagReplant: 'Plant a New Seed',
    onboardingHeading: 'Skip the heavy resolutions. Plant something light.',
    onboardingStepVoicePack: '1. Pick a desk sprout to keep you company',
    onboardingVoicePackAria: 'Voice pack choices',
    voicePackBadgeCurrent: 'Built-in',
    voicePackBadgeSoon: 'Coming soon',
    voicePackSoonHint: 'Desk Buddy keeps you company in v1 — more voice packs are on the way.',
    onboardingStepVision: '2. Over the next month, which direction do you want to grow?',
    onboardingVisionPlaceholder: 'e.g. Ship a rough working prototype of that side project...',
    onboardingVisionPresetsAria: 'Wish inspiration presets',
    onboardingVisionError: 'Write one wish you want to nudge forward, or tap a preset above.',
    onboardingStepLever: '3. With just 5–10 minutes a day, what is the smallest first step?',
    onboardingLeverPlaceholder: 'e.g. Open the editor and write 10 lines or 3 bullet points',
    onboardingLeverError: 'Pick a tiny 5-minute action you can touch on low-energy days.',
    onboardingStepAntiVision: '4. What old loop usually pulls you back to square one?',
    onboardingAntiVisionPresetsAria: 'Common drift traps',
    onboardingAntiVisionPlaceholder: 'Tap a common loop above, or write your own',
    onboardingAntiVisionError: 'Choose or jot down the loop that trips you up most often.',
    onboardingSubmit: 'Plant This Seed',
    onboardingCancelReplant: 'Keep my current seed',
    onboardingAnnounceVisionRequired: 'Please write one wish you want to nudge forward',
    onboardingAnnounceLeverRequired: 'Please enter a tiny 5-minute daily action',
    onboardingAnnounceAntiVisionRequired: 'Please choose or write the old loop that pulls you back',
    onboardingAnnouncePlanted: 'Wish seed planted in the soil',

    // View 2: Daily Check-in Main Card
    checkinWishPrefix: 'Wish: {vision}',
    checkinWaterProgressAria: "Today's check-ins {count}/3",
    openSettingsAria: 'Open settings',
    openSettingsTitle: 'Settings',
    yesterdayPatchText: "Yesterday's micro-patch: {microPatch}",
    yesterdayPatchAck: 'Took a small step',
    stateCapsulesAria: 'Current state',
    checkinStateError: 'Pick the state capsule that fits this moment best.',
    checkinNoteLabel: "Jot down what you're stuck on or doing (optional)",
    checkinNotePlaceholder: "Jot down what's blocking you or what you're doing (optional)",
    checkinSubmitPrimary: 'Water check-in →',
    checkinSubmitBonus: 'Log another (bonus) →',
    cooldownPanelAria: 'In cooldown',
    cooldownTimerText: 'Next check-in ready in {remaining}',
    bonusSummary: 'Jot a quick note',
    bonusStateLabel: 'Current state',
    bonusNoteLabel: 'Add an optional quick note',
    bonusNotePlaceholder: 'A passing thought, snag, or spark...',
    bonusSubmit: "Save to today's log",
    openArchiveBtn: 'Herbarium Archive',
    patchSealReady: "Today's patch note is ready · Open",
    patchSealRevisit: "Today's patch note · Revisit",
    patchSealAccepted: "Today's patch note · Accepted",
    checkinAnnounceStateRequired: 'Please pick the state capsule that fits this moment best',
    checkinAnnounceLogged: 'Logged check-in {count} of 3 today',
    checkinAnnounceUnlocked: "Completed check-in 3 of 3 today — today's patch note is ready",
    bonusAnnounceSaved: "Saved to today's trail",

    // Component: Herbarium Branch
    herbariumEmptyAria: 'Initial herbarium branch awaiting first check-in',
    herbariumActiveAria: 'Herbarium branch for the past {count} active days',
    herbariumNoteKindWish: 'Patch Note',
    herbariumNoteKindPruning: 'Pruning Note',
    herbariumFruitAria: 'Day {dayNum} {kind}: {summary}',
    herbariumMetaLine: 'Day {dayNum} · {date}{pruningSuffix}',
    herbariumPruningSuffix: ' · Pruning',

    // View 3: Daily Patch Note / On-Demand Pruning Note
    patchDayBadge: 'Day {dayNumber} · {date}',
    patchPruningBadge: '✂️ Loosen the soil',
    patchLoadingTitle: "Today's Patch Note",
    patchLoadingReflection: "Your desk sprout is gathering today's trail…",
    patchMicroLabel: "Tomorrow's Micro-Patch (~5 min)",
    acceptPatchBtn: 'Accept this tiny pact',
    skipPatchBtn: 'Play it by ear',
    patchBadgeAccepted: '✓ Tiny pact accepted',
    patchBadgeSkipped: 'Chosen for today: play it by ear',
    patchAnnounceAccepted: "Accepted tomorrow's tiny pact",
    patchAnnounceSkipped: 'Set to play it by ear tomorrow',
    pruneShrinkFallback: 'Trim the daily step down to 2–3 min',
    pruneRescheduleFallback: 'Shift reminders to a steadier energy block',
    pruneReplantFallback: 'Archive this wish kindly and plant a new seed',
    pruneShrinkBtn: '✂️ Trim it lighter ({hint})',
    pruneRescheduleBtn: '🌤️ Move to sunnier hours ({hint})',
    pruneReplantBtn: '🌱 Replant honestly ({hint})',
    pruneDismissBtn: 'Leave as is for now — revisit in a few days',
    pruneDoneShrink: '✓ Daily step trimmed lighter',
    pruneDoneReschedule: '✓ Shifted to a smoother reminder rhythm',
    pruneDoneReplant: '✓ Archived old seed kindly and started fresh',
    pruneDoneDismissed: 'Left as is — quiet for the next 5 days',
    pruneDoneFallback: '✓ Pruning adjustment saved',
    pruneAnnounceDismissed: 'Left as is — quiet for the next 5 days',
    pruneAnnounceShrunk: 'Daily minimum step trimmed lighter',
    pruneAnnounceRescheduled: 'Updated reminder time and cooldown rhythm',

    // Dialog 1: Settings & AI Bridge
    settingsTitle: 'Settings & Preferences',
    settingsCloseAria: 'Close settings',
    settingsLanguageHeading: 'Language',
    settingsLanguageLabel: 'Display language',
    settingsLanguageOptionAuto: 'Follow Browser Language',
    settingsLanguageOptionEn: 'English',
    settingsLanguageOptionZh: '简体中文',
    settingsLanguageHint: 'Defaults to your Chrome UI language; switch anytime.',
    settingsRemindersHeading: 'Reminders & Cooldown',
    settingsFirstNudgeLabel: 'Daily first check-in reminder',
    settingsClearNudgeBtn: 'Turn off first reminder',
    settingsFirstNudgeHint: 'Default 09:30; clear to log only when you open the popup.',
    settingsCooldownLabel: 'Daytime cooldown (120–180 min)',
    settingsJitterLabel: 'Enable ±15 min gentle jitter',
    settingsNotificationsLabel: 'Show lightweight desktop notifications',
    settingsAiHeading: 'Patch Note Engine',
    settingsAiProviderLabel: 'Generation mode',
    settingsAiProviderOff: 'Local curated voice pack only (offline)',
    settingsAiProviderChrome: 'Chrome Built-in AI (LanguageModel)',
    settingsAiProviderByok: 'Custom BYOK endpoint (OpenAI-compatible)',
    chromeAiStatusInitial: 'Checking Chrome built-in model status…',
    chromeAiStatusChecking: 'Checking Chrome built-in local model…',
    chromeAiStatusAvailable: 'Chrome built-in local model is ready (works offline).',
    chromeAiStatusDownloadable: 'On-device model is available. Click below to download it.',
    chromeAiStatusDownloading: 'On-device model is downloading. Click below to track progress.',
    chromeAiStatusUnavailable:
      'Chrome LanguageModel is unavailable here; LifePatch will quietly fall back to the local pack.',
    chromeAiStatusStarting: 'Starting on-device model download…',
    chromeAiStatusProgress: 'Downloading local model: {percent}%',
    chromeAiStatusDownloadDone: 'Chrome built-in local model downloaded and ready.',
    chromeAiAnnounceReady: 'Chrome built-in local model is ready',
    chromeAiStatusDownloadFailed:
      'Download incomplete — you can retry later. The local voice pack keeps working.',
    chromeAiProgressAria: 'Chrome local model download progress',
    chromeAiDownloadBtn: 'Download / Enable Local Model',
    byokEndpointLabel: 'API Endpoint',
    byokEndpointPlaceholder: 'https://api.openai.com/v1/chat/completions',
    byokEndpointError: 'Enter a valid HTTPS endpoint URL.',
    byokEndpointInvalidAnnounce: 'Enter a valid HTTPS endpoint URL',
    byokEndpointHttpsError: 'BYOK endpoints must use HTTPS',
    byokMissingFieldsError: 'Enter both a model name and an API key',
    byokModelLabel: 'Model Name',
    byokModelPlaceholder: 'gpt-4o-mini',
    byokApiKeyLabel: 'API Key (stored locally only)',
    byokApiKeyPlaceholder: 'sk-...',
    settingsMemoryHeading: 'Seed & Local Memory',
    settingsExportBtn: 'Export JSON Backup',
    settingsReplantBtn: 'Plant a New Seed',
    settingsExportStatus: 'Backup prepared (API Key redacted).',
    settingsExportAnnounce: 'JSON backup exported',
    settingsPermissionDenied: 'Domain permission was not granted; BYOK config was not saved.',
    settingsPermissionError:
      'Failed to request domain permission. Check the endpoint URL and try again.',
    settingsSavedAnnounce: 'Settings saved',

    // Dialog 2: Herbarium Archive & Seed Treehole
    archiveTitle: 'Herbarium Archive',
    archiveCloseAria: 'Close archive',
    archiveNotesHeading: 'Patch Note Timeline',
    archiveNotesEmpty:
      'No patch notes pressed yet. Check in 3 times a day to press your first specimen.',
    archiveNoteReadBtn: 'Read',
    archiveNoteMicroPrefix: 'Micro-patch: {microPatch}',
    archiveSeedsHeading: 'Past Seed Treehole',
    archiveSeedsEmpty:
      'The treehole is empty for now. Seeds you kindly set down rest quietly here.',
    archiveDefaultReason: 'Kindly let go',
    archiveReplantReason: 'Planted a fresh seed',

    // Dialog 3: Pruning Quick Micro-Edit
    pruningDialogTitle: 'Loosen the Soil',
    pruningDialogCloseAria: 'Close pruning panel',
    pruningLeverLabel: 'Trim the daily step down to something you can touch in 2 minutes',
    pruningLeverPlaceholder: 'e.g. Just open the file and write 1 line',
    pruningLeverError: 'Enter a lighter minimum action.',
    pruningNudgeLabel: 'First reminder time',
    pruningCooldownLabel: 'Daytime cooldown (120–180 min)',

    // Engine & Service Worker fallbacks
    matcherFallbackVision: 'this wish',
    matcherReasonAvoidanceStreak:
      'High share of dodging or zoning out across the last 3 active days',
    matcherReasonFirefightingSqueeze:
      'Heavy firefighting with zero forward movement over the last 4 active days',
    matcherReasonPatchFriction:
      'Two accepted micro-patches in a row were followed by days with no forward movement',
    aiReasonSemanticFriction: 'Recurring friction cues spotted in recent check-in notes',
    swFallbackFirstWaterTitle: 'LifePatch · Time for check-in #1',
    swFallbackFirstWaterMessage:
      'Take 3 seconds to notice where your day is actually drifting.',
    swFallbackCooldownTitle: 'LifePatch · Cooldown finished',
    swFallbackCooldownMessage:
      'Ready for your next check-in — take 3 seconds for an honest tap.',
    cooldownReadyNow: 'Ready now',
    cooldownUnderOneMinute: 'under 1 min',
    cooldownHoursMinutesShort: '{hours} hr {minutes} min',
    cooldownHoursShort: '{hours} hr',
    cooldownMinutesShort: '{minutes} min',
    leverShrinkDefault: 'Open the file or page and write 1 rough line (about 2 min)',
    leverShrinkWrap: 'Spend just 2 minutes on the first tiny piece of: {lever}',
    leverShrinkMinutes: '2 min',
    leverShrinkWordCount: '10 words',
    leverShrinkSingleUnit: '1 {unit}',
  }),

  zh: Object.freeze({
    // App & shared controls
    appTitle: 'LifePatch',
    cancel: '取消',
    close: '收起',
    saveSettings: '保存设置',
    confirmChanges: '确认调整',
    backArrow: '← 返回',

    // View 1: 60-second Onboarding / Replant
    onboardingTagNew: '词包 v1',
    onboardingTagReplant: '换种新心愿',
    onboardingHeading: '先别立太重的 Flag，种颗轻的。',
    onboardingStepVoicePack: '1. 挑一只陪你吹风的小芽精',
    onboardingVoicePackAria: '词包选择',
    voicePackBadgeCurrent: '当前内置',
    voicePackBadgeSoon: '敬请期待',
    voicePackSoonHint: '首版先由办公桌搭子陪你，更多词包即将开放',
    onboardingStepVision: '2. 接下来一个月，想往哪边长一点？',
    onboardingVisionPlaceholder: '例如：把搁置的副业原型敲出来...',
    onboardingVisionPresetsAria: '向阳心愿灵感',
    onboardingVisionError: '请先写一句你想推进的心愿，或点选上方灵感词条。',
    onboardingStepLever: '3. 每天只花 5–10 分钟，最小的那一步是什么？',
    onboardingLeverPlaceholder: '例如：打开编辑器写 10 行或列 3 个点',
    onboardingLeverError: '给自己留一个 5 分钟就能碰一下的最小动作。',
    onboardingStepAntiVision: '4. 最容易把你拽回原地的老套路是？',
    onboardingAntiVisionPresetsAria: '防杂草老套路',
    onboardingAntiVisionPlaceholder: '点选上方常见套路，或自定义一句',
    onboardingAntiVisionError: '挑一个或写一句最常把你拉回原地的老套路。',
    onboardingSubmit: '把种子埋进土里',
    onboardingCancelReplant: '先不换了，回到当前种子',
    onboardingAnnounceVisionRequired: '请先写一句你想推进的心愿',
    onboardingAnnounceLeverRequired: '请填写每天 5 分钟就能碰一下的最小动作',
    onboardingAnnounceAntiVisionRequired: '请选择或填写最容易拉回原地的老套路',
    onboardingAnnouncePlanted: '心愿种子已埋进土里',

    // View 2: Daily Check-in Main Card
    checkinWishPrefix: '心愿：{vision}',
    checkinWaterProgressAria: '今日浇水进度 {count}/3',
    openSettingsAria: '打开设置',
    openSettingsTitle: '设置',
    yesterdayPatchText: '昨日留的小补丁：{microPatch}',
    yesterdayPatchAck: '已蹭了一步',
    stateCapsulesAria: '此刻状态',
    checkinStateError: '先选一枚最贴近此刻的状态胶囊。',
    checkinNoteLabel: '顺手补一句现在卡在哪或正在忙啥（可选）',
    checkinNotePlaceholder: '顺手补一句现在卡在哪/在忙啥 (可选)',
    checkinSubmitPrimary: '浇这瓢水 →',
    checkinSubmitBonus: '再记一笔（自由补水） →',
    cooldownPanelAria: '冷却中',
    cooldownTimerText: '再过 {remaining} 可浇下一瓢',
    bonusSummary: '随手记一笔',
    bonusStateLabel: '此刻状态',
    bonusNoteLabel: '随手补充一句（可选）',
    bonusNotePlaceholder: '突然冒出的想法、卡点或小灵感，随时记一笔...',
    bonusSubmit: '存进今日记忆流',
    openArchiveBtn: '标本档案',
    patchSealReady: '今日心愿签已结出 · 翻开',
    patchSealRevisit: '今日心愿签 · 再看看',
    patchSealAccepted: '今日心愿签 · 已领约定',
    checkinAnnounceStateRequired: '请先选一枚最贴近此刻的状态胶囊',
    checkinAnnounceLogged: '已记录今日第 {count} 瓢水',
    checkinAnnounceUnlocked: '已完成今日第 3 瓢水，折角心愿签已结出',
    bonusAnnounceSaved: '已记入今日记忆流',

    // Component: Herbarium Branch
    herbariumEmptyAria: '尚未浇水的初始植物标本枝条',
    herbariumActiveAria: '最近 {count} 个活跃日的植物标本枝条',
    herbariumNoteKindWish: '心愿签',
    herbariumNoteKindPruning: '修枝签',
    herbariumFruitAria: '第 {dayNum} 天{kind}：{summary}',
    herbariumMetaLine: 'Day {dayNum} · {date}{pruningSuffix}',
    herbariumPruningSuffix: ' · 修枝',

    // View 3: Daily Patch Note / On-Demand Pruning Note
    patchDayBadge: 'Day {dayNumber} · {date}',
    patchPruningBadge: '✂️ 给种子松松土',
    patchLoadingTitle: '今日心愿签',
    patchLoadingReflection: '小芽精正在整理今天的轨迹…',
    patchMicroLabel: '明日微补丁（约 5 分钟）',
    acceptPatchBtn: '收下这个小约定',
    skipPatchBtn: '明天随缘',
    patchBadgeAccepted: '✓ 已收下这个小约定',
    patchBadgeSkipped: '今日已选：明天随缘',
    patchAnnounceAccepted: '已收下这个明日小约定',
    patchAnnounceSkipped: '已选择明天随缘',
    pruneShrinkFallback: '把最小动作再减半到 2–3 分钟',
    pruneRescheduleFallback: '换一个精力更稳的提醒时段',
    pruneReplantFallback: '把当前心愿温和封存，换一颗新种子',
    pruneShrinkBtn: '✂️ 剪轻一点（{hint}）',
    pruneRescheduleBtn: '🌤️ 挪个向阳处（{hint}）',
    pruneReplantBtn: '🌱 坦诚换种（{hint}）',
    pruneDismissBtn: '先保持原样，过几天再说',
    pruneDoneShrink: '✓ 已把每日小步剪轻',
    pruneDoneReschedule: '✓ 已挪到更顺手的提醒时段',
    pruneDoneReplant: '✓ 已诚实封存旧种子并开启新篇',
    pruneDoneDismissed: '已先保持原样，未来 5 天内不再打扰',
    pruneDoneFallback: '✓ 已记录修枝调整',
    pruneAnnounceDismissed: '已先保持原样，未来 5 天内不再打扰',
    pruneAnnounceShrunk: '已把每日最小动作剪轻',
    pruneAnnounceRescheduled: '已调整提醒时段与冷却节奏',

    // Dialog 1: Settings & AI Bridge
    settingsTitle: '设置与偏好',
    settingsCloseAria: '关闭设置',
    settingsLanguageHeading: '界面语言',
    settingsLanguageLabel: '显示语言',
    settingsLanguageOptionAuto: '跟随浏览器语言',
    settingsLanguageOptionEn: 'English',
    settingsLanguageOptionZh: '简体中文',
    settingsLanguageHint: '默认跟随 Chrome 界面语言，也可随时手动切换。',
    settingsRemindersHeading: '提醒与冷却节奏',
    settingsFirstNudgeLabel: '每日首浇唤起时间',
    settingsClearNudgeBtn: '关闭首浇提醒',
    settingsFirstNudgeHint: '默认 09:30；清空表示仅手动打开时记录。',
    settingsCooldownLabel: '日间冷却间隔（120–180 分钟）',
    settingsJitterLabel: '启用 ±15 分钟微随机抖动',
    settingsNotificationsLabel: '开启桌面轻量通知',
    settingsAiHeading: '智能签文引擎',
    settingsAiProviderLabel: '生成模式',
    settingsAiProviderOff: '仅本地精品词包（零配置离线）',
    settingsAiProviderChrome: 'Chrome 内置本地 AI（LanguageModel）',
    settingsAiProviderByok: '自定义 BYOK 接口（OpenAI 兼容）',
    chromeAiStatusInitial: '检测浏览器内置模型状态中…',
    chromeAiStatusChecking: '正在检测 Chrome 内置本地模型状态…',
    chromeAiStatusAvailable: 'Chrome 内置本地模型已就绪（离线可用）',
    chromeAiStatusDownloadable: '检测到可启用端侧本地模型，请点击下方按钮手动下载。',
    chromeAiStatusDownloading: '本地模型正在下载中，可点击下方按钮追踪进度。',
    chromeAiStatusUnavailable:
      '当前环境暂不支持 Chrome LanguageModel，将自动静默回退至本地词包。',
    chromeAiStatusStarting: '正在启动本地模型下载…',
    chromeAiStatusProgress: '本地模型下载中：{percent}%',
    chromeAiStatusDownloadDone: 'Chrome 内置本地模型下载完成，已就绪',
    chromeAiAnnounceReady: 'Chrome 内置本地模型已就绪',
    chromeAiStatusDownloadFailed: '下载未完成，稍后可重试，期间仍可使用本地精品词包。',
    chromeAiProgressAria: 'Chrome 本地模型下载进度',
    chromeAiDownloadBtn: '下载 / 启用浏览器本地模型',
    byokEndpointLabel: '接口地址（Endpoint）',
    byokEndpointPlaceholder: 'https://api.deepseek.com/v1/chat/completions',
    byokEndpointError: '请填写合法的 HTTPS 接口地址。',
    byokEndpointInvalidAnnounce: '请填写合法的 HTTPS 接口地址',
    byokEndpointHttpsError: 'BYOK 接口必须使用 HTTPS 协议',
    byokMissingFieldsError: '请填写模型名称与 API Key',
    byokModelLabel: '模型名称（Model）',
    byokModelPlaceholder: 'deepseek-chat',
    byokApiKeyLabel: 'API Key（仅保存在本地）',
    byokApiKeyPlaceholder: 'sk-...',
    settingsMemoryHeading: '种子与本地记忆',
    settingsExportBtn: '导出 JSON 备份',
    settingsReplantBtn: '重启一颗新种子',
    settingsExportStatus: '已生成脱敏备份（API Key 已隐藏）。',
    settingsExportAnnounce: '已导出 JSON 备份',
    settingsPermissionDenied: '未获得该域名访问权限，暂未保存 BYOK 配置',
    settingsPermissionError: '请求域名权限失败，请确认接口地址后重试',
    settingsSavedAnnounce: '设置已保存',

    // Dialog 2: Herbarium Archive & Seed Treehole
    archiveTitle: '植物标本档案',
    archiveCloseAria: '关闭档案',
    archiveNotesHeading: '心愿签时间轴',
    archiveNotesEmpty: '还没有结出心愿签，每天浇满 3 瓢水就会在这里存成标本。',
    archiveNoteReadBtn: '翻阅',
    archiveNoteMicroPrefix: '微补丁：{microPatch}',
    archiveSeedsHeading: '历史种子树洞',
    archiveSeedsEmpty: '树洞里暂时空空的，放下的旧心愿会安静躺在这里。',
    archiveDefaultReason: '已诚实放下',
    archiveReplantReason: '主动重启新种子',

    // Dialog 3: Pruning Quick Micro-Edit
    pruningDialogTitle: '给种子松松土',
    pruningDialogCloseAria: '关闭修枝面板',
    pruningLeverLabel: '把每天最小动作剪轻到 2 分钟能碰一下',
    pruningLeverPlaceholder: '例如：仅打开文档并写下第 1 句',
    pruningLeverError: '请填写剪轻后的最小动作。',
    pruningNudgeLabel: '首浇唤起时段',
    pruningCooldownLabel: '日间冷却间隔（120–180 分钟）',

    // Engine & Service Worker fallbacks
    matcherFallbackVision: '这颗心愿',
    matcherReasonAvoidanceStreak: '最近 3 个活跃日卡住或走神占比偏高',
    matcherReasonFirefightingSqueeze: '最近 4 个活跃日持续救火且心愿零推进',
    matcherReasonPatchFriction: '连续 2 次收下明日微补丁后次日均未推进',
    aiReasonSemanticFriction: '近期随手记多次出现同类阻力信号',
    swFallbackFirstWaterTitle: 'LifePatch · 该浇今天第一瓢水了',
    swFallbackFirstWaterMessage: '花 3 秒看看此刻状态，小芽精还在等你。',
    swFallbackCooldownTitle: 'LifePatch · 冷却结束',
    swFallbackCooldownMessage: '可以浇下一瓢水了，顺便抓一下现在的状态。',
    cooldownReadyNow: '现在可浇水',
    cooldownUnderOneMinute: '不足 1 分钟',
    cooldownHoursMinutesShort: '{hours}小时{minutes}分钟',
    cooldownHoursShort: '{hours}小时',
    cooldownMinutesShort: '{minutes}分钟',
    leverShrinkDefault: '仅打开相关文件看一眼并写下 1 句（约 2 分钟）',
    leverShrinkWrap: '只用 2 分钟做「{lever}」的第 1 个微动作',
    leverShrinkMinutes: '2 分钟',
    leverShrinkWordCount: '20 字',
    leverShrinkSingleUnit: '1 {unit}',
  }),
});

/**
 * Return the complete UI copy dictionary for the given locale ('en' or 'zh').
 * @param {string} [locale='en']
 * @returns {Readonly<Record<string, string>>}
 */
export function getUiCopy(locale = 'en') {
  const normalized = normalizeLocale(locale);
  return UI_COPY[normalized] || UI_COPY.en;
}

/**
 * Translate a UI copy key for the given locale and interpolate `{varName}` placeholders.
 * @param {string} locale
 * @param {string} key
 * @param {Record<string, string | number | null | undefined>} [vars={}]
 * @returns {string}
 */
export function t(locale, key, vars = {}) {
  const dict = getUiCopy(locale);
  const template = Object.hasOwn(dict, key)
    ? dict[key]
    : Object.hasOwn(UI_COPY.en, key)
      ? UI_COPY.en[key]
      : String(key);

  if (!vars || typeof vars !== 'object') {
    return template;
  }

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => {
    if (Object.hasOwn(vars, name) && vars[name] !== undefined && vars[name] !== null) {
      return String(vars[name]);
    }
    return match;
  });
}
