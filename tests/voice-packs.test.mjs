import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { DESK_BUDDY_PACK } from '../data/voice-packs/desk-buddy.js';
import { DESK_BUDDY_PACK_EN } from '../data/voice-packs/desk-buddy.en.js';
import {
  VOICE_PACK_REGISTRY,
  getVoicePack,
  listVoicePacks,
} from '../data/voice-packs/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function parsePngChunks(buffer) {
  assert.ok(buffer.length >= 8, 'PNG must be at least 8 bytes');
  assert.deepEqual(buffer.subarray(0, 8), PNG_MAGIC, 'PNG magic header mismatch');

  const chunks = [];
  let offset = 8;
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    chunks.push({ type, length, data });
    offset += 12 + length;
  }
  assert.equal(offset, buffer.length, 'PNG chunk framing should end cleanly at EOF');
  return chunks;
}

function collectStrings(value, acc = []) {
  if (typeof value === 'string') {
    acc.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, acc);
  } else if (value && typeof value === 'object') {
    for (const val of Object.values(value)) collectStrings(val, acc);
  }
  return acc;
}

test('icons/icon-{16,48,128}.png have valid PNG signatures and exact IHDR dimensions', () => {
  for (const size of [16, 48, 128]) {
    const iconPath = path.join(ROOT_DIR, 'icons', `icon-${size}.png`);
    assert.ok(fs.existsSync(iconPath), `Missing icon file: ${iconPath}`);

    const buf = fs.readFileSync(iconPath);
    const chunks = parsePngChunks(buf);
    assert.equal(chunks[0]?.type, 'IHDR', 'First chunk must be IHDR');
    assert.equal(chunks[0].length, 13, 'IHDR chunk must be 13 bytes');

    const ihdr = chunks[0].data;
    const width = ihdr.readUInt32BE(0);
    const height = ihdr.readUInt32BE(4);
    const bitDepth = ihdr[8];
    const colorType = ihdr[9];

    assert.equal(width, size, `icon-${size}.png width must be ${size}`);
    assert.equal(height, size, `icon-${size}.png height must be ${size}`);
    assert.equal(bitDepth, 8, `icon-${size}.png bitDepth must be 8`);
    assert.equal(colorType, 6, `icon-${size}.png colorType must be 6 (RGBA)`);
    assert.ok(
      chunks.some((c) => c.type === 'IDAT' && c.length > 0),
      `icon-${size}.png must contain non-empty IDAT`,
    );
    assert.equal(chunks[chunks.length - 1]?.type, 'IEND', 'Last chunk must be IEND');
  }
});

test('manifest.json strictly complies with MV3 minimal permissions and paths', () => {
  const manifestPath = path.join(ROOT_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.default_locale, 'en');
  assert.equal(manifest.name, '__MSG_extName__');
  assert.equal(manifest.description, '__MSG_extDescription__');
  assert.equal(manifest.version, '0.1.0');
  assert.equal(manifest.minimum_chrome_version, '135');

  const enMessages = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, '_locales/en/messages.json'), 'utf8'),
  );
  const zhMessages = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, '_locales/zh_CN/messages.json'), 'utf8'),
  );
  for (const [locName, msgs] of [
    ['en', enMessages],
    ['zh_CN', zhMessages],
  ]) {
    assert.equal(msgs.extName?.message, 'LifePatch', `_locales/${locName} extName`);
    assert.equal(msgs.extActionTitle?.message, 'LifePatch', `_locales/${locName} extActionTitle`);
    assert.ok(
      typeof msgs.extDescription?.message === 'string' && msgs.extDescription.message.trim().length > 0,
      `_locales/${locName} extDescription must be non-empty`,
    );
  }

  assert.deepEqual(manifest.permissions, ['storage', 'alarms', 'notifications']);
  assert.deepEqual(manifest.optional_host_permissions, ['https://*/*', 'http://localhost/*', 'http://127.0.0.1/*']);

  const forbiddenPermissions = new Set([
    'tabs',
    'activeTab',
    'scripting',
    'history',
    'bookmarks',
    '<all_urls>',
  ]);
  for (const perm of [...(manifest.permissions || []), ...(manifest.host_permissions || [])]) {
    assert.equal(forbiddenPermissions.has(perm), false, `Forbidden permission found: ${perm}`);
  }
  assert.equal('content_scripts' in manifest, false, 'content_scripts is strictly forbidden');
  assert.equal('browser_action' in manifest, false, 'MV2 browser_action is forbidden');
  assert.equal('page' in (manifest.background || {}), false, 'MV2 background.page is forbidden');

  assert.deepEqual(manifest.background, {
    service_worker: 'background/service-worker.js',
    type: 'module',
  });
  assert.equal(manifest.action?.default_title, '__MSG_extActionTitle__');
  assert.equal(manifest.action?.default_popup, 'popup/popup.html');

  for (const size of ['16', '48', '128']) {
    const expected = `icons/icon-${size}.png`;
    assert.equal(manifest.icons?.[size], expected);
    assert.equal(manifest.action?.default_icon?.[size], expected);
    assert.ok(fs.existsSync(path.join(ROOT_DIR, expected)), `Missing manifest icon: ${expected}`);
  }
});

test('DESK_BUDDY_PACK contains complete counts, unique cardIds, and required placeholders', () => {
  assert.equal(DESK_BUDDY_PACK.id, 'desk-buddy');
  assert.equal(DESK_BUDDY_PACK.name, '通透冷幽默 · 办公桌搭子');
  assert.equal(typeof DESK_BUDDY_PACK.tagline, 'string');
  assert.ok(DESK_BUDDY_PACK.tagline.length > 0);
  assert.equal(DESK_BUDDY_PACK.available, true);
  assert.equal(DESK_BUDDY_PACK.previewLine, '能抓到自己在走神，就算半只脚迈回来了。');

  // 6 visionPresets + 6 antiVisionPresets
  assert.equal(DESK_BUDDY_PACK.visionPresets.length, 6);
  const visionPresetIds = new Set();
  for (const preset of DESK_BUDDY_PACK.visionPresets) {
    assert.ok(preset.id && typeof preset.id === 'string');
    assert.equal(visionPresetIds.has(preset.id), false, `Duplicate visionPreset id: ${preset.id}`);
    visionPresetIds.add(preset.id);
    assert.ok(preset.vision && typeof preset.vision === 'string');
    assert.ok(preset.dailyLever && typeof preset.dailyLever === 'string');
  }

  assert.equal(DESK_BUDDY_PACK.antiVisionPresets.length, 6);
  for (const anti of DESK_BUDDY_PACK.antiVisionPresets) {
    assert.equal(typeof anti, 'string');
    assert.ok(anti.length > 0);
  }

  // 5 slots x 3 prompts = 15 prompts
  const expectedSlots = ['morning', 'midday', 'afternoon', 'evening', 'lateNight'];
  assert.deepEqual(Object.keys(DESK_BUDDY_PACK.slotPrompts), expectedSlots);
  let totalPrompts = 0;
  for (const slot of expectedSlots) {
    const prompts = DESK_BUDDY_PACK.slotPrompts[slot];
    assert.equal(prompts.length, 3, `Slot ${slot} must have 3 prompts`);
    for (const prompt of prompts) {
      assert.equal(typeof prompt, 'string');
      assert.ok(prompt.length > 0);
      totalPrompts++;
    }
  }
  assert.equal(totalPrompts, 15);

  // 5 capsuleLabels + 5 x 4 = 20 capsuleEchoes
  assert.deepEqual(DESK_BUDDY_PACK.capsuleLabels, {
    progress: '🌱 推进心愿',
    firefighting: '🔥 救火打杂',
    drift: '😶‍🌫️ 无意识摸鱼',
    avoid: '🚧 卡住逃避',
    recharge: '🔋 安心充电',
  });
  const expectedStates = ['progress', 'firefighting', 'drift', 'avoid', 'recharge'];
  assert.deepEqual(Object.keys(DESK_BUDDY_PACK.capsuleEchoes), expectedStates);
  let totalEchoes = 0;
  for (const state of expectedStates) {
    const echoes = DESK_BUDDY_PACK.capsuleEchoes[state];
    assert.equal(echoes.length, 4, `Capsule ${state} must have 4 echoes`);
    for (const echo of echoes) {
      assert.equal(typeof echo, 'string');
      assert.ok(echo.length > 0);
      totalEchoes++;
    }
  }
  assert.equal(totalEchoes, 20);

  // 8 archetypes x 3 cards = 24 unique dailyCards
  const expectedArchetypes = [
    'steady_growth',
    'firefighting_drain',
    'autopilot_drift',
    'fear_avoidance',
    'pure_recharge',
    'busy_then_hide',
    'late_comeback',
    'tug_of_war',
  ];
  assert.deepEqual(Object.keys(DESK_BUDDY_PACK.dailyCards).sort(), [...expectedArchetypes].sort());

  const cardIds = new Set();
  let totalDailyCards = 0;
  for (const archetypeId of expectedArchetypes) {
    const cards = DESK_BUDDY_PACK.dailyCards[archetypeId];
    assert.equal(cards.length, 3, `Archetype ${archetypeId} must have 3 cards`);
    for (const card of cards) {
      assert.equal(card.archetypeId, archetypeId);
      assert.ok(card.cardId && typeof card.cardId === 'string');
      assert.equal(cardIds.has(card.cardId), false, `Duplicate cardId: ${card.cardId}`);
      cardIds.add(card.cardId);

      for (const field of ['aphorism', 'subNote', 'reflection', 'microPatch']) {
        assert.equal(typeof card[field], 'string');
        assert.ok(card[field].length > 0, `Empty ${field} in ${card.cardId}`);
        assert.equal(
          card[field].includes('**'),
          false,
          `Markdown bold artifact ** leaked in ${card.cardId}.${field}`,
        );
      }
      totalDailyCards++;
    }
  }
  assert.equal(totalDailyCards, 24);
  assert.equal(cardIds.size, 24);

  // 4 pruningCards + placeholder verification
  const expectedPruningTriggers = [
    'avoidance_streak',
    'firefighting_squeeze',
    'patch_friction',
    'semantic_friction',
  ];
  assert.deepEqual(Object.keys(DESK_BUDDY_PACK.pruningCards), expectedPruningTriggers);
  for (const triggerId of expectedPruningTriggers) {
    const pCard = DESK_BUDDY_PACK.pruningCards[triggerId];
    assert.equal(pCard.triggerId, triggerId);
    assert.ok(pCard.cardId && typeof pCard.cardId === 'string');
    assert.equal(cardIds.has(pCard.cardId), false, `Duplicate pruning cardId: ${pCard.cardId}`);
    cardIds.add(pCard.cardId);

    for (const field of [
      'aphorism',
      'subNote',
      'reflectionTemplate',
      'shrinkHint',
      'rescheduleHint',
      'replantHint',
    ]) {
      assert.equal(typeof pCard[field], 'string');
      assert.ok(pCard[field].length > 0, `Empty ${field} in ${triggerId}`);
    }
  }

  assert.ok(DESK_BUDDY_PACK.pruningCards.avoidance_streak.reflectionTemplate.includes('{vision}'));
  assert.ok(
    DESK_BUDDY_PACK.pruningCards.semantic_friction.reflectionTemplate.includes(
      '{aiDetectedFriction}',
    ),
  );
  assert.ok(
    DESK_BUDDY_PACK.pruningCards.semantic_friction.shrinkHint.includes('{aiSuggestedTinyLever}'),
  );

  // Missed day & nudge notifications
  assert.equal(
    DESK_BUDDY_PACK.peacefulMissedDayLine,
    '昨天风静，小芽精自己晒了会儿月亮。今天从第一瓢水重新开始。',
  );
  for (const key of ['firstWater', 'cooldownReady']) {
    const item = DESK_BUDDY_PACK.nudgeNotifications[key];
    assert.ok(item?.title && typeof item.title === 'string');
    assert.ok(item?.message && typeof item.message === 'string');
  }
});

test('data/voice-packs/*.js obey Five Nevers copy rules and contain zero DOM references', () => {
  for (const relPath of [
    'data/voice-packs/desk-buddy.js',
    'data/voice-packs/desk-buddy.en.js',
    'data/voice-packs/index.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
    assert.equal(/\b(document|window)\b/.test(src), false, `DOM reference found in ${relPath}`);
  }

  const zhCopy = [
    ...collectStrings(DESK_BUDDY_PACK),
    ...collectStrings(VOICE_PACK_REGISTRY).filter((s) => /[\u4E00-\u9FFF]/.test(s)),
  ];
  const forbiddenExactZh = ['你应该', '你要自律', '你又拖延了', '加油冲鸭', '宝宝', '亲亲', '抱抱举高高'];
  for (const text of zhCopy) {
    for (const bad of forbiddenExactZh) {
      assert.equal(text.includes(bad), false, `Five Nevers violation (${bad}) in: ${text}`);
    }
    // Check cutesy first-person pronoun while allowing the comparative phrase for someone else's wish
    const withoutOtherPeoples = text.replaceAll('别人家的', '');
    assert.equal(
      withoutOtherPeoples.includes('人家'),
      false,
      `Five Nevers violation (cutesy pronoun) in: ${text}`,
    );
  }

  const enCopy = collectStrings(DESK_BUDDY_PACK_EN);
  const forbiddenEnPatterns = [
    /\byou should\b/i,
    /\bbe more disciplined\b/i,
    /\byou procrastinated again\b/i,
    /\bno excuses\b/i,
    /\bsweetie\b/i,
    /\bhoney\b/i,
    /\bbestie\b/i,
    /\badhd\b/i,
    /\bdepression\b/i,
  ];
  for (const text of enCopy) {
    for (const re of forbiddenEnPatterns) {
      assert.equal(re.test(text), false, `English Five Nevers violation (${re}) in: ${text}`);
    }
  }
});

test('VOICE_PACK_REGISTRY, listVoicePacks, and getVoicePack behave safely', () => {
  assert.equal(VOICE_PACK_REGISTRY['desk-buddy']?.available, true);
  assert.equal(VOICE_PACK_REGISTRY['desk-buddy']?.locales?.zh, DESK_BUDDY_PACK);
  assert.equal(VOICE_PACK_REGISTRY['desk-buddy']?.locales?.en, DESK_BUDDY_PACK_EN);
  assert.equal(VOICE_PACK_REGISTRY['gentle-moss']?.available, false);
  assert.equal(VOICE_PACK_REGISTRY['zen-blade']?.available, false);

  for (const loc of ['en', 'zh']) {
    const list = listVoicePacks(loc);
    assert.equal(list.length, 3);
    assert.deepEqual(
      list.map((p) => p.id),
      ['desk-buddy', 'gentle-moss', 'zen-blade'],
    );
    for (const item of list) {
      assert.deepEqual(
        Object.keys(item).sort(),
        ['available', 'id', 'name', 'previewLine', 'tagline'],
      );
      assert.equal(typeof item.name, 'string');
      assert.equal(typeof item.tagline, 'string');
      assert.equal(typeof item.previewLine, 'string');
      assert.equal(typeof item.available, 'boolean');
    }
    assert.equal(list[0].available, true);
    assert.equal(list[1].available, false);
    assert.equal(list[2].available, false);
  }

  assert.equal(getVoicePack(undefined, 'zh'), DESK_BUDDY_PACK);
  assert.equal(getVoicePack('desk-buddy', 'zh'), DESK_BUDDY_PACK);
  assert.equal(getVoicePack('gentle-moss', 'zh'), DESK_BUDDY_PACK);
  assert.equal(getVoicePack('zen-blade', 'zh'), DESK_BUDDY_PACK);
  assert.equal(getVoicePack('unknown-pack', 'zh'), DESK_BUDDY_PACK);
  assert.equal(getVoicePack(null, 'zh'), DESK_BUDDY_PACK);

  assert.equal(getVoicePack(undefined, 'en'), DESK_BUDDY_PACK_EN);
  assert.equal(getVoicePack('desk-buddy', 'en'), DESK_BUDDY_PACK_EN);
  assert.equal(getVoicePack('gentle-moss', 'en'), DESK_BUDDY_PACK_EN);
  assert.equal(getVoicePack('zen-blade', 'en'), DESK_BUDDY_PACK_EN);
  assert.equal(getVoicePack('unknown-pack', 'en'), DESK_BUDDY_PACK_EN);
  assert.equal(getVoicePack(null, 'en'), DESK_BUDDY_PACK_EN);
});
