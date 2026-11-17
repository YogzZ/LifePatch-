# LifePatch

English | [简体中文](docs/zh/README.md)

**A restrained self-calibration companion — tiny daily patches for a drifting life system.**

LifePatch is a zero-build Chrome Extension (Manifest V3) crafted with vanilla HTML5, modern CSS, and native ES Modules. Instead of turning personal goals into streak anxiety, XP bars, or nagging timers, it treats everyday life as a **cybernetic steering loop**: notice drift early with low-friction daytime check-ins, absorb each day without guilt, and leave one concrete `<= 5`-minute patch for tomorrow.

---

## Why Cybernetics, Not Habit Tracking

Most productivity tools fail because they measure compliance rather than direction. Grounded in [behavioral psychology and cybernetic control theory](docs/METHODOLOGY.md), LifePatch translates self-calibration into a calm daily ritual:

| Cybernetic Concept | LifePatch Mechanism | Purpose |
| :--- | :--- | :--- |
| **Goal / Vision** | **Seed Profile** (`vision`, `dailyLever`, `antiVision`) | Anchor a 30-day direction, one 5–10 min daily lever, and the old autopilot trap you refuse to repeat. |
| **Sensor / Sampling** | **5 Trajectory Capsules + Optional 140-Char Note** | Sample state honestly (`Moving Forward`, `Firefighting`, `Zoning Out`, `Stuck & Dodging`, `Recharging`) without journaling homework. |
| **Error Signal** | **8 Trajectory Archetypes + Semantic Friction Scan** | Classify daily momentum (e.g., *Silent Grind*, *Firefighting Drift*, *Broken-Window Escape*, *Late-Night Windup*) from check-in shape, not streaks. |
| **Controller / Patch** | **Tear-Off Daily Patch + `<= 5`-Min Micro-Patch** | Deliver one grounded reflection and one physical micro-action to test tomorrow morning. |
| **System Recalibration** | **On-Demand Pruning** | Surface `Shrink`, `Reschedule`, or `Replant` tuning only when 3–7 day friction thresholds fire (with a 5-day anti-nag lock). |

---

## How a Daily Loop Flows

1. **60-Second Seed Planting**: Choose a companion voice pack (`desk-buddy`) and set one `vision`, one small `dailyLever`, and one `antiVision` trap (clickable presets included).
2. **Daytime Sampling (`0/3` -> `3/3`)**: After local `00:00` rollover, LifePatch lights up a quiet `💧` badge around your `firstNudgeTime` (default `09:30`). Tap one of 5 trajectory capsules across five local time slots; primary check-ins space out via a `150`-minute default cooldown (configurable `120–180` min, optional `±15m` jitter).
3. **Daily Patch Unlock (`✦`)**: Logging `3` primary check-ins unlocks the bottom-right folded seal (`✦` badge), morphing smoothly via View Transitions into today's single tear-off patch card and tomorrow's `<= 5`-minute `microPatch`.
4. **21-Day Herbarium & On-Demand Pruning**: Completed days grow calm geometric leaves and fruit dots along a 21-day SVG branch. Only when sustained drift or friction crosses a threshold does a **Pruning Note** replace the standard patch.

---

## Trajectory Archetypes & On-Demand Pruning

- **8 Daily Trajectory Archetypes** (`engine/matcher.js`): Rather than grading you pass/fail, LifePatch classifies daily check-in shape into `steady_growth`, `firefighting_drain`, `autopilot_drift`, `fear_avoidance`, `pure_recharge`, `busy_then_hide`, `late_comeback`, or `tug_of_war` (`24` cards in `desk-buddy`, tracked by a `16`-card non-repeat ring).
- **4-Rule On-Demand Pruning (`>= 5`-Day Lock)**:
  - **Rule 1 (`avoidance_streak`)**: Repeated `avoid` / `drift` signals across recent active days.
  - **Rule 2 (`firefighting_squeeze`)**: Sustained `firefighting` with zero `progress` windows.
  - **Rule 3 (`patch_friction`)**: 2 consecutive `accepted` micro-patches whose next active day logs `progress === 0`.
  - **Rule 4 (`semantic_friction`)**: Recurring fatigue, perfectionism, interruption, overwhelm, or drift-loop signals across recent 140-char notes (EN + ZH semantic clusters).
- **Pluggable Companion Voice Packs**: Ships v1 with bilingual `desk-buddy` (**Clear-Eyed Dry Wit · Desk Buddy** / **通透冷幽默 · 办公桌搭子**: `6` vision pairs, `6` anti-vision presets, `15` time-slot greetings, `20` capsule echoes, `24` daily cards, `4` pruning cards); `gentle-moss` and `zen-blade` slots are previewed in [data/voice-packs/index.js](data/voice-packs/index.js).

---

## Core Capabilities

- **3-Layer Local Memory**: All state stays in `chrome.storage.local` across three layers:
  1. `seedProfile` — active `vision`, `dailyLever`, `antiVision`, `voicePack`, `patchHistory`, and archived seeds.
  2. `checkInLogs` (`14`-day rolling raw log window) & `dailyNotes` (daily patch cards from the last `60` calendar days).
  3. `memoryDigest` — `lastPruningDate` (5-day cooldown lock), `recentCardIds` (`16`-card non-repeat ring), and `aiRollingSummary` (`<= 120` chars).
- **Deterministic Local Brain**: 8 trajectory archetypes backed by `24` crafted daily cards and `4` pruning cards in `desk-buddy` (`en` + `zh`), plus 4-rule on-demand pruning with a `>= 5`-day lock.
- **Dual-Mode AI Bridge with 8s Silent Fallback**:
  - **On-Device**: Chrome Built-in `LanguageModel` (`availability()` check first; model download runs strictly on explicit user click).
  - **BYOK**: Any OpenAI-compatible chat completions endpoint (API keys are redacted to `[REDACTED]` on JSON export).
  - **Zero-Failure UX**: Enforces structured JSON Schema outputs (with no schema `maxLength`) under an **`8000 ms`** `AbortSignal.timeout(8000)` budget; timeouts, offline states, or invalid JSON fall back silently to `engine/matcher.js`.
- **Desk-Safe Botanical Aesthetic (`360px` Canvas)**: Linear/Notion/One-Way Calendar inspired `light-dark()` surfaces, a `36×36px` `1.5px`-stroke sprout sprite with `6` micro-expressions, and a 21-day botanical SVG branch—zero XP bars, zero streak counters, zero wilting plants.
- **Native Bilingual Support (`en` / `zh`)**: Full extension `_locales/{en,zh_CN}/messages.json`, pure zero-DOM locale resolution (`engine/i18n.js` supporting `'auto' | 'en' | 'zh'`), centralized UI dictionary (`data/locales/ui.js`), and full EN/ZH `desk-buddy` voice packs.

---

## The Five Nevers (Product Guardrails)

Both deterministic copy and AI system prompts enforce five non-negotiable rules:

1. **Never preach or judge** — no *"you should be more disciplined"* or hustle-culture slogans.
2. **Never infantilize or cloy** — peer-level desk companion with calm dry wit; zero baby talk.
3. **Never manufacture guilt** — missed days appear peacefully; honest `drift` or `avoid` taps count as valid calibration water.
4. **Never hand out grand platitudes** — tomorrow's `microPatch` must be a concrete physical action executable in `<= 5` minutes.
5. **Never overstep or diagnose** — responds strictly from `SeedProfile`, check-in logs, and rolling memory; zero clinical or medical labels.

---

## Privacy, MV3 Strictness & Modern Web Platform

- **Minimal Permissions**: `manifest.json` requests only `["storage", "alarms", "notifications"]` (`minimum_chrome_version: "135"`).
- **Zero Page Surveillance**: No `tabs`, `activeTab`, `scripting`, `history`, `<all_urls>`, or `content_scripts`. LifePatch never reads what pages you browse.
- **Explicit Gesture BYOK Permission**: `optional_host_permissions` (`["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]`) is requested synchronously inside the Settings save handler **only** when enabling a custom endpoint; plain `http://` is accepted only for local servers such as Ollama or LM Studio.
- **Zero-Build Native Platform**: Built directly on `light-dark()`, `Temporal` + `Intl.DurationFormat`, `document.startViewTransition`, `<dialog closedby="any">` + `commandfor`, `popover="hint"` + CSS Anchor Positioning, `field-sizing: content`, and CJK IME composition guards—no bundler, no external CDN, no `node_modules`.

---

## Quick Start (60 Seconds)

### Load in Chrome (`135+`)

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome and enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `lifepatch` repository root folder.
4. Pin **LifePatch** from the Extensions menu and click its icon to plant your first seed.

> **Optional AI**: Chrome Built-in `LanguageModel` requires on-device Gemini Nano support; without it, LifePatch runs seamlessly on the local deterministic brain or your own OpenAI-compatible BYOK endpoint.

### Switch Language & Configure Optional AI

1. Open the Settings gear (`⚙`) in the top-right corner of the popup.
2. Under **Language**, choose **Follow Browser Language** (`auto`), **English** (`en`), or **简体中文** (`zh`)—changes apply instantaneously without reopening the popup.
3. Under **Patch Note Engine**:
   - **Local curated voice pack only (`off`)**: Runs 100% offline with zero network requests.
   - **Chrome Built-in AI (`chrome-builtin`)**: Probes `LanguageModel.availability()` and downloads on-device weights only when you click **Download / Enable Local Model**.
   - **Custom BYOK endpoint (`openai-compatible`)**: Requests host permission for your endpoint domain on save and falls back silently within `8000 ms` if offline or slow.

### Run Static Audit & Tests (Node.js `22+ / 24+`)

Run the MV3/CSP/icon/timezone verification script and full `node:test` matrix with zero dependencies:

```bash
node scripts/verify-extension.mjs
node --test tests/*.test.mjs
```

---

## Directory Structure

```text
lifepatch/
├── manifest.json                 # Chrome MV3 manifest (default_locale: "en", min Chrome 135)
├── _locales/                     # Extension metadata l10n (en, zh_CN)
├── icons/                        # Exact-size RGBA PNGs (16, 48, 128)
├── background/
│   └── service-worker.js         # Stateless MV3 alarm, badge & notification hub
├── data/
│   ├── locales/ui.js             # Zero-DOM bilingual UI copy dictionary (en, zh)
│   └── voice-packs/              # desk-buddy (zh), desk-buddy.en (en), registry
├── engine/
│   ├── i18n.js                   # Zero-DOM locale detection & resolution ('auto' | 'en' | 'zh')
│   ├── time.js                   # Temporal + Intl.DurationFormat calendar & cooldowns
│   ├── storage.js                # 3-layer chrome.storage.local state & 14-day cleanup
│   ├── matcher.js                # 8 trajectory archetypes, 16-card ring, pruning scanner
│   └── ai-bridge.js              # Chrome LanguageModel + BYOK + 8s silent fallback
├── popup/
│   ├── popup.html                # Declarative popup (View Transitions, dialog, popover)
│   ├── popup.css                 # light-dark() tokens, :has(), @starting-style, anchor CSS
│   ├── popup.js                  # State machine, focus routing, IME-safe inputs
│   └── components/               # sprout-sprite.js & herbarium-branch.js SVGs
├── scripts/                      # Zero-dep PNG icon generator & MV3 verification audit
├── tests/                        # node:test suites (engine, ai, sw, popup, ui, packs)
├── docs/                         # Bilingual documentation (docs/ & docs/zh/)
├── AGENTS.md                     # Authoritative engineering & product guardrails
└── README.md                     # You are here
```

---

## Documentation

| Document | English | 简体中文 |
| :--- | :--- | :--- |
| **Overview** | [README.md](README.md) | [docs/zh/README.md](docs/zh/README.md) |
| **Product Specification** | [docs/PRODUCT.md](docs/PRODUCT.md) | [docs/zh/PRODUCT.md](docs/zh/PRODUCT.md) |
| **Technical Architecture** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | [docs/zh/ARCHITECTURE.md](docs/zh/ARCHITECTURE.md) |
| **Cybernetic Methodology** | [docs/METHODOLOGY.md](docs/METHODOLOGY.md) | [docs/zh/METHODOLOGY.md](docs/zh/METHODOLOGY.md) |
| **Iteration Plan** | [docs/PLAN.md](docs/PLAN.md) | [docs/zh/PLAN.md](docs/zh/PLAN.md) |
| **Engineering Guardrails** | [AGENTS.md](AGENTS.md) | — |
