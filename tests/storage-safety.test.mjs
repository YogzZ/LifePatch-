import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMemoryStorageArea,
  exportAllDataJson,
  getFullState,
  recordCheckIn,
  saveDailyNote,
  saveSeedProfile,
  truncateToCodeUnits,
  updateUserSettings,
} from '../engine/storage.js';
import { handleRuntimeMessage } from '../background/service-worker.js';

test('truncateToCodeUnits never splits surrogate pairs or ZWJ emoji and respects the code-unit budget', () => {
  assert.equal(truncateToCodeUnits('short', 140), 'short');

  // 139 ASCII chars + a 2-code-unit emoji = 141 code units; the emoji must be dropped whole.
  const surrogate = `${'a'.repeat(139)}😀`;
  const cut = truncateToCodeUnits(surrogate, 140);
  assert.equal(cut, 'a'.repeat(139));
  assert.doesNotMatch(cut, /[\uD800-\uDBFF]$/);

  // Family ZWJ sequence (11 code units) is kept or dropped as one grapheme.
  const family = '👨‍👩‍👧‍👦';
  const zwj = truncateToCodeUnits(`${'b'.repeat(135)}${family}`, 140);
  assert.equal(zwj, 'b'.repeat(135));

  const cjk = '浇'.repeat(200);
  assert.equal(truncateToCodeUnits(cjk, 140).length, 140);
});

test('recordCheckIn and saveDailyNote store grapheme-safe truncated text', async () => {
  const storageArea = createMemoryStorageArea();
  const now = new Date(2026, 4, 1, 9, 0).getTime();
  await saveSeedProfile({ vision: 'v', dailyLever: 'l', antiVision: 'a' }, { storageArea, now });

  const { entry } = await recordCheckIn(
    { state: 'progress', note: `${'x'.repeat(139)}😀 tail` },
    { storageArea, now }
  );
  assert.equal(entry.note, 'x'.repeat(139));

  await saveDailyNote(
    { date: '2026-05-01', aphorism: 'a' },
    { storageArea, now, aiRollingSummary: `${'y'.repeat(119)}🌱🌱` }
  );
  const state = await getFullState({ storageArea, now });
  assert.equal(state.memoryDigest.aiRollingSummary, 'y'.repeat(119));
});

test('concurrent storage mutators from separate contexts do not lose writes', async () => {
  assert.equal(typeof globalThis.navigator?.locks?.request, 'function', 'Node exposes Web Locks');

  // A StorageArea with async latency on every call makes unsynchronized read-modify-write
  // cycles interleave, which is exactly the popup-vs-service-worker race.
  const inner = createMemoryStorageArea();
  const delay = () => new Promise((r) => setTimeout(r, 5));
  const storageArea = {
    async get(keys) {
      await delay();
      return inner.get(keys);
    },
    async set(items) {
      await delay();
      return inner.set(items);
    },
  };

  const now = new Date(2026, 4, 1, 9, 0).getTime();
  await saveSeedProfile({ vision: 'v', dailyLever: 'l', antiVision: 'a' }, { storageArea, now });

  await Promise.all([
    recordCheckIn({ state: 'progress', isBonusLog: true }, { storageArea, now }),
    recordCheckIn({ state: 'drift', isBonusLog: true }, { storageArea, now }),
    recordCheckIn({ state: 'recharge', isBonusLog: true }, { storageArea, now }),
    updateUserSettings({ enableJitter: false }, { storageArea }),
  ]);

  const state = await getFullState({ storageArea, now });
  assert.equal(state.checkInLogs.length, 3);
  assert.deepEqual(state.checkInLogs.map((l) => l.state).sort(), ['drift', 'progress', 'recharge']);
  assert.equal(state.userSettings.enableJitter, false);
});

test('exportAllDataJson takes its version from the extension manifest', async () => {
  const storageArea = createMemoryStorageArea();

  const fromOpt = JSON.parse(await exportAllDataJson({ storageArea, extensionVersion: '9.9.9' }));
  assert.equal(fromOpt.version, '9.9.9');

  const prevChrome = globalThis.chrome;
  globalThis.chrome = { runtime: { getManifest: () => ({ version: '1.2.3' }) } };
  try {
    const fromManifest = JSON.parse(await exportAllDataJson({ storageArea }));
    assert.equal(fromManifest.version, '1.2.3');
  } finally {
    if (prevChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = prevChrome;
  }

  const withoutManifest = JSON.parse(await exportAllDataJson({ storageArea }));
  assert.equal(withoutManifest.version, null);
});

test('service worker no longer handles the removed LP_SCHEDULE_COOLDOWN message', async () => {
  const created = [];
  const chromeApi = { alarms: { create: async (...args) => created.push(args), clear: async () => {} } };
  const result = await handleRuntimeMessage(
    { type: 'LP_SCHEDULE_COOLDOWN', when: Date.now() + 60_000 },
    null,
    { chromeApi, storageArea: createMemoryStorageArea() }
  );
  assert.equal(result.handled, false);
  assert.equal(created.length, 0);
});
