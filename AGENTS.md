# AGENTS.md — LifePatch Engineering & Product Guardrails

This document defines the global architectural red lines, Chrome Manifest V3 constraints, modern Web Platform requirements, bilingual i18n standards, and persona guardrails for `/home/jake/projects/lifepatch`. Every agent and contributor editing code, copy, or docs in this repository must follow these rules strictly.

---

## 1. Single Sources of Truth

Whenever requirements or technical details are in doubt, consult these documents in priority order. **Never invent traditional streak/pet-game mechanics or override documented rules:**

1. **[docs/PRODUCT.md](docs/PRODUCT.md)** ([简体中文](docs/zh/PRODUCT.md)): Product positioning, cybernetic loop mapping, 60-second seed planting & daytime dynamic cooldown loop, on-demand pruning thresholds, workplace-safe wireframes, and bilingual `desk-buddy` voice-pack structure.
2. **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** ([简体中文](docs/zh/ARCHITECTURE.md)): Module boundaries, CSS `light-dark()` tokens, modern Web UI primitives, `chrome.storage.local` three-layer memory schemas, `Temporal` + `i18n` engines, deterministic matcher, dual-mode AI bridge, and MV3 minimal permissions.
3. **[docs/METHODOLOGY.md](docs/METHODOLOGY.md)** ([简体中文](docs/zh/METHODOLOGY.md)): Distilled behavioral psychology, teleology, identity defense, and cybernetic self-calibration loop (Goal/Vision, Lever, Anti-Vision, Steering/Sampling, Pruning/Calibration).

*(Legacy merged/bootstrap files `DESIGN.md`, `PLAN.md`, `PRODUCT.md`, `TECH_ARCH.md`, and `blog.md` have been consolidated into `docs/` and `docs/zh/`.)*

---

## 2. Tech Stack Boundaries & Browser Support Policy

- **Zero-Build Vanilla Stack**:
  - Use **only Vanilla HTML5 + Modern CSS + Native ES Modules (`.js` / `.mjs`)**.
  - **Strictly forbid** Webpack, Vite, Rollup, Parcel, Babel, TypeScript compilation chains, React/Vue/Svelte, Tailwind CSS, or any runtime npm dependencies. The repository root must load directly via `chrome://extensions` → **Load unpacked**.
  - Express types via standard JSDoc (`@typedef` / `@param` / `@returns`) aligned strictly with the schemas in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#3-data-structures--three-layer-local-memory-schema).
- **Browser Support**:
  - Target Chromium / Chrome Extension MV3 (`minimum_chrome_version`: `"135"`, primary runtime Chrome 148+).
  - Allow Newly Available and Chromium-shipped Web Platform features; **never** load external CDN polyfills (blocked by MV3 CSP), and only include zero-dependency local fallbacks `<= 20` lines where needed for Chrome 135–150 compatibility.
- **Local Development & Test Runtime**:
  - Node.js v24.21.0 is located at `/home/jake/.nvm/versions/node/v24.21.0/bin/node` (non-interactive shells may not load nvm `PATH`). Always invoke this absolute binary path directly when running verification scripts or `node --test`.

---

## 3. Directory Structure, Module Decoupling & Bilingual i18n Rules

```text
lifepatch/
├── README.md                     # Open-source English entry README (links to docs/ & docs/zh/)
├── AGENTS.md                     # Authoritative engineering & product guardrails
├── manifest.json                 # Chrome MV3 manifest (default_locale: "en", min Chrome 135)
├── _locales/
│   ├── en/messages.json          # English MV3 extension name, description, action title
│   └── zh_CN/messages.json       # Simplified Chinese MV3 extension metadata
├── icons/                        # Exact RGBA PNGs: icon-16.png, icon-48.png, icon-128.png
├── background/
│   └── service-worker.js         # Stateless MV3 event hub (ES Module)
├── data/
│   ├── locales/
│   │   └── ui.js                 # Pure zero-DOM bilingual ('en' / 'zh') UI copy dictionary
│   └── voice-packs/
│       ├── index.js              # Locale-aware VoicePack registry (desk-buddy + upcoming slots)
│       ├── desk-buddy.js         # Simplified Chinese desk-buddy corpus (DESK_BUDDY_PACK)
│       └── desk-buddy.en.js      # Idiomatic English desk-buddy corpus (DESK_BUDDY_PACK_EN)
├── engine/
│   ├── i18n.js                   # Pure zero-DOM locale detection, normalization & resolution
│   ├── time.js                   # Temporal + Intl.DurationFormat local calendar & cooldown engine
│   ├── storage.js                # chrome.storage.local 3-layer memory, rollover & 14-day pruning
│   ├── matcher.js                # 8 trajectory archetypes, 16-card non-repeat, pruning scanner
│   └── ai-bridge.js              # Chrome LanguageModel + BYOK OpenAI-compatible + 8s silent fallback
├── popup/
│   ├── popup.html                # <meta name="color-scheme" content="light dark"> + declarative dialogs
│   ├── popup.css                 # light-dark() tokens, @starting-style, :has(), anchor positioning
│   ├── popup.js                  # View state machine, View Transitions focus routing, IME safety
│   └── components/
│       ├── sprout-sprite.js      # 36×36px 1.5px-stroke sprout SVG & 6-mood expression controller
│       └── herbarium-branch.js   # 21-day botanical herbarium SVG & popover="hint" fruit dots
├── docs/
│   ├── PRODUCT.md                # English product specification
│   ├── ARCHITECTURE.md           # English technical architecture specification
│   ├── METHODOLOGY.md            # English cybernetic self-calibration methodology
│   └── zh/
│       ├── README.md             # Simplified Chinese open-source README
│       ├── PRODUCT.md            # Simplified Chinese product specification
│       ├── ARCHITECTURE.md       # Simplified Chinese technical architecture specification
│       └── METHODOLOGY.md        # Simplified Chinese cybernetic methodology companion
├── scripts/
│   ├── gen-icons.mjs             # Zero-dependency PNG icon generator
│   └── verify-extension.mjs      # Static MV3/CSP/CSS/JS/Five-Nevers audit + test runner
└── tests/                        # node:test suites (*.test.mjs)
```

- **Unidirectional Dependency Red Line**: `data/*` and `engine/*` **MUST NEVER reference `document`, `window`, or any Popup DOM API** (enforced by `scripts/verify-extension.mjs`), guaranteeing they run identically in `background/service-worker.js`, `popup/popup.js`, and Node.js `node:test`.
- **Copy–Logic Decoupling**: All user-facing greetings, echoes, presets, folded notes, pruning messages, validation errors, and UI labels MUST come from `data/voice-packs/` and `data/locales/ui.js`. Never hardcode `desk-buddy` or UI copy inside `engine/` or `popup/` logic.
- **English-First Comments/Docs & Bilingual i18n Rules**:
  - **Code Comments & JSDoc**: All source code comments, JSDoc blocks, and test descriptions in `engine/`, `background/`, `popup/`, `scripts/`, `tests/`, and `data/voice-packs/` MUST be written in clear, idiomatic English (zero CJK inside code comments). Intentional Chinese strings belong strictly in localized copy/data (`_locales/zh_CN/messages.json`, `data/locales/ui.js`, `data/voice-packs/desk-buddy.js`, `docs/zh/*`, and explicit CJK semantic-friction patterns/tests).
  - **MV3 `_locales/`**: `manifest.json` must declare `"default_locale": "en"` and reference `__MSG_extName__`, `__MSG_extDescription__`, and `__MSG_extActionTitle__` backed by `_locales/en/messages.json` and `_locales/zh_CN/messages.json`.
  - **Pure `engine/i18n.js`**: Inspects ONLY the supplied `globalScope` (`chrome.i18n.getUILanguage()`, `navigator.languages[0]`, `navigator.language`) without falling back to ambient `globalThis.navigator` when an explicit scope is passed; supports `'auto' | 'en' | 'zh'` preference resolution and maps `'zh-CN'` / `'en'` via `toHtmlLang()`.
  - **Pure `data/locales/ui.js`**: Covers every static HTML label, placeholder, `aria-label`, `title`, status message, validation error, empty state, tooltip, storage archive reason, matcher summary, and settings control across `'en'` and `'zh'`.
  - **Voice-Pack Bilingual Parity (`data/voice-packs/desk-buddy.en.js`)**: Must preserve 100% schema, ID, and count parity with `desk-buddy.js` using genuinely idiomatic, dry-witted English (never literal translations of Chinese *xiehouyu*), obeying all Five Nevers.

---

## 4. Chrome Extension Manifest V3 Mandatory Red Lines

1. **Pure MV3 Manifest**:
   - Must declare `"manifest_version": 3` and `"minimum_chrome_version": "135"`.
   - Strictly forbid `browser_action`, `page_action`, persistent `background.page`, `content_scripts`, or `host_permissions`.
2. **Minimal Permission Boundary (Protecting Psychological Safety)**:
   - `"permissions"` is strictly limited to `["storage", "alarms", "notifications"]`.
   - **Strictly forbid** `tabs`, `activeTab`, `scripting`, `history`, `bookmarks`, or `<all_urls>`; **strictly forbid** injecting any `content_scripts`. LifePatch never reads what web pages the user is visiting.
3. **Stateless Service Worker (`background/service-worker.js`)**:
   - **Top-Level Synchronous Listeners**: `chrome.runtime.onInstalled`, `chrome.runtime.onStartup`, `chrome.alarms.onAlarm`, `chrome.runtime.onMessage`, and `chrome.notifications.onClicked` **MUST be registered synchronously at module top level** — never inside an `async` function or deferred callback.
   - **Zero Module-Global Business State**: Never cache mutable business state in module-level variables (MV3 Service Workers suspend after ~30s idle); read/write all state via `chrome.storage.local` (or transient `chrome.storage.session`).
   - **No Timers**: Never use `setTimeout` or `setInterval` in the Service Worker; always use `chrome.alarms`.
   - **Async Messaging**: Use `async/await`; when `chrome.runtime.onMessage` responds asynchronously, wrap work in an `async` IIFE and synchronously `return true` at top level.
4. **CSP & Real Icon Verification**:
   - **Zero inline `<script>` tags** and **zero inline event attributes** (`onclick`, `onsubmit`, any `on*=`) in HTML; attach handlers in external ES modules or use native declarative attributes (`commandfor` / `popovertarget`).
   - `manifest.json` `icons` / `action.default_icon` and `chrome.notifications.create()` `iconUrl` MUST point to existing RGBA PNG files with exact dimensions (`16×16`, `48×48`, `128×128`).
5. **BYOK Optional Domain Permission User-Gesture Iron Rule**:
   - Declare exactly `"optional_host_permissions": ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]` in `manifest.json`. Plain `http://` is allowed **only** for local endpoints (e.g. Ollama, LM Studio); local endpoints request the port-less pattern (`http://localhost/*`), which Chrome matches on every port, while remote HTTPS endpoints request their exact `${origin}/*`.
   - When the user enables `openai-compatible` and saves settings, **`chrome.permissions.request({ origins: [originPattern] })` MUST be called inside the click/submit handler's first synchronous execution turn** — **ZERO `await` statements may appear before this call** (even `await chrome.storage.local.get(...)` consumes the user-gesture token and causes Chrome to reject the permission prompt).

---

## 5. Modern Web Platform & Accessibility Red Lines

### 5.1 Theme, Color & Typography (`popup.html` / `popup.css`)
- **No Dark-Mode FOUC**: `<meta name="color-scheme" content="light dark">` MUST appear in `<head>` **BEFORE** `<link rel="stylesheet">`.
- **Adaptive Semantic Palette**: `:root` declares `color-scheme: light dark;`, `accent-color: var(--lp-accent);`, `scrollbar-width: thin; scrollbar-color: var(--lp-border-strong) transparent;`, and `light-dark()` semantic tokens with `@media (prefers-color-scheme: dark)` fallback (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#21-color-anti-fouc-theming--typography-tokens)). **NEVER apply a CSS `transition` to `scrollbar-color`**.
- **Editorial Wrapping & Screen-Reader Hygiene**:
  - Apply `text-wrap: balance` **ONLY** to short headings and prompts `<= 6` lines (`.lp-aphorism-title`, `.lp-slot-prompt`, `.lp-view-heading`) — **NEVER inside `*` global rules**. Multi-line copy (`.lp-reflection`, `.lp-micro-patch`) uses `text-wrap: pretty`.
  - Decorative pseudo-element glyphs require empty screen-reader alt text with legacy fallback: `content: " →"; content: " →" / "";`.

### 5.2 Local Calendar & Cooldown Engine (`engine/time.js`)
- **Zero UTC Midnight Drift**: Daily progress resets at **`00:00` local time**. **NEVER** use `new Date().toISOString().split('T')[0]` (or `.slice(0, 10)`), which drifts reset to `08:00` in `UTC+8`.
- **Prefer `Temporal` & `Intl.DurationFormat`**: Use `Temporal.Now.plainDateISO()`, `Temporal.PlainTime`, and `Temporal.ZonedDateTime.until()` (checking `diff.sign <= 0`) paired with locale-aware `new Intl.DurationFormat(intlLocale, { style: 'long' })`, retaining `<= 20`-line zero-dependency local `Date` fallbacks.

### 5.3 Dual-Mode AI Engine & Untrusted Output Protection (`engine/ai-bridge.js`)
- **Chrome Built-in `LanguageModel` Rules**:
  - Inspect ONLY `'LanguageModel' in self` / `globalScope` (**NEVER** deprecated `window.ai`, `self.ai`, `globalThis.ai`, or `aiLanguageModelOriginTrial`).
  - Probe `LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: [lang] }], expectedOutputs: [{ type: 'text', languages: [lang] }] })` first. When `'downloadable'` or `'downloading'`, **NEVER trigger download automatically on load** — call `LanguageModel.create({ monitor })` only inside an explicit user click handler, displaying a labeled `<progress max="1">` and `aria-live="polite"` status.
  - Pass system prompt via `initialPrompts`, clone per task (`await baseSession.clone()`), and always call `taskSession.destroy()` inside `try ... finally`.
  - Use `responseConstraint: schema` and **NEVER include `maxLength` anywhere inside the JSON Schema** (prevents on-device models from emitting foreign gibberish or emoji spam near limits); enforce gentle truncation in JS instead.
- **8-Second Timeout & Silent Fallback**:
  - Pass `signal: AbortSignal.timeout(8000)` to `taskSession.prompt(...)` (NOT `create()`) and BYOK `fetch(...)`.
  - Any timeout, offline error, permission denial, or malformed JSON **MUST silently fall back to `engine/matcher.js`** — never block the user with an error alert.
- **Anti-XSS Rendering**: Render all AI-generated fields and handwritten notes via `element.textContent = value` (with active `lang` attribute matching `toHtmlLang(locale)`, `aria-live="polite"`, and `aria-busy="true"/"false"`). **NEVER assign `.innerHTML`**.

### 5.4 Interaction Primitives, Motion & Input Accessibility (`popup/`)
- **View Transitions (`document.startViewTransition`)**:
  - Wrap view switches in `document.startViewTransition(() => ...)` (with feature-detection fallback).
  - Share ONLY a single morph anchor `view-transition-name: patch-seal` between the folded seal button and the note card heading (`width: fit-content`), clear temporary names in `transition.finished.finally()`, and **programmatically move `.focus()` to the new view's `tabindex="-1"` heading**.
- **Declarative `<dialog>` & Top-Layer Transitions**:
  - Settings, Archive, and Pruning dialogs MUST use `<dialog closedby="any" aria-labelledby="...">` paired with `<button type="button" commandfor="..." command="show-modal | close">` (**NEVER place both `popovertarget` and `commandfor` on the same element**), with a `<= 15`-line backdrop-rect click fallback for Chrome `< 134`.
  - Top-layer animations use `@starting-style` + `transition-property: opacity, scale, display, overlay;`, with **`transition-behavior: allow-discrete;` on its own line AFTER all other `transition-*` properties**.
- **Herbarium Fruit-Dot Tooltips (`popover="hint"` + Anchor Positioning)**:
  - Each fruit dot MUST declare `<button type="button" class="lp-fruit-dot" interestfor="fruit-hint-N" popovertarget="fruit-hint-N" popovertargetaction="show" aria-label="...">` — **`popovertargetaction="show"` is mandatory** so clicking an already-hovered tooltip doesn't toggle it closed.
  - Wrap `position-area: block-start`, `position-try-fallbacks: flip-block`, `container-type: anchored`, and `@container anchored(fallback: flip-block)` strictly inside `@supports (position-area: block-start)`, and provide a `@supports not (...)` bottom preview bar fallback. `popover="hint"` has shipped since Chrome 133, below `minimum_chrome_version`, so **no** `beforetoggle` downgrade to `popover="auto"` is needed (changing a popover's type inside `beforetoggle` makes `showPopover()` throw).
- **Auto-Sizing `<textarea>` & CJK IME Safety**:
  - The 140-char note `<textarea>` uses `field-sizing: content; width: 100%; height: auto; min-block-size: 2lh; max-block-size: 5lh;` (explicit `width: 100%` is mandatory to prevent horizontal collapse).
  - Guard every `Enter`-to-submit listener with `if (event.isComposing || event.keyCode === 229) return;` so Chinese/CJK IME candidate confirmation never submits prematurely.
- **`:has()` State Styling & Individual Transform Motion**:
  - State capsules use native `<input type="radio">` + `.lp-capsule:has(input:checked)`; onboarding validation uses `.lp-field:has(:user-invalid)` synced with `aria-invalid` and `#lp-announcer`.
  - Pre-declare identity transform baselines (`translate: 0 0; rotate: 0deg; scale: 1;`) on `.lp-sprite` and `.lp-sprite-leaf` to prevent stacking-context jitter; wrap all motion transforms in `@media (prefers-reduced-motion: no-preference)` (**NEVER** write `* { animation-duration: 0.01ms !important; }`).

---

## 6. Product Aesthetics & Copy Persona Guardrails ("Five Nevers")

### 6.1 Workplace-Safe Visual Baseline
- **Canvas**: Fixed **`360px`** width, adaptive **`440px–520px`** height, zero horizontal scrollbars.
- **Aesthetic Anchor**: **Linear + Notion AI + One-Way Calendar**. Low-saturation sage green (Light `#4D7C66` / Dark `#76A88F`), warm paper / deep slate surfaces, `36×36px` `1.5px`-stroke sprout, `21`-day geometric herbarium branch, bottom-right folded seal.
- **Strictly Banned Elements**: Cartoon treasure-chest explosions, neon lawns or pink hearts, XP/HP bars (`LV.9`), `N-day streak` badges, red missed-day warnings, or wilting/dying plants.

### 6.2 The "Five Nevers" (Enforced Across EN/ZH Copy & AI Prompts)
1. **Never preach or judge**: Forbid condescending lecturing or hustle clichés (EN: *"you should"*, *"be more disciplined"*, *"you procrastinated again"*, *"no excuses"*; ZH: 「你应该」「你要自律」「你又拖延了」「加油冲鸭」).
2. **Never infantilize or get saccharine**: Forbid baby talk or cutesy pet names (EN: *"sweetie"*, *"honey"*, *"bestie"*, *"uwu"*; ZH: 「宝宝」「人家」「亲亲」「抱抱举高高」). Maintain the calm, dry-witted voice of an equal desk companion.
3. **Never manufacture guilt**: Even consecutive `drift` / `avoid` taps or missed days receive gentle acceptance — honest noticing is already the start of steering.
4. **Never give grand vague advice**: Every `microPatch` must be a concrete physical action executable in **`<= 5` minutes** (e.g., *"Open the file and write 3 throwaway lines"*), never *"plan your time better tomorrow"*.
5. **Never overstep or diagnose**: Respond strictly from `SeedProfile`, check-in logs, and rolling memory; zero medical, clinical, or psychological diagnoses (never cite ADHD, depression, anxiety disorders, etc.).

---

## 7. Definition of Done Checklist

Before ending any implementation or documentation task, verify every item:

- [ ] **Verification & Unit Tests Green**: Run `/home/jake/.nvm/versions/node/v24.21.0/bin/node scripts/verify-extension.mjs` (Checks A–G) and `/home/jake/.nvm/versions/node/v24.21.0/bin/node --test tests/*.test.mjs` with zero failures.
- [ ] **MV3, `_locales/` & Icons Compliant**: `manifest.json` valid, `_locales/{en,zh_CN}/messages.json` valid, all referenced paths exist, and `icons/icon-{16,48,128}.png` are real RGBA PNGs with exact pixel dimensions.
- [ ] **Zero CSP/XSS Violations**: Zero inline `<script>` or `on*=` attributes in `.html`; zero `.innerHTML` in `.js`; zero `document`/`window` identifiers in `data/*` or `engine/*`.
- [ ] **Timezone & Gesture Safety**: Zero `toISOString().split('T')[0]`; zero `await` statements prior to `chrome.permissions.request` or `LanguageModel.create` download triggers.
- [ ] **Accessibility, Motion & Bilingual Parity**: `<head>` includes `<meta name="color-scheme" content="light dark">` before stylesheets; View Transitions route focus; IME `isComposing` + `keyCode === 229` guarded; `prefers-reduced-motion` honored; English-first comments/docs and EN/ZH Five Nevers compliance verified.
