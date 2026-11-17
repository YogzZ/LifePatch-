English | [简体中文](zh/PLAN.md)

# LifePatch Product Iteration Plan

> **Document Role**: Post-v1 product improvement plan: problem diagnosis, proposals, affected modules, acceptance criteria, and sequencing. This is a **proposal**, not a source of truth. When an item ships, update [PRODUCT.md](PRODUCT.md) and [ARCHITECTURE.md](ARCHITECTURE.md) (and their Chinese editions), and pass the Definition of Done in [AGENTS.md](../AGENTS.md) §7.
> **Constraints**: Every proposal obeys the Five Nevers, MV3 minimal permissions (no new `permissions`), the zero-build stack, and EN/ZH voice-pack parity.

---

## 0. Overview

| ID | Theme | Problem | Priority | Main changes |
| :--- | :--- | :--- | :--- | :--- |
| P1 | Lower the note unlock bar | The core reward (folded note) is hard to reach | **P0** | `storage.js`, `matcher.js`, `popup.js`, voice packs |
| P2 | Personalize and expand cards | Daily cards ignore the seed and repeat after about a month | **P0** | Voice packs, `matcher.js`, Check F |
| P3 | 30-day harvest ritual | A seed never ends or gets reviewed | P1 | `storage.js`, `popup/`, voice packs |
| P4 | Micro-patch feedback | Ticking "took a step" gets no response | P1 | `popup.js`, `matcher.js`, voice packs |
| P5 | One-tap watering from notifications | Watering always requires opening the popup | P1 | `service-worker.js`, `storage.js` |
| P6 | Note-face image export | No zero-cost word-of-mouth path | P2 | `popup/`, `ui.js` |
| P7 | Local product metrics and feedback link | No way to tell whether the product works | P2 | `storage.js`, settings dialog |

**North-star metrics (locally observable)**: share of users who see at least one note in their first week; share still watering on day 7 and day 30.
LifePatch never phones home, so these numbers only come from P7's local aggregates plus voluntary user feedback.

---

## P1. Lower the Note Unlock Bar (P0)

### Problem
A folded note unlocks only after 3 primary waterings in a day (`engine/storage.js`: `unlockedDailyNote: todayPrimaryCount >= 3`). With the default `09:30` first nudge and `150`-minute cooldown, a user who responds every time unlocks at `14:30` at the earliest; one missed nudge pushes it into the evening. Users who open the popup once or twice a day never see a note, and the note is the product's most memorable payoff.

### Proposal
1. **Evening fallback unlock**: at local time `>= 20:00` with `>= 1` primary watering today, allow the note to open.
   - `3/3`: the usual three-part "full" note.
   - `1–2`: a "light" note with the same structure and a shorter `reflection`, picked from the actual capsules.
   - Seal copy never mentions counts or "N more to go" (Five Nevers #3).
2. **Day 1 welcome note**: the first watering after planting unlocks a Day 1 note immediately (separate small pool, excluded from the 16-card non-repeat window), so the payoff shows up in the first session.
3. Light notes are saved to `dailyNotes` and grow fruit dots on the herbarium branch like full notes.

### Affected modules
- `engine/time.js`: add `isEveningUnlockWindow(now)` (constant `EVENING_UNLOCK_MINUTES = 20 * 60`).
- `engine/storage.js`: `recordCheckIn` derives `unlockedDailyNote` from a shared `canUnlockDailyNote({ primaryCount, now, isFirstEverCheckIn })`.
- `engine/matcher.js`: `classifyTodayArchetype` already handles fewer than 3 logs; add a `noteVariant: 'full' | 'light' | 'welcome'` field.
- `background/service-worker.js`: a one-shot `20:00` alarm sets the `"✦"` badge when eligible (no system notification).
- Voice packs: add `welcomeCards` (3 per locale) and optional `lightReflections`.
- `DailyNoteRecord`: add `noteVariant`.

### Acceptance criteria
- Unit tests: 2 waterings before `20:00` do not unlock; 1 watering after `20:00` unlocks a light note; the first-ever watering unlocks a welcome note without touching `recentCardIds`.
- Timezone test: the `20:00` check uses local time under `UTC+8`.
- Check F: new copy passes the Five Nevers audit with EN/ZH ID and count parity.

### Risks
Lowering the bar may dilute the "three moments of noticing" ritual. Mitigation: full and light notes look different (full keeps the sage seal, light uses a hairline border), but light notes carry no hint of being "incomplete".

---

## P2. Personalize and Expand Cards (P0)

### Problem
- 24 daily cards (8 archetypes × 3) with `RECENT_CARD_LIMIT = 16` start repeating after roughly a month of active days.
- Only pruning cards interpolate `{vision}`; daily cards are fully generic. Users without AI enabled (likely the majority) never read anything that feels written about them.

### Proposal
1. **Placeholder slots**: allow `{vision}`, `{dailyLever}`, `{antiVision}` in daily-card `reflection` / `microPatch`, replaced centrally in `matcher.js`.
   - Truncate substituted values (e.g. `dailyLever` at 24 code units plus an ellipsis) so long input cannot break layout.
   - At least one card per archetype uses a placeholder; keep the rest generic for restraint.
2. **Expansion**: grow each archetype from 3 to 5 cards (24 → 40), in both locales.
3. **(Optional) Split pools**: pool `aphorism + subNote` separately from `reflection + microPatch` and combine per archetype for more combinations from the same writing effort. This changes the schema, so evaluate it after expansion.

### Affected modules
- `data/voice-packs/desk-buddy.js` / `desk-buddy.en.js`: new cards and placeholders.
- `engine/matcher.js`: add `fillSeedPlaceholders(text, seedProfile, { maxCodeUnits })`, reusing `truncateToCodeUnits` from `storage.js`.
- `scripts/verify-extension.mjs` Check F: allow only whitelisted placeholders and require matching placeholder sets across same-ID EN/ZH cards.

### Acceptance criteria
- Unit tests: placeholders are replaced; empty seed fields fall back to generic wording with no leftover `{...}`.
- A simulated 40-active-day run never repeats a card within 16 days per archetype.
- Rendering still uses `textContent` (anti-XSS red line unchanged).

---

## P3. 30-Day Harvest Ritual (P1)

### Problem
The vision prompt asks about "the next month", but nothing happens at day 30. A goal can shrink or be replaced, yet it never concludes, and the long-cycle "compare the gap → steer" step is missing.

### Proposal
1. Once a seed is `28` calendar days old, that day's note becomes a "harvest note":
   - Face: a closing aphorism.
   - Inside: a factual look back at the month, such as days with solid leaves, fruit dots, and honest `drift` / `avoid` taps (framed as noticing, never as a negative score).
   - Landing, three choices: `[Keep growing this one]` (restart the 30-day clock), `[Plant a new seed]`, `[Press it into the herbarium]` (archive with `harvested`).
2. If a harvest note and a pruning note collide, the harvest note wins and pruning is deferred.

### Data prerequisite (important)
`checkInLogs` are kept for only 14 days, so the herbarium branch already cannot reconstruct days 15–21 that have no note (`buildHerbariumSummaries` in `popup.js` can only infer from `dailyNotes`). The harvest ritual needs a durable daily aggregate:
- Add `dailyTally: { [date]: { progress, total, states: {…} } }` to `memoryDigest`, kept for `60` days and incremented in `recordCheckIn`.
- Switch the herbarium branch to read `dailyTally` first, which also fixes the missing days 15–21.

### Affected modules
- `engine/storage.js`: `dailyTally` accumulation and trimming; `archiveActiveSeedAndReset` accepts `reason: 'harvested'`.
- `engine/matcher.js`: `shouldShowHarvest(seedProfile, today)`, `buildHarvestStats(dailyTally, seedId)`.
- `popup/components/herbarium-branch.js`: data source switch.
- Voice packs: `harvestCards` (3 per locale).
- Docs: update the schema in `ARCHITECTURE.md` §3.

### Acceptance criteria
- Unit tests: day 27 does not trigger, day 28 does; keeping the seed resets the clock; `dailyTally` trims at 60 days.
- The review copy contains no percentage scores or "completion rate" wording.

---

## P4. Micro-Patch Feedback (P1)

### Problem
Ticking yesterday's micro-patch ("took a step") gets no immediate response; it only feeds `patch_friction` in the background. Users do not feel the promise mattered.

### Proposal
1. On tick, the sprout plays the `progress` expression and shows a one-line echo (new `patchAckEchoes`, 4 per locale).
2. When picking today's card after an acknowledged patch, break ties toward `steady_growth` / `late_comeback` and allow the `reflection` to mention "yesterday's small promise".
3. Not ticking changes nothing (zero penalty).

### Affected modules
`popup/popup.js`, `engine/matcher.js` (read `runtimeState.pendingPatchFromYesterday.acked` during selection), voice packs.

### Acceptance criteria
Unit tests cover selection with and without acknowledgment; without it, output matches today's behavior exactly.

---

## P5. One-Tap Watering from Notifications (P1)

### Problem
Watering always requires the popup. Clicking a notification calls `chrome.action.openPopup()`, which fails when no browser window is focused (`service-worker.js` already catches this).

### Proposal
1. Add two buttons to the cooldown-ready and first-nudge notifications, e.g. `🌱 Moved it forward` / `Quick note` (copy lives in the voice pack).
2. On button click, the service worker calls `recordCheckIn` directly (`state: 'progress'`, or a neutral pending record) and refreshes the badge and cooldown alarm.
3. The next popup open offers a one-time "change capsule" option to re-tag that record as any of the five capsules.

### Affected modules
- `background/service-worker.js`: register `chrome.notifications.onButtonClicked` synchronously at module top level (AGENTS.md §4.3).
- `engine/storage.js`: add `amendLatestCheckInState(state)`.
- `data/locales/ui.js` / voice packs: button copy.
- No new permissions (`notifications` is already declared).

### Acceptance criteria
- Unit tests: button callback writes the record and starts cooldown; amendment applies only to today's latest notification-sourced record.
- Check B: the new listener sits at module top level.

### Risks
Some native notification centers collapse buttons (macOS shows them under "Options"). Buttons are a shortcut only; clicking the notification body still opens the popup.

---

## P6. Note-Face Image Export (P2)

### Proposal
Add a `[Save note face]` button in the folded-note view. Draw `aphorism + subNote + Day N · date` locally with `OffscreenCanvas` and download a PNG. The image **excludes** `reflection`, `microPatch`, the vision, and any other personal data.

### Constraints
- No `downloads` permission: use `<a download>` + `URL.createObjectURL`.
- Use the system serif font stack; no external fonts (CSP).
- Light and dark palettes taken from the existing `light-dark()` tokens.

### Acceptance criteria
The exported image contains only note-face fields, and both EN and ZH faces fit without overflow.

---

## P7. Local Product Metrics and Feedback Link (P2)

### Proposal
1. Add `localMetrics` to `memoryDigest`: notes opened (by `noteVariant`), patches accepted / acknowledged, pruning action distribution, first watering date. Counts only, no text.
2. Add a `Send feedback` link in settings pointing to GitHub Discussions (opens a new tab; no permission needed).
3. Include `localMetrics` in `exportAllDataJson()` so users who voluntarily share an export help diagnosis.

### Constraints
Zero network reporting. `localMetrics` never appears in the UI, so it cannot turn into a report card (Five Nevers #1, #3).

---

## Suggested Sequencing

| Release | Scope | Goal |
| :--- | :--- | :--- |
| **v1.1** | P1 + P2 (placeholders and expansion) | More users see a note in their first week |
| **v1.2** | P4 + P5 + P3's `dailyTally` foundation (also fixes the herbarium branch) | Lower daily effort; start collecting data for the harvest |
| **v1.3** | P3 harvest ritual + P6 + P7 | Close the long-cycle loop and add word-of-mouth |

`dailyTally` ships first in v1.2 because the harvest ritual needs about 30 days of accumulated data to have anything to review.

## Out of Scope

- Multiple parallel seeds: conflicts with the "one light seed" focus.
- Any streak, level, or completion-rate display: violates the §6.1 visual red lines.
- `cozy` / `hardcore` modes and new voice packs: revisit once P2's writing conventions settle.
