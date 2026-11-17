/**
 * Exercises the Temporal code paths of engine/time.js, which Chrome 148+ actually runs but
 * plain Node.js never reaches (Node 24 ships Temporal only behind --harmony-temporal).
 *
 * Without Temporal, this file re-runs itself under `--harmony-temporal` once per time zone.
 * Inside the child, every engine/time.js function is evaluated on both the Temporal path
 * and the Date fallback path, and the two results must match exactly, including across DST
 * gaps, DST overlaps, and midnight-skipping transitions.
 *
 * Node 24's flagged Temporal predates two accessor renames in the final spec
 * (`Temporal.Now.timeZone()` -> `timeZoneId()`, `zdt.timeZone` -> `zdt.timeZoneId`);
 * a test-only adapter maps them. The rest of the API surface used by time.js is unchanged.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const CHILD_FLAG = 'LIFEPATCH_TEMPORAL_CHILD';

const TIME_ZONES = [
  'UTC',
  'Asia/Shanghai',
  'America/New_York', // 02:00 spring-forward gap, 01:00 fall-back overlap
  'America/Santiago', // DST starts at local midnight (00:00 does not exist that day)
  'Australia/Lord_Howe', // 30-minute DST shift
];

if (process.env[CHILD_FLAG] === '1' && typeof globalThis.Temporal === 'undefined') {
  throw new Error('Temporal child run started without a Temporal implementation');
}

if (typeof globalThis.Temporal === 'undefined') {
  // Run the file directly (not via a nested --test) and drop NODE_TEST_CONTEXT so each child
  // reports failures through its own exit code. All zones start at once to keep wall time low.
  const { NODE_TEST_CONTEXT: _ignored, ...parentEnv } = process.env;
  const runs = new Map(TIME_ZONES.map((tz) => [tz, runChild(tz, parentEnv)]));
  for (const tz of TIME_ZONES) {
    test(`engine/time.js Temporal path matches Date fallback in ${tz}`, async () => {
      const { status, output } = await runs.get(tz);
      assert.equal(status, 0, `Temporal child run failed in ${tz}:\n${output}`);
    });
  }
} else {
  await runTemporalSuite();
}

/**
 * @param {string} tz
 * @param {NodeJS.ProcessEnv} parentEnv
 * @returns {Promise<{ status: number | null, output: string }>}
 */
function runChild(tz, parentEnv) {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      ['--harmony-temporal', SELF],
      { env: { ...parentEnv, TZ: tz, [CHILD_FLAG]: '1' }, timeout: 90_000, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const status = error ? (typeof error.code === 'number' ? error.code : null) : 0;
        const reason = error?.killed ? `\n(killed: ${error.signal}, timeout or crash)` : '';
        resolve({ status, output: `${stdout}\n${stderr}${reason}` });
      }
    );
  });
}

function installTemporalSpecAdapter() {
  const T = globalThis.Temporal;
  if (typeof T.Now.timeZoneId !== 'function') {
    T.Now.timeZoneId = () => String(T.Now.timeZone());
  }
  if (!('timeZoneId' in T.ZonedDateTime.prototype)) {
    Object.defineProperty(T.ZonedDateTime.prototype, 'timeZoneId', {
      get() {
        return String(this.timeZone);
      },
    });
  }
}

async function runTemporalSuite() {
  installTemporalSpecAdapter();
  const time = await import('../engine/time.js');
  const tz = process.env.TZ;

  /** Evaluate fn on the Date fallback path by hiding Temporal for the duration of the call. */
  function withoutTemporal(fn) {
    const saved = globalThis.Temporal;
    delete globalThis.Temporal;
    try {
      return fn();
    } finally {
      globalThis.Temporal = saved;
    }
  }

  function assertSamePath(label, fn) {
    const viaTemporal = fn();
    const viaDate = withoutTemporal(fn);
    assert.deepEqual(viaTemporal, viaDate, `${label} differs in ${tz}: Temporal=${viaTemporal} Date=${viaDate}`);
  }

  /** Sample instants every 37 minutes across 1-2 day windows around each zone's DST transitions. */
  function sampleInstants() {
    const windows = [
      ['2026-01-15T00:00:00Z', 1],
      ['2026-03-08T00:00:00Z', 1], // US spring-forward (Mar 8)
      ['2026-04-04T00:00:00Z', 2], // Santiago and Lord Howe fall-back (Apr 5)
      ['2026-09-05T00:00:00Z', 2], // Santiago spring-forward at midnight (Sep 6)
      ['2026-10-03T12:00:00Z', 1], // Lord Howe spring-forward (Oct 4)
      ['2026-11-01T00:00:00Z', 1], // US fall-back (Nov 1)
      ['2026-12-31T00:00:00Z', 1], // year boundary
    ];
    const out = [];
    for (const [startIso, days] of windows) {
      const start = Date.parse(startIso);
      for (let ms = start; ms < start + days * 86_400_000; ms += 37 * 60_000) out.push(ms);
    }
    return out;
  }

  const instants = sampleInstants();

  test(`[${tz}] Temporal adapter exposes the spec accessors used by engine/time.js`, () => {
    assert.equal(Temporal.Now.timeZoneId(), tz);
    assert.equal(Temporal.Now.zonedDateTimeISO(tz).timeZoneId, tz);
  });

  test(`[${tz}] getLocalToday and getCurrentTimeSlot agree across paths`, () => {
    for (const ms of instants) {
      assertSamePath(`getLocalToday(${ms})`, () => time.getLocalToday(ms));
      assertSamePath(`getCurrentTimeSlot(${ms})`, () => time.getCurrentTimeSlot(ms));
    }
  });

  test(`[${tz}] computeNextMidnightEpochMs agrees across paths and is strictly in the future`, () => {
    for (const ms of instants) {
      assertSamePath(`computeNextMidnightEpochMs(${ms})`, () => time.computeNextMidnightEpochMs(ms));
      const next = time.computeNextMidnightEpochMs(ms);
      assert.ok(next > ms, `next midnight ${next} is not after ${ms} in ${tz}`);
      assert.notEqual(time.getLocalToday(next), time.getLocalToday(ms));
    }
  });

  test(`[${tz}] computeNextNudgeEpochMs agrees across paths, including DST-gap clock times`, () => {
    for (const clock of ['09:30', '00:00', '00:30', '01:30', '02:30', '23:59']) {
      for (const ms of instants) {
        assertSamePath(`computeNextNudgeEpochMs(${clock}, ${ms})`, () => time.computeNextNudgeEpochMs(clock, ms));
        const next = time.computeNextNudgeEpochMs(clock, ms);
        assert.ok(next > ms, `nudge ${clock} at ${next} is not after ${ms} in ${tz}`);
        assert.ok(next - ms <= 25 * 3_600_000, `nudge ${clock} more than 25h away from ${ms} in ${tz}`);
      }
    }
  });

  // Node 24's flagged Temporal rounds exact durations up under roundingMode 'ceil'
  // (PT1M becomes PT2M), which the spec and Chrome do not. Exact-minute deltas are only
  // compared when the engine rounds correctly.
  const ceilRoundsExactValuesCorrectly =
    Temporal.Instant.fromEpochMilliseconds(0)
      .until(Temporal.Instant.fromEpochMilliseconds(60_000), {
        largestUnit: 'hour',
        smallestUnit: 'minute',
        roundingMode: 'ceil',
      })
      .minutes === 1;

  test(`[${tz}] formatCooldownRemaining agrees across paths in en and zh`, () => {
    const exactMinuteDeltas = [60_000, 45 * 60_000, 120 * 60_000];
    const deltas = [
      0,
      -1_000,
      30_000,
      61_000,
      45 * 60_000 + 500,
      95 * 60_000 + 1,
      179 * 60_000 + 59_999,
      ...(ceilRoundsExactValuesCorrectly ? exactMinuteDeltas : []),
    ];
    for (const ms of instants.filter((_, i) => i % 7 === 0)) {
      for (const delta of deltas) {
        for (const locale of ['en', 'zh']) {
          assertSamePath(`formatCooldownRemaining(+${delta}, ${locale})`, () =>
            time.formatCooldownRemaining(ms + delta, ms, locale)
          );
        }
      }
    }
  });

  test(`[${tz}] plain-date arithmetic agrees across paths`, () => {
    const dates = ['2026-01-01', '2026-02-28', '2026-03-08', '2026-09-06', '2026-11-01', '2026-12-31', '2028-02-29'];
    for (const a of dates) {
      for (const delta of [-61, -14, -1, 0, 1, 14, 60, 366]) {
        assertSamePath(`addDaysToPlainDate(${a}, ${delta})`, () => time.addDaysToPlainDate(a, delta));
      }
      for (const b of dates) {
        assertSamePath(`daysBetweenPlainDates(${a}, ${b})`, () => time.daysBetweenPlainDates(a, b));
      }
    }
  });
}
