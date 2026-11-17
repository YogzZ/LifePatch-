English | [简体中文](zh/METHODOLOGY.md)

# LifePatch Methodology: Cybernetic Self-Calibration

> *"Trust only movement. Life happens at the level of events, not of words. Trust movement."*  
> — Alfred Adler

Most habit trackers and reflection apps fail within two weeks because they treat behavior change as a **morality contest** ("just be more disciplined") rather than a **steering problem**. LifePatch translates behavioral psychology, teleology, and cybernetics into a quiet, low-friction browser loop designed to observe what you *actually* move toward—and gently steer back on course without triggering ego defense.

---

## 1. Why Willpower Resolutions Fail

### 1.1 Identity Precedes Discipline
Trying to brute-force surface behaviors with willpower creates rebound. Sustainable actions flow from identity and lifestyle first, not temporary hype. Yet opening an onboarding screen with *"Reinvent your entire identity"* is too abstract for a Tuesday morning at a desk.

LifePatch keeps the horizon concrete: one month, one direction (`vision`), and one minimum viable 5–10 minute action (`dailyLever`).

### 1.2 Behavior Is Teleological (Words Lie, Movement Doesn't)
All behavior serves a goal—even behavior you claim to hate. Procrastination is rarely "laziness"; more often, it achieves an unconscious protective goal: avoiding the judgment that comes from finishing and shipping imperfect work, or preserving predictability.

Pure mood trackers (*"Happy / Sad"*) miss this completely because they cannot distinguish between **fulfilling fatigue** (moving toward your goal) and **hollow exhaustion** (staying busy to dodge what matters). LifePatch therefore binds emotion to *trajectory* via five honest state capsules (`progress`, `firefighting`, `drift`, `avoid`, `recharge`).

### 1.3 Identity Defense & The Consistency Loop
As Maxwell Maltz noted, ideas and self-concepts accepted as true operate like post-hypnotic suggestions. Once a pattern hardens into identity (*"I am just the kind of person who..."*), challenging it triggers the same fight-or-flight stress response as a physical threat:

```text
Goal ─▶ Perception Lens ─▶ Selective Learning ─▶ Action & Feedback
  ▲                                                     │
  │                                                     ▼
Shapes New Goals ◀─ Defend Identity ◀─ Identity ◀─ Conditioning
```

Blunt prompts like *"Why did you procrastinate again?"* attack identity head-on and cause users to rationalize, feel ashamed, and uninstall. LifePatch disarms defense by adopting a **symbiotic desk-companion perspective** and rewarding honesty itself: naming *"Zoning Out"* or *"Stuck & Dodging"* still waters the sprout and unlocks insight without judgment.

---

## 2. Cybernetics: The Art of Steering

The word **cybernetics** comes from the Greek *kybernetikos* ("to steer" or "good at steering"). An intelligent system—whether a ship correcting against wind, a thermostat holding room temperature, or the pancreas regulating blood glucose—does not rely on guilt. It runs a continuous feedback loop:

1. **Have a goal** (direction and constraints)
2. **Act** toward that goal
3. **Sense** where you actually are right now
4. **Compare** actual trajectory against the goal
5. **Steer / Adjust** based on the error signal, then act again

Most people run only two steps of that loop: setting ambitious goals in January and regretting missed targets in December. The **high-frequency, low-cost sensing and steering middle** is missing.

---

## 3. Mapping the Cybernetic Loop into LifePatch

LifePatch distills the seven-part behavioral framework and one-day reset protocol (Vision/Anti-Vision excavation, daytime pattern interrupts, and evening synthesis into concentric lenses) into five concrete software primitives:

```mermaid
flowchart LR
    V["1. Goal & Anti-Vision<br/>(SeedProfile)"] --> A["2. Daily Lever<br/>(5–10 min Action)"]
    A --> S["3. Sampling & Sensing<br/>(3× Daytime Capsules)"]
    S --> C["4. Compare & Reflect<br/>(Nightly Folded Patch Note)"]
    C -- "Normal Day" --> P["5a. Steer via Micro-Patch<br/>(<= 5 min Tomorrow Adjustment)"]
    C -- "Sustained Friction" --> R["5b. Calibrate the Lens<br/>(On-Demand Pruning Note)"]
    P --> A
    R --> V
```

| Cybernetic Concept | Psychological Mechanism | Product Pitfall if Copied Literally | LifePatch Implementation |
| :--- | :--- | :--- | :--- |
| **Goal / Vision** | A future projection acting as a **perception lens**—determining what opportunities and distractions you notice | Demanding a 10-year life blueprint on first launch causes immediate drop-off | **60-Second Seed Planting (`SeedProfile.vision`)**: Asks only what single accomplishment over the next month would prove you didn't stand still |
| **Lever** | Concentric action hierarchy—turning abstract intent into a concrete daily quest (Csikszentmihalyi's clear-goal flow condition) | Rigid 3-hour daily blocks collapse the first time work interrupts | **Minimum Viable Action (`SeedProfile.dailyLever`)**: One 5–10 minute physical step small enough to touch between meetings |
| **Anti-Vision** | Negative energy as fuel—explicitly naming the stagnant "5-year average Tuesday" or old escape pattern you refuse to keep living | A 15-question psychological interrogation causes ~90% onboarding abandonment | **Weeds Recognition (`SeedProfile.antiVision`)**: Quick-pick trap capsules (busywork, perfectionism, doomscrolling, rescuing others) plus optional deep-reflection notes in Settings |
| **Steering / Sampling** | Breaking unconscious autopilot throughout the day to reclaim agency before a whole day vanishes | Fixed phone alarms quickly become wallpaper that the brain tunes out | **Dynamic Cooldown Interrupts + Folded Patch Note**: Configurable morning first-nudge (`09:30` default) + `120–180` min jittered cooldowns (`💧` badge), 3-second capsule check-ins, and a nightly 3-part card (`aphorism`, `reflection`, `microPatch` <= 5 min) |
| **Pruning / Calibration** | Goals are replaceable *lenses*, not rigid finish lines; real obstacles are internal resistance patterns or mis-sized targets | Traditional to-do apps label missed streaks as user failure, causing burnout on the wrong goal | **On-Demand Pruning (`GoalRepairNote`)**: Replaces forced weekly reviews with a silent background scanner (5-day cooldown lock) that surfaces 3 zero-guilt repairs: **Shrink** (`shrink`), **Reschedule** (`reschedule`), or **Replant** (`replant`) |

---

## 4. The Four Trajectory Calibration Signals

When daytime sampling surfaces persistent drift, LifePatch treats the mismatch as a **system calibration signal**, never a character flaw:

1. **Avoidance Streak (`avoidance_streak`)**: `avoid` + `drift` account for `>= 60%` of logs across the last 3 active days → the current `dailyLever` likely feels too heavy or perfectionism-loaded.
2. **Firefighting Squeeze (`firefighting_squeeze`)**: `firefighting >= 70%` and `progress === 0` across the last 4 active days → external urgency is crowding out your window; reschedule reminders before chat/email chaos hits.
3. **Patch Friction (`patch_friction`)**: 2 consecutive accepted `microPatch` commitments followed by `progress === 0` the next active day → even the 5-minute patch has hidden startup friction; shrink it further to a 2-minute doorway step.
4. **Semantic Friction (`semantic_friction`, AI mode)**: Recurring obstacle cues across handwritten notes in the last 5 calendar days (e.g., chronic exhaustion, perfectionism, interruptions) → surface the exact recurring blocker and offer a tailored micro-lever.

---

## 5. Why the "Five Nevers" Are Essential

In cybernetics, a **noisy or hostile sensor corrupts the feedback loop**. If checking in triggers shame, the human nervous system stops feeding honest telemetry into the system—and the loop dies. LifePatch enforces five strict persona guardrails across all static copy and AI prompts:

1. **Never preach or judge** — No *"you should"*, *"be more disciplined"*, or pep-talk clichés.
2. **Never infantilize or get saccharine** — Keep the voice of an observant, dry-witted adult desk companion.
3. **Never manufacture guilt** — Missed days yield a calm moon-basking greeting; zero red warnings, zero streak counters, zero withering plants.
4. **Never give grand vague advice** — Every `microPatch` must be a concrete physical action executable in `<= 5` minutes.
5. **Never overstep or diagnose** — Respond strictly within `SeedProfile`, check-in logs, and rolling memory; zero clinical or pathological labels.

---

## Related Documentation

- [README](../README.md) — Overview & 60-second quickstart
- [Product Specification](PRODUCT.md) — Interaction flows, wireframes, and full `desk-buddy` voice-pack structure
- [Technical Architecture](ARCHITECTURE.md) — MV3 constraints, Web Platform primitives, storage schemas, and AI bridge
- [Engineering Guardrails](../AGENTS.md) — Workspace rules and verification checklist
