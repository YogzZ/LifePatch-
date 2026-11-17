English | [简体中文](zh/ARCHITECTURE.md)

# LifePatch Technical Architecture Specification

> **Document Role**: Authoritative engineering and architecture specification for **LifePatch** (Chrome Manifest V3 browser extension). Implements every product rule in [PRODUCT.md](PRODUCT.md) while locking in the zero-build native stack, modern Web Platform primitives, three-layer local storage schemas, bilingual i18n architecture, `Temporal`/AI engines, and MV3 security boundaries.

---

## 1. Technology Stack & Directory Topology

### 1.1 Stack Constraints & Browser Support Policy
- **Zero-Build Native Architecture**: Vanilla HTML5 + Modern CSS + Native ES Modules (`.js` / `.mjs`). Zero bundlers (Webpack/Vite/Rollup/Parcel), zero transpilers (Babel/TypeScript), zero UI frameworks, and zero runtime npm dependencies. The repository root loads directly via `chrome://extensions` → **Load unpacked**.
- **Browser Support**: Targets Chromium / Chrome Extension MV3 (`minimum_chrome_version`: `"135"`, primary runtime Chrome 148+). Uses Newly Available and Chromium-shipped features; **never** loads external CDN polyfills (blocked by MV3 CSP); limits compatibility shims for Chrome 135–150 to zero-dependency local fallbacks of `<= 20` lines.
- **English-First Engineering Conventions**: All source comments, JSDoc type annotations, test descriptions, and primary engineering docs (`README.md`, `AGENTS.md`, `docs/*.md`) are written in idiomatic English. Localized Chinese copy lives exclusively in dedicated i18n/voice-pack modules and `docs/zh/*.md`.

### 1.2 Directory Layout & Module Boundaries

```text
lifepatch/
├── README.md                     # English open-source entry README
├── AGENTS.md                     # Workspace engineering & persona guardrails
├── manifest.json                 # MV3 manifest (default_locale: "en", min Chrome 135)
├── _locales/
│   ├── en/messages.json          # English MV3 extension name, description, action title
│   └── zh_CN/messages.json       # Simplified Chinese MV3 extension metadata
├── icons/                        # Exact RGBA PNGs (16x16, 48x48, 128x128)
├── background/
│   └── service-worker.js         # Stateless MV3 event hub (top-level sync listeners)
├── data/
│   ├── locales/
│   │   └── ui.js                 # Pure zero-DOM bilingual UI copy dictionary ('en' / 'zh')
│   └── voice-packs/
│       ├── index.js              # Locale-aware VoicePack registry & lookup helpers
│       ├── desk-buddy.js         # Simplified Chinese desk-buddy pack (DESK_BUDDY_PACK)
│       └── desk-buddy.en.js      # Idiomatic English desk-buddy pack (DESK_BUDDY_PACK_EN)
├── engine/                       # Pure zero-DOM logic modules (safe in SW, Popup, Node)
│   ├── i18n.js                   # Locale detection, normalization, resolution, toHtmlLang
│   ├── time.js                   # Temporal + Intl.DurationFormat local calendar & cooldowns
│   ├── storage.js                # chrome.storage.local 3-layer state, rollover & pruning
│   ├── matcher.js                # 8 trajectory archetypes, 16-card non-repeat, pruning rules
│   └── ai-bridge.js              # Chrome LanguageModel + BYOK OpenAI + 8s silent fallback
├── popup/
│   ├── popup.html                # <meta name="color-scheme" content="light dark"> + dialogs
│   ├── popup.css                 # light-dark() tokens, @starting-style, :has(), anchoring
│   ├── popup.js                  # View controller, View Transitions focus routing, IME safety
│   └── components/
│       ├── sprout-sprite.js      # 36x36px 1.5px-stroke sprout SVG & 6 mood animations
│       └── herbarium-branch.js   # 21-day cubic Bezier herbarium SVG & popover="hint" dots
├── docs/                         # Bilingual documentation (English canonical + zh/ companion)
├── scripts/
│   ├── gen-icons.mjs             # Zero-dependency RGBA PNG icon generator
│   └── verify-extension.mjs      # Static MV3/CSP/CSS/JS/Five-Nevers audit + test runner
└── tests/                        # node:test verification suites (*.test.mjs)
```

- **Unidirectional Dependency Rule**: `data/*` and `engine/*` MUST NOT contain `document` or `window` references, enforced statically by [scripts/verify-extension.mjs](../scripts/verify-extension.mjs).

---

## 2. Visual Tokens & Modern Web UI Primitives

### 2.1 Color, Anti-FOUC Theming & Typography Tokens

1. **Anti-FOUC Dark-Mode Meta**: `popup/popup.html` declares `<meta name="color-scheme" content="light dark">` inside `<head>` **before** `<link rel="stylesheet" href="./popup.css">` so Chromium paints dark canvas surfaces on frame 0 without a white flash.
2. **Adaptive `light-dark()` Semantic Tokens**: `:root` defines `color-scheme: light dark;`, raw light/dark palette primitives, `@media (prefers-color-scheme: dark)` fallbacks, and `@supports (color: light-dark(white, black))` semantic mappings (`--lp-bg-canvas`, `--lp-bg-card`, `--lp-bg-subtle`, `--lp-bg-hover`, `--lp-border`, `--lp-border-strong`, `--lp-text-primary`, `--lp-text-secondary`, `--lp-text-muted`, `--lp-accent`, `--lp-accent-soft`, `--lp-accent-ink`, `--lp-warn-soft`, `--lp-invalid`, `--lp-prune-dot`), plus `accent-color: var(--lp-accent);` and `scrollbar-width: thin; scrollbar-color: var(--lp-border-strong) transparent;`. **Never animate `scrollbar-color`.**
3. **Editorial Wrapping & Decorative Accessibility**:
   - `text-wrap: balance` is scoped strictly to short headings/prompts `<= 6` lines (`.lp-aphorism-title`, `.lp-slot-prompt`, `.lp-view-heading`) — **never inside `*`**.
   - Multi-line paragraphs (`.lp-reflection`, `.lp-micro-patch`) use `text-wrap: pretty`.
   - Decorative pseudo-element arrows hide from screen readers while keeping legacy compatibility:
     ```css
     .lp-fold-seal::after {
       content: " →";
       content: " →" / "";
     }
     ```

### 2.2 Sprout SVG & Individual Transform Motion (`popup/components/sprout-sprite.js`)
- `36×36px` SVG (`viewBox="0 0 36 36"`, `stroke-width="1.5"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `fill="none"`), colored via `--lp-text-primary`, `--lp-accent`, and `--lp-border-strong`.
- `.lp-sprite` and `.lp-sprite-leaf` declare identity transform baselines at rest (`translate: 0 0; rotate: 0deg; scale: 1;`) to avoid stacking-context layout jitter when moods fire.
- Micro-expressions (`idle`, `progress`, `firefighting`, `drift`, `avoid`, `recharge`) run `350ms–500ms` elastic transforms via `triggerSpriteMood()` / `setSpriteMood()` strictly inside `@media (prefers-reduced-motion: no-preference)`. Global `* { animation-duration: 0.01ms !important; }` is forbidden.

### 2.3 Modern Web UI Primitives & Accessibility

1. **View Transitions & Mandatory Focus Routing (`popup/popup.js`)**:
   - View transitions (`view-onboarding` ↔ `view-checkin` ↔ `view-patch-note`) wrap DOM visibility toggles inside `document.startViewTransition(...)` with a clean feature-detection fallback.
   - Only a single morph anchor (`view-transition-name: patch-seal` via `.lp-seal-morph`, `width: fit-content`) connects the bottom-right folded seal button to `#patch-aphorism-heading`.
   - Inside `transition.finished.finally(...)`, temporary morph classes are cleared and `.focus({ preventScroll: true })` moves focus to the incoming view's `tabindex="-1"` heading.
2. **Declarative `<dialog closedby="any">` & Top-Layer Animations**:
   - `#settings-dialog`, `#archive-dialog`, and `#pruning-dialog` use `<dialog closedby="any" aria-labelledby="...">` driven by `commandfor` + `command="show-modal" | "close"` buttons (**never mix `popovertarget` and `commandfor` on the same element**), with a `<= 15`-line backdrop-rect click fallback (`installDialogClosedByFallback`) for Chrome `< 134` and an Invoker Commands fallback for older/test environments.
   - Top-layer enter/exit transitions combine `@starting-style` with `transition-property: opacity, scale, display, overlay;`, placing **`transition-behavior: allow-discrete;` on its own line after all other `transition-*` properties**.
3. **Herbarium Fruit-Dot Tooltips (`popover="hint"` + `interestfor` + Anchor Positioning)**:
   - Each fruit dot (`popup/components/herbarium-branch.js`) renders `<button type="button" class="lp-fruit-dot" interestfor="fruit-hint-N" popovertarget="fruit-hint-N" popovertargetaction="show" aria-label="...">` adjacent to `<div id="fruit-hint-N" popover="hint" role="tooltip" class="lp-hint-popover"><div class="lp-hint-card">...</div></div>`.
   - **`popovertargetaction="show"` is mandatory** so clicking an already-hovered tooltip opens the full patch note rather than toggling the popover closed.
   - CSS Anchor Positioning (`position-area: block-start`, `position-try-fallbacks: flip-block`, `container-type: anchored`, and `@container anchored(fallback: flip-block)`) is gated inside `@supports (position-area: block-start)`, paired with a `@supports not (...)` bottom-bar fallback. `popover="hint"` itself needs no fallback: it shipped in Chrome 133, below `minimum_chrome_version` `135`.
4. **Auto-Sizing Inputs, IME Safety & `:has()`**:
   - `.lp-note-input` `<textarea>` uses `field-sizing: content; width: 100%; height: auto; min-block-size: 2lh; max-block-size: 5lh;` (explicit `width: 100%` prevents horizontal collapse).
   - Every `Enter` key listener checks `if (event.isComposing || event.keyCode === 229) return;` so CJK IME candidate confirmation never submits early.
   - State capsules (`.lp-capsule:has(input:checked)`) and validation highlighting (`.lp-field:has(:user-invalid)`) use pure CSS `:has()`, synchronized with `aria-invalid` and the `#lp-announcer` `aria-live="polite"` region.

---

## 3. Data Structures & Three-Layer Local Memory Schema

All persistent state resides 100% locally in `chrome.storage.local` (with dependency-injected `createMemoryStorageArea` for tests):

```typescript
export type CapsuleState = 'progress' | 'firefighting' | 'drift' | 'avoid' | 'recharge';
export type TimeSlot = 'morning' | 'midday' | 'afternoon' | 'evening' | 'lateNight';
export type DifficultyMode = 'cozy' | 'mirror' | 'hardcore'; // MVP default: 'mirror'
export type VoicePackId = 'desk-buddy';
export type SupportedLocale = 'en' | 'zh';
export type LanguagePreference = 'auto' | SupportedLocale;

export interface SeedProfile {
  seedId: string;
  createdAt: number;
  vision: string;              // 1-month forward wish anchor
  dailyLever: string;          // 5-10 min minimum daily step
  antiVision: string;          // Autopilot trap pattern
  voicePack: VoicePackId;
  difficultyMode: DifficultyMode;
  patchHistory: Array<{
    date: string;              // YYYY-MM-DD (local)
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
  date: string;                // Local calendar YYYY-MM-DD
  timestamp: number;
  slot: TimeSlot;
  state: CapsuleState;
  note?: string;               // Optional <= 140-char note
  isBonusLog?: boolean;        // Cooldown bonus note or 4th+ log of the day
  yesterdayPatchAck?: boolean; // Optional non-blocking check on yesterday's microPatch
}

export interface DailyNoteRecord {
  date: string;                // Local calendar YYYY-MM-DD
  dayNumber: number;           // Active day ordinal
  isPruningNote: boolean;
  triggerId?: 'avoidance_streak' | 'firefighting_squeeze' | 'patch_friction' | 'semantic_friction';
  archetypeId: string;         // One of 8 archetypes or pruning trigger ID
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
  recentCardIds: string[];     // Trailing up to 16 card IDs to prevent repeats
  aiRollingSummary: string;    // Condensed <= 120-char behavioral habit summary
}

export interface UserSettings {
  language?: LanguagePreference; // 'auto' (follow browser UI) | 'en' | 'zh'
  firstNudgeTime: string;        // Default '09:30'; '' disables first nudge
  cooldownMinutes: number;       // Default 150 (clamped 120..180)
  enableJitter: boolean;         // Default true (+-15 min pseudo-random jitter)
  enableNotifications: boolean;  // Default true
  aiProvider: 'off' | 'chrome-builtin' | 'openai-compatible';
  llmConfig?: {
    endpoint: string;
    model: string;
    apiKey: string;              // Stored strictly in chrome.storage.local; redacted on export
  };
}
```

- **Retention & Privacy Hygiene (`engine/storage.js`)**:
  - `reconcileDayRollover()` runs on midnight reset and popup open: clears expired cooldowns, moves yesterday's accepted `microPatch` into `runtimeState.pendingPatchFromYesterday`, sets `showMissedDayNotice` peacefully when yesterday had zero logs after planting, prunes `checkInLogs` older than `14` calendar days, and drops `dailyNotes` older than `60` calendar days (age-based, not count-based).
  - Every read-modify-write mutator runs under a shared Web Locks mutex (`navigator.locks`, lock name `lifepatch-storage`) so the popup and service worker never interleave writes; the open popup also listens to `chrome.storage.onChanged` and re-renders when another context rolls the day over.
  - `exportAllDataJson()` exports a formatted JSON backup with `llmConfig.apiKey` replaced by `'[REDACTED]'`; its `version` field comes from `chrome.runtime.getManifest().version`.

---

## 4. Core Engine Specifications

### 4.1 Bilingual i18n Layer (`_locales/`, `engine/i18n.js`, `data/locales/ui.js`, `data/voice-packs/`)

1. **Extension Metadata (`_locales/{en,zh_CN}/messages.json`)**:
   - `manifest.json` sets `"default_locale": "en"`, `"name": "__MSG_extName__"`, `"description": "__MSG_extDescription__"`, and `"action.default_title": "__MSG_extActionTitle__"`.
   - Both `_locales/en/messages.json` and `_locales/zh_CN/messages.json` define `extName`, `extDescription`, and `extActionTitle`.
2. **Locale Resolution (`engine/i18n.js`)**:
   - Pure zero-DOM module exporting `SUPPORTED_LOCALES` (`['en', 'zh']`), `LANGUAGE_PREFERENCES` (`['auto', 'en', 'zh']`), `DEFAULT_LOCALE` (`'en'`), `normalizeLocale(rawLocale)`, `detectBrowserLocale(globalScope = globalThis)`, `resolveLocale({ preferredLanguage = 'auto', locale, globalScope = globalThis })`, and `toHtmlLang(locale)` (`'zh-CN'` | `'en'`).
   - `detectBrowserLocale(globalScope)` inspects **only** the supplied `globalScope` in order: `globalScope.chrome?.i18n?.getUILanguage?.()`, `globalScope.navigator?.languages?.[0]`, `globalScope.navigator?.language`, returning `'en'` if none are present (never leaking ambient `globalThis.navigator` during isolated tests).
   - `userSettings.language` stores `'auto' | 'en' | 'zh'`, defaulting to `'auto'` so the extension matches the user's browser UI language automatically and can be toggled manually in Settings.
3. **UI Dictionary (`data/locales/ui.js`)**:
   - Pure zero-DOM module exporting `UI_COPY` (`en` and `zh` frozen maps), `getUiCopy(locale = 'en')`, and `t(locale, key, vars = {})`.
   - Centralizes all static strings, placeholders, `aria-label` / `title` attributes, validation errors, archive empty states, herbarium tooltips, storage archive reasons, matcher summaries, and Service Worker fallback notifications.
4. **Bilingual Voice-Pack Registry (`data/voice-packs/index.js`)**:
   - Registers `desk-buddy` with paired `locales.en` (`DESK_BUDDY_PACK_EN` from `desk-buddy.en.js`) and `locales.zh` (`DESK_BUDDY_PACK` from `desk-buddy.js`), plus localized preview metadata for `gentle-moss` and `zen-blade`.
   - Exports `DEFAULT_VOICE_PACK_ID`, `DESK_BUDDY_PACK`, `DESK_BUDDY_PACK_EN`, `VOICE_PACK_REGISTRY`, `getVoicePack(voicePackId, locale)`, and `listVoicePacks(locale)`.

### 4.2 Local Calendar & Cooldown Engine (`engine/time.js`)
- Uses `Temporal` (`Temporal.Now.plainDateISO()`, `Temporal.PlainTime`, `Temporal.ZonedDateTime.until()` checking `diff.sign <= 0`) and `Intl.DurationFormat` with `<= 20`-line local `Date` fallbacks for Chrome 135–143.
- **Strictly forbids** `toISOString().split('T')[0]` so daily rollovers happen at local `00:00` rather than UTC `00:00`.
- Maps local hours to 5 time slots: `morning` (`05:00–11:29`), `midday` (`11:30–13:59`), `afternoon` (`14:00–17:29`), `evening` (`17:30–21:29`), `lateNight` (`21:30–04:59`).
- `formatCooldownRemaining()` formats remaining cooldowns locale-appropriately (`'en'` / `'zh-CN'`) via `Intl.DurationFormat`.

### 4.3 Deterministic Trajectory Matcher & Pruning Scanner (`engine/matcher.js`)
- **`classifyTodayArchetype(primaryLogs)`** top-down waterfall over up to 3 chronological primary logs:
  1. `progress >= 2` → `steady_growth`
  2. `avoid >= 2` → `fear_avoidance`
  3. `firefighting >= 2 && progress === 0` → `firefighting_drain`
  4. `drift >= 2 && progress === 0` → `autopilot_drift`
  5. `recharge >= 2` → `pure_recharge`
  6. First log in `{progress, firefighting}` and last in `{avoid, drift}` → `busy_then_hide`
  7. First log in `{avoid, drift}` and last in `{progress}` → `late_comeback`
  8. Otherwise → `tug_of_war`
- **`selectNonRepeatingCard(cards, recentCardIds)`**: Filters out the trailing `16` shown card IDs (falling back to oldest-shown when exhausted) and returns the updated queue.
- **`evaluatePruningNeed({ checkInLogs, dailyNotes, memoryDigest, todayDate })`**: Enforces the 5-calendar-day lock (`memoryDigest.lastPruningDate`) and checks Rules 1–3 (`avoidance_streak`, `firefighting_squeeze`, `patch_friction`), with localized `reasonSummary` strings.

### 4.4 Dual-Mode AI Bridge & Bilingual Prompts (`engine/ai-bridge.js`)
- **Provider 1 — Chrome Built-in `LanguageModel` API**:
  - Checks `'LanguageModel' in globalScope` (never legacy `window.ai` / `self.ai` / `aiLanguageModelOriginTrial`).
  - `checkChromeAIAvailability()` probes `LanguageModel.availability({ expectedInputs, expectedOutputs })` using the active language (`['en']` or `['zh']`).
  - `downloadChromeAIModel({ onProgress })` is **only** invoked inside an explicit user click handler when `'downloadable'` / `'downloading'`.
  - `warmUpChromeAISession()` only warms an already-`'available'` model after the 2nd check-in; generation clones via `baseSession.clone()`, passes `buildDailyNoteSchema(isPruningMode)` (explicitly **omitting `maxLength`**) + `AbortSignal.timeout(8000)` to `prompt()`, and destroys `taskSession` in `finally`.
- **Provider 2 — OpenAI-Compatible BYOK**:
  - Validates HTTPS endpoint (allowing `http://localhost` / `http://127.0.0.1` for local models), posts JSON-mode Chat Completions with `AbortSignal.timeout(8000)`, and parses/truncates outputs safely.
- **Bilingual Prompt & Semantic Friction Detection**:
  - System prompts embed the Five Nevers guardrails and output JSON contract (`aphorism`, `subNote`, `reflection`, `microPatch`, `rollingSummaryUpdate`, and `shrinkSuggestion` in pruning mode) tailored to the active locale (`'en'` or `'zh'`).
  - `detectSemanticFrictionFromNotes()` scans handwritten notes across the last 5 calendar days for recurring resistance clusters (`fatigue`, `perfectionism`, `interruption`, `overwhelm`, `drift_loop`) across both English and Chinese cues, plus repeated phrases.
  - Any error, timeout, or invalid JSON field triggers silent fallback to `buildLocalDailyNote()`.
  - Output fields are always written via `.textContent` in `popup/popup.js` with matching `lang` (`'en'` / `'zh-CN'`).

---

## 5. Chrome Manifest V3 Minimal Permissions & Runtime Security

- **Minimal Manifest (`manifest.json`)**:
  - `"manifest_version": 3`, `"minimum_chrome_version": "135"`, `"default_locale": "en"`.
  - `"permissions": ["storage", "alarms", "notifications"]` — **zero** `tabs`, `activeTab`, `scripting`, `history`, `bookmarks`, `<all_urls>`, or `content_scripts`.
  - `"optional_host_permissions": ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]` — the two `http://` entries exist only for local BYOK servers (any port); all are requested **only** when saving BYOK settings, with **`chrome.permissions.request({ origins: [originPattern] })` called synchronously before any `await`** in the submit handler.
- **Stateless Service Worker (`background/service-worker.js`)**:
  - Registers all 5 MV3 listeners synchronously at module top level (`onInstalled`, `onStartup`, `alarms.onAlarm`, `runtime.onMessage`, `notifications.onClicked`).
  - Zero module-level mutable business state; zero `setTimeout` / `setInterval`.
  - Orchestrates 3 named alarms (`lifepatch-midnight-reset`, `lifepatch-first-nudge`, `lifepatch-cooldown-ready`), computes action badges (`'💧'` ready, `'✦'` unlocked unopened note, `''` idle/cooldown), and resolves localized notification copy via `getVoicePack` + `data/locales/ui.js`.
- **Verified Assets & Automated Audit**:
  - `scripts/gen-icons.mjs` deterministically writes valid RGBA PNGs (`16×16`, `48×48`, `128×128`) verified by PNG signature and `IHDR` dimensions.
  - `scripts/verify-extension.mjs` executes Checks A–G: manifest permissions & paths, PNG binary headers, HTML CSP & dialogs, CSS primitives & motion rules, JS static safety (zero `.innerHTML`, zero UTC `toISOString` splits, zero legacy AI APIs, zero `document`/`window` in `data/*` and `engine/*`, zero `maxLength` in `buildDailyNoteSchema`, IME guard, zero `await` before `chrome.permissions.request`, `popovertargetaction="show"`, zero SW timers), Five Nevers copy audit, and full `node --test tests/*.test.mjs` execution. `tests/time-temporal.test.mjs` re-runs itself under `--harmony-temporal` in several time zones (including DST gaps and a midnight-skipping zone) and asserts that every `engine/time.js` function returns identical results on the `Temporal` path and the `Date` fallback.
