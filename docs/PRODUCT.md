English | [简体中文](zh/PRODUCT.md)

# LifePatch Product Specification

> **Document Role**: Single source of truth for **LifePatch** product positioning, methodology mapping, interaction flows, workplace-safe visual design, and bilingual `desk-buddy` voice-pack structure.  
> **Companion Docs**: See [Methodology](METHODOLOGY.md) for the cybernetic theory behind the loop, [Technical Architecture](ARCHITECTURE.md) for CSS tokens, Web Platform primitives, schemas, and MV3 security, and [AGENTS.md](../AGENTS.md) for workspace guardrails.

---

## 1. Product Overview & Feasibility

### 1.1 One-Sentence Core
**LifePatch** is a restrained self-calibration companion living quietly in the top-right corner of your browser — **tiny daily patches for a drifting life system**.  
On the surface it looks like a crisp minimalist productivity card; inside lives a **Wish Seed** you plant yourself and a `36×36px` fine-line **Sprout Sprite**: *an ordinary wishing tree only hears what you say you want; LifePatch senses where your daily actions are actually going, and every honest moment of awareness is the water that grows it.*

### 1.2 Why Most Self-Reflection Tools Fail (Four Obstacles & Solutions)

Pure self-interrogation tools fail predictably. Grounded in the behavioral mechanisms documented in [METHODOLOGY.md](METHODOLOGY.md), LifePatch addresses four real-world drop-off points structurally:

| Core Obstacle | How Traditional Trackers Fail | How LifePatch Solves It |
| :--- | :--- | :--- |
| **1. Ego Defense** | Blunt prompts like *"What did you avoid today?"* trigger identity defense, driving shame and uninstalls within 3 days | **Symbiotic Mirroring + Rewarding Honesty**: Even clicking *"Zoning Out"* (`drift`) or *"Stuck & Dodging"* (`avoid`) waters the sprout and earns warm, non-judgmental acceptance — seeing replaces judging |
| **2. Workplace Exposure ("Desk Dread")** | Bright cartoon lawns, bouncy pets, and heart popups make adults embarrassed to open the tool in an open office | **Restrained Productivity Shell**: Styled after Linear + Notion AI + One-Way Calendar. Warm paper / deep slate cards, hairline borders, botanical herbarium linework, and folded daily note seals look like a calm focus widget or daily quote card |
| **3. High-Friction Journaling Fatigue** | Mandatory daily essays break deep-work flow and feel like homework | **3-Second Capsule Tap**: Five emotion-plus-trajectory capsules record a check-in in one tap with a `0.5s` micro-expression; adding a `<= 140`-char note is completely optional |
| **4. Perfectionist Streak Breakage** | Missing a rigid morning window invalidates the day, or forced weekly reports feel overwhelming | **First-Check-In Dynamic Cooldown + On-Demand Pruning**: Resets at `00:00` local time, spaces daytime check-ins via `2.5h` cooldowns after the first check-in, eliminates forced weekly reviews, and surfaces a **Pruning Note** only when sustained drift is detected |

### 1.3 Extensible Two-Axis Architecture: Depth & Voice Packs

To keep the MVP laser-focused while leaving clean expansion seams:

1. **Companion Depth (`difficultyMode`)**:
   - `mirror` (**Gentle Mirror · MVP default and active mode**): Symbiotic sensory reflection, dry desk-buddy humor, `<= 5`-minute micro-patches, and on-demand pruning when friction persists.
   - `cozy` (*Reserved slot*): Softens trajectory steering and pruning interventions in favor of low-pressure emotional companionship.
   - `hardcore` (*Reserved slot*): Direct Socratic prompts aligned to 2–3 strict Daily Levers.
2. **Pluggable Voice Packs (`voicePack`)** & **Bilingual Support (`en` / `zh`)**:
   - Users select a voice pack during onboarding (with standardized schema shared across [data/voice-packs/desk-buddy.en.js](../data/voice-packs/desk-buddy.en.js) and [data/voice-packs/desk-buddy.js](../data/voice-packs/desk-buddy.js)).
   - **v1 Ships with One Complete Bilingual Pack**: `desk-buddy` (**Clear-Eyed Dry Wit · Desk Buddy** in English / **通透冷幽默 · 办公桌搭子** in 简体中文), while [data/voice-packs/index.js](../data/voice-packs/index.js) exposes `gentle-moss` and `zen-blade` preview slots marked *Coming Soon*.
   - Language follows the browser UI language automatically (`'auto'`, via `_locales/{en,zh_CN}/messages.json`, `engine/i18n.js`, and `data/locales/ui.js`) or can be overridden explicitly (`'en'` / `'zh'`) in Settings.

### 1.4 Competitive Landscape & Differentiation

> Based on public store listings and third-party reviews as of 2026-11; competitors have not been hands-on tested. Re-verify before using this for external positioning.

| Category | Representative products | Approach |
| :--- | :--- | :--- |
| Pet-based self-care | Finch | A virtual bird grows as you complete goals, log moods, and write reflections |
| Tap-based mood logging | Daylio | No-writing mood + activity taps, streaks and charts; mobile only |
| Guided journaling | Stoic | Structured prompts with mood tracking; writing-heavy |
| Browser intention / dashboard | Momentum, Zentral, PurposeTab, CoreBoard | New-tab or popup daily intention, habits, and journaling; Zentral pairs a morning focus with an evening reflection |
| Distraction blocking | Intention, Mindlessly, Focus Mode | Intercept distracting sites and ask for an intention first; requires reading visited URLs |

Every individual LifePatch feature exists somewhere. The differentiation is the combination and the voice:

1. **Logs direction, not mood**: the five capsules record where the day moved relative to the seed (`progress` / `firefighting` / `drift` / `avoid` / `recharge`), separating "tired but fulfilled" from "empty after avoiding", which a single mood score merges.
2. **Turns logs into a next step**: mood loggers show patterns without acting on them, and journals leave the conclusion to the user. LifePatch returns one physical `<= 5`-minute micro-patch per day.
3. **Questions the goal, not the user**: habit tools assume the goal is right and a miss is the user's failure. The pruning note suspects the goal itself after repeated friction and offers shrink / reschedule / replant exits.
4. **Zero penalty, zero streaks**: no streak counters (unlike Daylio or streak-centric extensions) and no "don't disappoint your pet" emotional leverage (unlike Finch).
5. **Workplace-safe**: designed to pass as a minimal calendar widget instead of a cute pet app.
6. **Narrowest privacy boundary**: no host permissions, never reads pages, all data local, on-device AI optional; distraction blockers must read every visited URL to work.
7. **Interrupts autopilot during work**: cooldown-paced light nudges, instead of an always-visible new tab that fades into the background or a phone app separated from the desk.

**Known weaknesses**:
- The combination is easy to copy; the moat is voice-pack writing quality and methodological consistency, which makes card personalization and expansion ([PLAN.md](PLAN.md) P2) a core competitive investment.
- Weaker emotional stickiness than pet-based apps by design, so retention depends on a fast, accurate payoff ([PLAN.md](PLAN.md) P1).
- Desktop-only: evenings and weekends, when patterns like late-night revenge scrolling happen, are largely out of reach.

---

## 2. Cybernetic Loop & Methodology Mapping

LifePatch maps the seven behavioral principles and one-day reset protocol in [METHODOLOGY.md](METHODOLOGY.md) onto concrete extension mechanics:

| Methodology Anchor | Core Insight | LifePatch Translation |
| :--- | :--- | :--- |
| **Identity Before Discipline** | Lasting action flows from who you practice being, not willpower bursts | **60-Second Seed Planting**: Focuses strictly on one 1-month `vision` and a concrete 5–10 minute `dailyLever` |
| **Movement Over Words (Teleology)** | Procrastination often pursues a hidden protective goal (avoiding judgment, staying safe) | **5 Trajectory Capsules**: Pairs mood with direction (`progress`, `firefighting`, `drift`, `avoid`, `recharge`) so every tap is an honest vote |
| **Identity Defense** | Attacking an existing self-concept triggers fight-or-flight resistance | **First-Person Symbiosis**: Sprout speaks from the corner of your tab bar; never lectures with *"you should"* |
| **Cybernetic Loop** | Goal → Act → Sense → Compare → Steer | **Daytime Sampling + Nightly Folded Note**: 3 daytime sense points + 1 nightly comparison card + 1 concrete `<= 5` min tomorrow `microPatch` |
| **Vision & Anti-Vision Excavation** | Pull from a desirable future + push away from a stagnant "5-year average Tuesday" | **Light Entry, Deep Optional**: 1 `vision` + 1 `antiVision` trap at onboarding instead of a 15-question form |
| **Interrupting Autopilot** | Unconscious habits run until disrupted by timely checkpoints | **Dynamic Cooldown Nudges**: Configurable `firstNudgeTime` + `120–180` min jittered cooldowns (`💧` badge) + 5 time-of-day prompt voices |
| **Goals as Replaceable Lenses** | Repeated friction often means the target or schedule is misfitting, not that you failed | **On-Demand Pruning Note**: Surfaces `shrink`, `reschedule`, or `replant` repairs without guilt |

---

## 3. Core Interaction Loop & Business Rules

### 3.1 End-to-End Loop

```mermaid
flowchart TD
    A["First Launch: 60s Seed Planting"] --> B["Choose voicePack (desk-buddy) + Enter vision, dailyLever, antiVision"]
    B --> C["Persist SeedProfile & Initialize 21-Day Herbarium Branch"]
    C --> D["Daily 00:00 Local Time Rollover (Reset todayCount 0/3)"]
    D --> E{"Reached firstNudgeTime (default 09:30) with todayCount === 0?"}
    E -- "Yes" --> F["Send gentle notification + light up '💧' badge"]
    E -- "No / User opens Popup" --> G["Show yesterday's micro-patch check + time-slot greeting"]
    F --> G
    G --> H["Tap 1 of 5 Trajectory Capsules + optional <= 140-char note"]
    H --> I["0.5s Sprout Micro-Expression + Dry-Wit Echo + Increment Count"]
    I --> J{"Primary check-ins today >= 3?"}
    J -- "No" --> K["Schedule 2.5h cooldown alarm (optional +-15m jitter)"]
    K --> L["Cooldown ends: notify & light up '💧' badge"]
    L --> G
    J -- "Yes" --> M["Unlock Sage Folded Patch Seal ('✦' badge until opened)"]
    M --> N{"Silent scan triggers pruning threshold (>= 5 days since last pruning)?"}
    N -- "No (Normal Day)" --> O["Flip open Daily Patch Note: Aphorism + Reflection + <= 5 min Micro-Patch"]
    N -- "Yes (Pruning)" --> P["Flip open Pruning Note: Friction Insight + 3-Way Repair"]
    O --> Q["Accept Micro-Patch -> Tomorrow's gentle reminder & Herbarium leaf/fruit dot"]
    P --> R["Apply Repair (Shrink / Reschedule / Replant) -> Update SeedProfile & patchHistory"]
```

### 3.2 Stage 1: 60-Second Seed Planting (Onboarding)

Shown on first install or when replanting a new seed. Strictly avoids blank, high-pressure questionnaires:

1. **Step 1 · Choose Your Sprout Companion (`voicePack`)**:
   - Default active: `desk-buddy` with one live preview line.
   - Upcoming preview slots (disabled with polite notice): `gentle-moss` and `zen-blade`.
2. **Step 2 · Plant a Forward Vision & Minimum Lever (`vision` + `dailyLever`)**:
   - `vision`: *"What is one thing that, if built or moved forward over the next month, would prove you aren't just spinning in place?"* (6 clickable preset chips auto-fill `vision` and a paired `dailyLever`).
   - `dailyLever`: *"If you only get 5–10 minutes a day for it, what is the smallest physical step?"*
3. **Step 3 · Name Your Usual Weeds (`antiVision`)**:
   - *"Which old habit tells you immediately that you've slipped back onto autopilot?"* (6 clickable trap chips or custom text).
4. **Submit Ritual**: Smoothly transitions to the daily check-in card, triggers a `progress` sprout blink, and syncs MV3 alarms.

### 3.3 Stage 2: Daytime Check-Ins & Dynamic Cooldowns

1. **Local Midnight Reset**: Resets daily progress (`0/3`) at **`00:00` local calendar time** (never UTC midnight).
2. **Yesterday's Micro-Patch Follow-Up**: If yesterday's `microPatch` was accepted, a subtle top bar displays it with a zero-pressure checkbox (`acked` / unacked — zero penalty if left unchecked).
3. **First-Nudge Rule**:
   - Default `09:30` local time (configurable or clearable to manual-only).
   - Fires one lightweight notification and sets the `💧` action badge (`#4D7C66`) only if `todayPrimaryLogs.length === 0`.
   - If the user already checked in before `firstNudgeTime`, no duplicate notification is sent.
4. **Dynamic Cooldown (`150` min default, `120–180` min configurable)**:
   - Triggered after the 1st and 2nd primary check-ins (`enableJitter: true` adds `±15` min pseudo-random jitter to prevent alarm blindness).
   - **During Cooldown**: Displays live countdown (`Intl.DurationFormat`), hides primary submission to prevent batch-clicking 3/3 at once, and offers a restrained collapsible **Bonus Log** (`isBonusLog: true`) so sudden thoughts or detours still enter the daily memory stream without bypassing cooldown pacing.
   - **After `3/3` Unlocked**: Additional check-ins remain available (`isBonusLog: true`, no cooldown lock) and feed into un-opened notes or rolling memory.
5. **Zero-Guilt Absence**:
   - Missing a day (`0/3`) triggers **zero red exclamation marks, zero streak resets, and zero wilting plants**. Instead, a calm greeting notes that the sprout simply soaked up some moonlight and starts fresh from drop `1/3`.

### 3.4 Stage 3: Folded Daily Patch Note (`DailyNoteRecord`)

Once `todayPrimaryLogs.length >= 3`:
1. **Unlock & Persistence**: A sage-green folded seal appears in the bottom-right corner (`✦` badge until opened). Unopened notes still persist in `dailyNotes` and appear in the Herbarium Archive.
2. **Three-Part Card Structure**:
   - **① Aphorism (`aphorism` + `subNote`)**: Centered serif headline with grounded dry wit + concise sub-note and `Day N · YYYY.MM.DD` header. Passing coworkers see only a calm daily quote card.
   - **② Symbiotic Reflection (`reflection`)**: 2–3 honest, non-judgmental sentences reflecting on today's 3 capsule moves, optional notes, and `SeedProfile`.
   - **③ Tomorrow's Micro-Patch (`microPatch`)**: One concrete physical step executable in `<= 5` minutes, with two zero-guilt actions:
     - **Accept Patch** (`patchAccepted: 'accepted'`) → surfaces gently at the top of tomorrow's check-in card;
     - **Skip for Now** (`patchAccepted: 'skipped'`) → respects evening energy with no lingering to-do.

### 3.5 Stage 4: On-Demand Pruning Note (`GoalRepairNote`)

**No forced weekly review popups.** When the 3rd primary check-in completes (or when generating today's note), a silent scanner evaluates four friction thresholds, gated by a **5-calendar-day lock** (`memoryDigest.lastPruningDate`):

1. **Avoidance Streak (`avoidance_streak`)**: Across the last **3 active days**, `avoid + drift >= 60%` of logs.
2. **Firefighting Squeeze (`firefighting_squeeze`)**: Across the last **4 active days**, `firefighting >= 70%` and `progress === 0`.
3. **Patch Friction (`patch_friction`)**: **2 consecutive** accepted `microPatch` commitments followed by `progress === 0` on the next active day.
4. **Semantic Friction (`semantic_friction`, AI mode)**: Handwritten notes across the last **5 calendar days** repeat `>= 2` resistance cues (fatigue, perfectionism, interruptions, overwhelm, drift loops, or recurring CJK phrases).

#### Three-Way Zero-Guilt Repair Options
The Pruning Note adds a fine-line `✂️` header badge and replaces the normal patch buttons with three repair paths (plus a quiet *"Keep as is for now"* dismissal that starts the 5-day lock):
- **Shrink the Step (`shrink`)**: Opens inline edit (pre-filled with `shrinkSuggestion` in AI mode) to scale `dailyLever` down to a 2–3 minute threshold.
- **Move to Sunnier Hours (`reschedule`)**: Quickly shifts `firstNudgeTime` and `cooldownMinutes` out of firefighting peaks.
- **Replant Honestly (`replant`)**: Archives the previous seed into `archivedSeeds` without guilt and opens Onboarding to plant a seed that genuinely matters now.

---

## 4. Visual Language & Wireframes (`360px` Width)

### 4.1 Workplace-Safe Aesthetic ("Linear + Notion AI + One-Way Calendar")
- **Canvas**: Fixed `360px` width, adaptive `440px–540px` height, zero horizontal scrollbar.
- **Palette**: Warm paper (`#FAFAF8`) / Deep slate (`#16171A`), muted sage accent (`#4D7C66` light / `#76A88F` dark), `1.5px` strokes, serif aphorism display (`--lp-font-serif`).
- **Banned Elements**: Treasure chest explosions, neon grass or pink hearts, XP/HP bars, streak counters, red failure icons, or dying/withering plant states.

### 4.2 Core View Wireframes

#### (A) Onboarding (`#view-onboarding`)
```text
+------------------------------------------+
|  LifePatch                    [Pack v1]  |
+------------------------------------------+
|            ( 36px Sprout SVG )           |
|     Skip the heavy pledges. Plant small. |
|                                          |
|  1. Choose your desk-corner sprout       |
|  [ Clear-Eyed Dry Wit · Desk Buddy ]     |
|  [ Gentle Moss · Coming Soon ] [ Zen... ]|
|                                          |
|  2. Next month's forward direction       |
|  +------------------------------------+  |
|  | Vision input + 6 preset chips      |  |
|  +------------------------------------+  |
|  3. Smallest 5-10 min daily step         |
|  +------------------------------------+  |
|  | Daily lever input                  |  |
|  +------------------------------------+  |
|  4. Usual autopilot trap                 |
|  [ 6 anti-vision chips ] + custom input  |
|                                          |
|         [ Plant This Seed ]              |
+------------------------------------------+
```

#### (B) Daily Check-In Main Card (`#view-checkin`)
```text
+------------------------------------------+
|  [36px Sprout]  LifePatch       ●○○  ⚙   |
|  Seed: Ship a working side-project demo  |
+------------------------------------------+
|  ↳ Yesterday's patch: Open IDE first [ ] |
+------------------------------------------+
|  "Morning. Sending compute to your seed, |
|   or putting out someone else's fires?"  |
|                                          |
|  +------------------------------------+  |
|  |   21-Day Botanical Herbarium SVG   |  |
|  |   (312x64 cubic Bezier + dots)     |  |
|  +------------------------------------+  |
|                                          |
|  [🌱 Moving Forward] [🔥 Firefighting]   |
|  [😶‍🌫️ Zoning Out]    [🚧 Stuck & Dodging]|
|  [🔋 Recharging]                         |
|                                          |
|  +------------------------------------+  |
|  | Optional 140-char note             |  |
|  +------------------------------------+  |
|                                          |
|  [Archive]           [Water This Drop →] |
|                 (or bottom-right Seal ✦) |
+------------------------------------------+
```

#### (C) Folded Patch Note / Pruning Note (`#view-patch-note`)
```text
+------------------------------------------+
|  ← Back                    Day 12 · Note |
+------------------------------------------+
|                                          |
|      " A rolling stone gathers moss      |
|        only when it stops to check. "    |
|     — Concise sub-note grounding insight |
|                                          |
|  - - - - - - - - - - - - - - - - - - -   |
|  Symbiotic first-person reflection on    |
|  today's 3 capsules and handwritten cue. |
|                                          |
|  ┌────────────────────────────────────┐  |
|  │ Tomorrow's Micro-Patch (<= 5 min)  │  |
|  │ Concrete low-friction physical step│  |
|  └────────────────────────────────────┘  |
|                                          |
|     [ Accept This Patch ]  [ Skip Today ]|
+------------------------------------------+
```

### 4.3 `36×36px` Sprout Sprite & `312×64px` Herbarium Branch
- **Sprout Moods (`popup/components/sprout-sprite.js`)**: `idle`, `progress`, `firefighting`, `drift`, `avoid`, `recharge` — `350ms–500ms` elastic transforms via CSS individual transform properties (`translate`, `rotate`, `scale`) that settle smoothly back to `idle` (never crying or dramatic).
- **21-Day Herbarium Branch (`popup/components/herbarium-branch.js`)**:
  - `312×64px` cubic Bézier stem plotting up to `21` recent active days;
  - Days with `>= 1` `progress` check-in sprout a **filled sage leaf**; other honest check-in days sprout a **light hollow bud** (awareness leaves a trace with zero gaps);
  - Days with an unlocked `DailyNoteRecord` grow a `3px` **fruit dot** (`button.lp-fruit-dot`) wired to a `popover="hint"` / `interestfor` tooltip previewing that day's aphorism.

---

## 5. Bilingual `desk-buddy` Voice-Pack Corpus Structure

Both [data/voice-packs/desk-buddy.en.js](../data/voice-packs/desk-buddy.en.js) (`DESK_BUDDY_PACK_EN`, `locale: 'en'`) and [data/voice-packs/desk-buddy.js](../data/voice-packs/desk-buddy.js) (`DESK_BUDDY_PACK`, `locale: 'zh'`) implement the exact same schema, IDs, counts, and **Five Nevers** standards without literal machine translation:

| Asset Section | Count | Exact Keys / IDs |
| :--- | :--- | :--- |
| **`visionPresets`** | 6 pairs | `side-project`, `deep-reading`, `reclaim-evening`, `public-writing`, `sleep-rhythm`, `core-skill` (each with `vision` + `dailyLever`) |
| **`antiVisionPresets`** | 6 items | Common autopilot traps (busywork, perfectionism, reflex scrolling, rescuing others, revenge bedtime procrastination, novelty-hopping) |
| **`slotPrompts`** | 5 slots × 3 = 15 | `morning` (`05:00–11:29`), `midday` (`11:30–13:59`), `afternoon` (`14:00–17:29`), `evening` (`17:30–21:29`), `lateNight` (`21:30–04:59`) |
| **`capsuleLabels`** | 5 states | `progress`, `firefighting`, `drift`, `avoid`, `recharge` |
| **`capsuleEchoes`** | 5 states × 4 = 20 | Rotating `0.5s` dry-wit acceptance responses per capsule state |
| **`dailyCards`** | 8 archetypes × 3 = 24 | `steady_growth` (`db-sg-01..03`), `firefighting_drain` (`db-fd-01..03`), `autopilot_drift` (`db-ad-01..03`), `fear_avoidance` (`db-fa-01..03`), `pure_recharge` (`db-pr-01..03`), `busy_then_hide` (`db-bh-01..03`), `late_comeback` (`db-lc-01..03`), `tug_of_war` (`db-tw-01..03`) |
| **`pruningCards`** | 4 triggers | `avoidance_streak` (`db-prune-avoidance`), `firefighting_squeeze` (`db-prune-firefighting`), `patch_friction` (`db-prune-patch`), `semantic_friction` (`db-prune-semantic`) |
| **Ambient Copy** | 3 entries | `peacefulMissedDayLine`, `nudgeNotifications.firstWater`, `nudgeNotifications.cooldownReady` |

To read the complete copy assets directly, inspect [data/voice-packs/desk-buddy.en.js](../data/voice-packs/desk-buddy.en.js) (English), [data/voice-packs/desk-buddy.js](../data/voice-packs/desk-buddy.js) (简体中文), and [data/locales/ui.js](../data/locales/ui.js) (bilingual UI dictionary).
