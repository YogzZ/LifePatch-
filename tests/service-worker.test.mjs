import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMemoryStorageArea,
  recordCheckIn,
  saveDailyNote,
  saveSeedProfile,
} from '../engine/storage.js';
import { getLocalToday } from '../engine/time.js';

function createChromeStub(initialStorage = {}) {
  const storageArea = createMemoryStorageArea(initialStorage);
  const alarms = new Map();
  const notifications = [];
  const clearedNotifications = [];
  const badge = { text: '', color: '' };
  const listeners = {
    onInstalled: [],
    onStartup: [],
    onAlarm: [],
    onMessage: [],
    onNotificationClicked: [],
  };

  const chromeStub = {
    storage: {
      local: storageArea,
    },
    runtime: {
      onInstalled: {
        addListener(fn) {
          listeners.onInstalled.push(fn);
        },
      },
      onStartup: {
        addListener(fn) {
          listeners.onStartup.push(fn);
        },
      },
      onMessage: {
        addListener(fn) {
          listeners.onMessage.push(fn);
        },
      },
      getURL(path) {
        return `chrome-extension://lifepatch-test/${path}`;
      },
    },
    alarms: {
      onAlarm: {
        addListener(fn) {
          listeners.onAlarm.push(fn);
        },
      },
      async create(name, info) {
        alarms.set(name, { name, ...info });
      },
      async clear(name) {
        return alarms.delete(name);
      },
      async getAll() {
        return [...alarms.values()];
      },
    },
    action: {
      async setBadgeText({ text }) {
        badge.text = text;
      },
      async setBadgeBackgroundColor({ color }) {
        badge.color = color;
      },
    },
    notifications: {
      onClicked: {
        addListener(fn) {
          listeners.onNotificationClicked.push(fn);
        },
      },
      async create(id, opts) {
        notifications.push({ id, ...opts });
        return id;
      },
      async clear(id) {
        clearedNotifications.push(id);
        return true;
      },
    },
  };

  return {
    chromeStub,
    storageArea,
    alarms,
    notifications,
    clearedNotifications,
    badge,
    listeners,
  };
}

test('service-worker synchronously registers all 5 MV3 listeners at module top level', async () => {
  const prevChrome = globalThis.chrome;
  const stub = createChromeStub();
  globalThis.chrome = stub.chromeStub;

  try {
    const sw = await import(`../background/service-worker.js?test=${Date.now()}`);
    assert.equal(stub.listeners.onInstalled.length, 1);
    assert.equal(stub.listeners.onStartup.length, 1);
    assert.equal(stub.listeners.onAlarm.length, 1);
    assert.equal(stub.listeners.onMessage.length, 1);
    assert.equal(stub.listeners.onNotificationClicked.length, 1);
    assert.equal(sw.ALARM_NAMES.MIDNIGHT_RESET, 'lifepatch-midnight-reset');
    assert.equal(sw.ALARM_NAMES.FIRST_NUDGE, 'lifepatch-first-nudge');
    assert.equal(sw.ALARM_NAMES.COOLDOWN_READY, 'lifepatch-cooldown-ready');
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('09:30 first-nudge alarm skips notification when user already watered at 08:50, and fires when unwatered', async () => {
  const prevChrome = globalThis.chrome;
  const stub = createChromeStub();
  globalThis.chrome = stub.chromeStub;

  try {
    const sw = await import(`../background/service-worker.js?nudge=${Date.now()}`);
    const seedOpts = {
      vision: '把副业原型敲出来',
      dailyLever: '每天写 10 行代码',
      antiVision: '一难就去刷视频',
      voicePack: 'desk-buddy',
    };

    const morning0850 = new Date(2026, 4, 1, 8, 50, 0);
    await saveSeedProfile(seedOpts, { storageArea: stub.storageArea, now: morning0850 });

    // Case A: User has NOT watered by 09:30 -> FIRST_NUDGE sends notification + sets droplet badge
    const morning0930 = new Date(2026, 4, 1, 9, 30, 0);
    const resUnwatered = await sw.handleAlarmEvent(
      { name: sw.ALARM_NAMES.FIRST_NUDGE },
      { chromeApi: stub.chromeStub, storageArea: stub.storageArea, now: morning0930 }
    );

    assert.equal(resUnwatered.handled, true);
    assert.equal(resUnwatered.notified, true);
    assert.equal(stub.notifications.length, 1);
    assert.equal(
      stub.notifications[0].iconUrl,
      'chrome-extension://lifepatch-test/icons/icon-128.png'
    );
    assert.equal(stub.badge.text, '💧');
    assert.equal(stub.badge.color, '#4D7C66');

    // Case B: Next day at 08:50 user proactively waters #1 -> 09:30 FIRST_NUDGE must NOT notify
    const day2Morning0850 = new Date(2026, 4, 2, 8, 50, 0);
    await recordCheckIn(
      { state: 'progress', note: '早起写了一段' },
      { storageArea: stub.storageArea, now: day2Morning0850 }
    );

    const day2Morning0930 = new Date(2026, 4, 2, 9, 30, 0);
    const resAlreadyWatered = await sw.handleAlarmEvent(
      { name: sw.ALARM_NAMES.FIRST_NUDGE },
      { chromeApi: stub.chromeStub, storageArea: stub.storageArea, now: day2Morning0930 }
    );

    assert.equal(resAlreadyWatered.handled, true);
    assert.equal(resAlreadyWatered.notified, false);
    assert.equal(stub.notifications.length, 1); // still 1, zero duplicate annoyance
    assert.equal(stub.badge.text, ''); // in cooldown after check-in #1
    assert.ok(stub.alarms.has(sw.ALARM_NAMES.COOLDOWN_READY));
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('cooldown-ready alarm restores droplet badge and sends notification; 3/3 unlocks sparkle badge cleared on open', async () => {
  const prevChrome = globalThis.chrome;
  const stub = createChromeStub();
  globalThis.chrome = stub.chromeStub;

  try {
    const sw = await import(`../background/service-worker.js?cooldown=${Date.now()}`);
    const todayDate = getLocalToday();
    const nowReal = new Date();
    // Anchor t0 early today so all 3 check-ins + cooldown fit comfortably before nowReal
    // Wait: use explicit local today morning timestamp when testing handleAlarmEvent,
    // and test real-now onMessage using today's local date!
    const t0 = new Date(nowReal.getFullYear(), nowReal.getMonth(), nowReal.getDate(), 0, 1, 0).getTime();
    await saveSeedProfile(
      {
        vision: '每周稳稳读完半本书',
        dailyLever: '午休翻开读 5 页',
        antiVision: '看短视频停不下来',
        voicePack: 'desk-buddy',
      },
      { storageArea: stub.storageArea, now: t0 }
    );

    // Check-in #1 starts cooldown
    const c1 = await recordCheckIn(
      { state: 'progress' },
      { storageArea: stub.storageArea, now: t0 }
    );
    await sw.syncAlarmsAndBadge({
      chromeApi: stub.chromeStub,
      storageArea: stub.storageArea,
      now: t0,
    });
    assert.equal(stub.badge.text, '');
    assert.equal(stub.alarms.get(sw.ALARM_NAMES.COOLDOWN_READY).when, c1.nextReadyEpochMs);

    // Cooldown ends -> COOLDOWN_READY alarm fires
    const tReady = c1.nextReadyEpochMs + 1000;
    const readyRes = await sw.handleAlarmEvent(
      { name: sw.ALARM_NAMES.COOLDOWN_READY },
      { chromeApi: stub.chromeStub, storageArea: stub.storageArea, now: tReady }
    );
    assert.equal(readyRes.handled, true);
    assert.equal(readyRes.notified, true);
    assert.equal(stub.badge.text, '💧');
    assert.equal(stub.alarms.has(sw.ALARM_NAMES.COOLDOWN_READY), false);

    // Check-in #2 and #3 (using timestamps within the same local calendar day)
    const t2 = tReady + 60_000;
    const c2 = await recordCheckIn(
      { state: 'recharge' },
      { storageArea: stub.storageArea, now: t2 }
    );
    const t3 = (c2.nextReadyEpochMs || t2) + 60_000;
    await recordCheckIn(
      { state: 'progress' },
      { storageArea: stub.storageArea, now: t3 }
    );

    await sw.syncAlarmsAndBadge({
      chromeApi: stub.chromeStub,
      storageArea: stub.storageArea,
      now: t3,
    });
    assert.equal(stub.badge.text, '✦');

    // Persist today's note (not opened yet) -> badge stays '✦'
    await saveDailyNote(
      {
        date: todayDate,
        dayNumber: 1,
        isPruningNote: false,
        archetypeId: 'steady_growth',
        sourceMode: 'local',
        aphorism: 'test',
        subNote: 'test',
        reflection: 'test',
        microPatch: 'test',
        patchAccepted: 'pending',
      },
      { storageArea: stub.storageArea, now: t3 }
    );

    await sw.syncAlarmsAndBadge({
      chromeApi: stub.chromeStub,
      storageArea: stub.storageArea,
      now: t3,
    });
    assert.equal(stub.badge.text, '✦');

    // Send LP_NOTE_OPENED via registered onMessage listener (uses real Date.now() -> todayDate)
    const onMessageFn = stub.listeners.onMessage[0];
    const responsePromise = new Promise((resolve) => {
      const keepChannelOpen = onMessageFn(
        { type: 'LP_NOTE_OPENED', date: todayDate },
        null,
        resolve
      );
      assert.equal(keepChannelOpen, true);
    });
    const msgRes = await responsePromise;
    assert.equal(msgRes.ok, true);
    assert.equal(msgRes.badgeText, '');
    assert.equal(stub.badge.text, '');
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('midnight-reset alarm reconciles rollover and rebuilds state without module-level cache', async () => {
  const prevChrome = globalThis.chrome;
  const stub = createChromeStub();
  globalThis.chrome = stub.chromeStub;

  try {
    const sw = await import(`../background/service-worker.js?midnight=${Date.now()}`);
    const t1 = new Date(2026, 4, 8, 9, 0, 0).getTime();
    await saveSeedProfile(
      {
        vision: '保持睡眠规律',
        dailyLever: '23 点放下手机',
        antiVision: '报复性刷屏熬夜',
        voicePack: 'desk-buddy',
      },
      { storageArea: stub.storageArea, now: t1 }
    );
    const c1 = await recordCheckIn({ state: 'progress' }, { storageArea: stub.storageArea, now: t1 });
    const t2 = (c1.nextReadyEpochMs || t1) + 60_000;
    const c2 = await recordCheckIn({ state: 'progress' }, { storageArea: stub.storageArea, now: t2 });
    const t3 = (c2.nextReadyEpochMs || t2) + 60_000;
    await recordCheckIn({ state: 'progress' }, { storageArea: stub.storageArea, now: t3 });

    const day2Midnight = new Date(2026, 4, 9, 0, 0, 5);
    const midnightRes = await sw.handleAlarmEvent(
      { name: sw.ALARM_NAMES.MIDNIGHT_RESET },
      { chromeApi: stub.chromeStub, storageArea: stub.storageArea, now: day2Midnight }
    );

    assert.equal(midnightRes.handled, true);
    assert.equal(midnightRes.todayPrimaryCount, 0);
    assert.equal(midnightRes.badgeText, '💧');
    assert.ok(stub.alarms.has(sw.ALARM_NAMES.MIDNIGHT_RESET));
    assert.ok(stub.alarms.has(sw.ALARM_NAMES.FIRST_NUDGE));
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('handleLifecycleStartup, LP_SYNC_ALARMS, disabled notifications, and notification click behave cleanly', async () => {
  const prevChrome = globalThis.chrome;
  const stub = createChromeStub();
  globalThis.chrome = stub.chromeStub;

  try {
    const sw = await import(`../background/service-worker.js?lifecycle=${Date.now()}`);
    const now = new Date(2026, 4, 10, 8, 0, 0);

    // Before planting: badge is '' and first-nudge is not scheduled
    const unplanted = await sw.handleLifecycleStartup({
      chromeApi: stub.chromeStub,
      storageArea: stub.storageArea,
      now,
    });
    assert.equal(unplanted.badgeText, '');
    assert.ok(stub.alarms.has(sw.ALARM_NAMES.MIDNIGHT_RESET));
    assert.equal(stub.alarms.has(sw.ALARM_NAMES.FIRST_NUDGE), false);

    // Plant seed & disable notifications
    await saveSeedProfile(
      {
        vision: '每天写 3 行观察',
        dailyLever: '打开草稿箱',
        antiVision: '一直只当沉默观众',
        voicePack: 'desk-buddy',
      },
      { storageArea: stub.storageArea, now }
    );
    await stub.storageArea.set({
      userSettings: {
        firstNudgeTime: '09:30',
        cooldownMinutes: 150,
        enableJitter: true,
        enableNotifications: false,
        aiProvider: 'off',
      },
    });

    const syncMsgRes = await sw.handleRuntimeMessage(
      { type: 'LP_SYNC_ALARMS' },
      null,
      { chromeApi: stub.chromeStub, storageArea: stub.storageArea, now }
    );
    assert.equal(syncMsgRes.handled, true);
    assert.equal(syncMsgRes.badgeText, '💧');
    assert.ok(stub.alarms.has(sw.ALARM_NAMES.FIRST_NUDGE));

    // At 09:30 with enableNotifications: false -> zero notifications sent, badge still '💧'
    const nudgeAt0930 = new Date(2026, 4, 10, 9, 30, 0);
    const nudgeRes = await sw.handleAlarmEvent(
      { name: sw.ALARM_NAMES.FIRST_NUDGE },
      { chromeApi: stub.chromeStub, storageArea: stub.storageArea, now: nudgeAt0930 }
    );
    assert.equal(nudgeRes.notified, false);
    assert.equal(stub.notifications.length, 0);
    assert.equal(stub.badge.text, '💧');

    // Notification click clears notification without throwing
    await sw.handleNotificationClick('notif-123', { chromeApi: stub.chromeStub });
    assert.deepEqual(stub.clearedNotifications, ['notif-123']);
  } finally {
    globalThis.chrome = prevChrome;
  }
});
