/**
 * LifePatch Popup UI Controller
 * Coordinates 60s onboarding, daily check-in & dynamic cooldowns, View Transitions,
 * folded daily/pruning notes, Chrome Built-in AI / BYOK settings, and herbarium archive.
 * Strictly zero innerHTML; all dynamic content uses textContent and createElement.
 */

import { getVoicePack, listVoicePacks } from '../data/voice-packs/index.js';
import {
  checkChromeAIAvailability,
  downloadChromeAIModel,
  generateDailyPatchNote,
  warmUpChromeAISession,
} from '../engine/ai-bridge.js';
import {
  acknowledgeYesterdayPatch,
  applyPruningAction,
  exportAllDataJson,
  getFullState,
  markDailyNoteOpened,
  reconcileDayRollover,
  recordCheckIn,
  respondToMicroPatch,
  saveDailyNote,
  saveSeedProfile,
  updateUserSettings,
} from '../engine/storage.js';
import {
  formatCooldownRemaining,
  getCurrentTimeSlot,
  getLocalToday,
  toEpochMs,
} from '../engine/time.js';
import { installPopoverHintFallback, renderHerbariumBranch } from './components/herbarium-branch.js';
import { createSproutSprite, triggerSpriteMood } from './components/sprout-sprite.js';

const VIEW_IDS = Object.freeze({
  ONBOARDING: 'view-onboarding',
  CHECKIN: 'view-checkin',
  PATCH_NOTE: 'view-patch-note',
});

const VIEW_HEADING_IDS = Object.freeze({
  [VIEW_IDS.ONBOARDING]: 'onboarding-heading',
  [VIEW_IDS.CHECKIN]: 'checkin-heading',
  [VIEW_IDS.PATCH_NOTE]: 'patch-aphorism-heading',
});

const CAPSULE_KEYS = ['progress', 'firefighting', 'drift', 'avoid', 'recharge'];

/**
 * Fallback for Chrome < 134 where HTMLDialogElement.prototype.closedBy is undefined.
 * Closes <dialog closedby="any"> when the user clicks on the backdrop outside the dialog rect.
 * @param {Document} [root=document]
 */
export function installDialogClosedByFallback(root = globalThis.document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  for (const dialog of root.querySelectorAll('dialog[closedby="any"]')) {
    if (dialog.closedBy !== undefined) continue;
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog || typeof dialog.getBoundingClientRect !== 'function') return;
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      ) {
        dialog.close?.();
      }
    });
  }
}

/**
 * Lightweight fallback for Invoker Commands (`commandfor` / `command`) in test stubs or older hosts.
 * Skipped when native `HTMLButtonElement.prototype.commandForElement` exists.
 * @param {Document} [root=document]
 */
function installInvokerCommandFallback(root) {
  const hasNativeInvoker =
    typeof globalThis.HTMLButtonElement !== 'undefined' &&
    'commandForElement' in globalThis.HTMLButtonElement.prototype;
  if (hasNativeInvoker || !root || typeof root.querySelectorAll !== 'function') {
    return;
  }
  for (const btn of root.querySelectorAll('[commandfor]')) {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('commandfor');
      const command = btn.getAttribute('command');
      const dialog = targetId ? root.getElementById(targetId) : null;
      if (!dialog) return;
      if (command === 'show-modal' && !dialog.open) {
        dialog.showModal?.();
      } else if (command === 'close' && dialog.open) {
        dialog.close?.();
      }
    });
  }
}

function clearElement(el) {
  if (!el) return;
  if (typeof el.replaceChildren === 'function') {
    el.replaceChildren();
    return;
  }
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
  el.textContent = '';
}

function formatDateDots(dateStr) {
  return String(dateStr || '').replaceAll('-', '.');
}

function formatEpochAsLocalDate(epochMs) {
  if (!Number.isFinite(epochMs)) return '';
  return formatDateDots(getLocalToday(epochMs));
}

function buildHerbariumSummaries(checkInLogs = [], dailyNotes = {}) {
  const byDate = new Map();

  for (const log of checkInLogs || []) {
    if (!log?.date) continue;
    let bucket = byDate.get(log.date);
    if (!bucket) {
      bucket = { date: log.date, progress: 0, total: 0 };
      byDate.set(log.date, bucket);
    }
    bucket.total += 1;
    if (log.state === 'progress') {
      bucket.progress += 1;
    }
  }

  const notesList = Array.isArray(dailyNotes)
    ? dailyNotes
    : Object.values(dailyNotes || {});

  for (const note of notesList) {
    if (!note?.date) continue;
    if (!byDate.has(note.date)) {
      const inferredProgress =
        note.archetypeId === 'steady_growth' || note.archetypeId === 'late_comeback' ? 1 : 0;
      byDate.set(note.date, {
        date: note.date,
        dayNumber: note.dayNumber,
        progress: inferredProgress,
        total: 3,
      });
    } else if (note.dayNumber && !byDate.get(note.date).dayNumber) {
      byDate.get(note.date).dayNumber = note.dayNumber;
    }
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

async function notifyServiceWorker(message, chromeScope = globalThis.chrome) {
  if (!chromeScope || typeof chromeScope?.runtime?.sendMessage !== 'function') {
    return null;
  }
  try {
    return await chromeScope.runtime.sendMessage(message);
  } catch {
    return null;
  }
}

/**
 * Initialize and wire the full LifePatch Popup controller.
 * Accepts optional dependency injections for clean unit/integration testing.
 * @param {Object} [options]
 */
export async function initPopupApp({
  doc = globalThis.document,
  storageArea = undefined,
  nowFn = () => Date.now(),
  globalScope = globalThis,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!doc) {
    throw new Error('initPopupApp requires a Document');
  }

  installPopoverHintFallback(doc);
  installDialogClosedByFallback(doc);
  installInvokerCommandFallback(doc);

  const storageOpts = () => ({
    ...(storageArea ? { storageArea } : {}),
    now: nowFn(),
  });

  // DOM references
  const announcerEl = doc.getElementById('lp-announcer');

  const views = {
    [VIEW_IDS.ONBOARDING]: doc.getElementById(VIEW_IDS.ONBOARDING),
    [VIEW_IDS.CHECKIN]: doc.getElementById(VIEW_IDS.CHECKIN),
    [VIEW_IDS.PATCH_NOTE]: doc.getElementById(VIEW_IDS.PATCH_NOTE),
  };

  // Onboarding elements
  const onboardingSpriteMount = doc.getElementById('onboarding-sprite-mount');
  const onboardingModeTag = doc.getElementById('onboarding-mode-tag');
  const onboardingForm = doc.getElementById('onboarding-form');
  const voicePackListEl = doc.getElementById('voice-pack-list');
  const voicePackHintEl = doc.getElementById('voice-pack-hint');
  const visionInput = doc.getElementById('onboarding-vision');
  const visionPresetsEl = doc.getElementById('vision-presets');
  const leverInput = doc.getElementById('onboarding-lever');
  const antiVisionPresetsEl = doc.getElementById('anti-vision-presets');
  const antiVisionInput = doc.getElementById('onboarding-antivision');
  const onboardingSubmitBtn = doc.getElementById('onboarding-submit-btn');
  const onboardingCancelBtn = doc.getElementById('onboarding-cancel-btn');

  // Check-in elements
  const checkinSpriteMount = doc.getElementById('checkin-sprite-mount');
  const checkinSeedVision = doc.getElementById('checkin-seed-vision');
  const waterDotsEl = doc.getElementById('water-dots');
  const openSettingsBtn = doc.getElementById('open-settings-btn');
  const yesterdayPatchBar = doc.getElementById('yesterday-patch-bar');
  const yesterdayPatchText = doc.getElementById('yesterday-patch-text');
  const yesterdayPatchCheckbox = doc.getElementById('yesterday-patch-checkbox');
  const missedDayBanner = doc.getElementById('missed-day-banner');
  const slotPromptEl = doc.getElementById('slot-prompt');
  const herbariumMount = doc.getElementById('herbarium-mount');
  const echoBox = doc.getElementById('echo-box');
  const echoText = doc.getElementById('echo-text');
  const checkinForm = doc.getElementById('checkin-form');
  const checkinStateField = doc.getElementById('checkin-state-field');
  const stateCapsulesEl = doc.getElementById('state-capsules');
  const checkinNoteInput = doc.getElementById('checkin-note-input');
  const checkinNoteCounter = doc.getElementById('checkin-note-counter');
  const checkinSubmitBtn = doc.getElementById('checkin-submit-btn');
  const cooldownPanel = doc.getElementById('cooldown-panel');
  const cooldownTimerText = doc.getElementById('cooldown-timer-text');
  const bonusDetails = doc.getElementById('bonus-details');
  const bonusLogForm = doc.getElementById('bonus-log-form');
  const bonusStateSelect = doc.getElementById('bonus-state-select');
  const bonusNoteInput = doc.getElementById('bonus-note-input');
  const openArchiveBtn = doc.getElementById('open-archive-btn');
  const openPatchSealBtn = doc.getElementById('open-patch-seal-btn');

  // Patch-note / Pruning elements
  const patchBackBtn = doc.getElementById('patch-back-btn');
  const patchDayBadge = doc.getElementById('patch-day-badge');
  const patchPruningBadge = doc.getElementById('patch-pruning-badge');
  const patchAphorismHeading = doc.getElementById('patch-aphorism-heading');
  const patchSubnote = doc.getElementById('patch-subnote');
  const patchReflection = doc.getElementById('patch-reflection');
  const patchMicroBox = doc.getElementById('patch-micro-box');
  const patchMicroText = doc.getElementById('patch-micro-text');
  const patchNormalActions = doc.getElementById('patch-normal-actions');
  const patchDecisionButtons = doc.getElementById('patch-decision-buttons');
  const acceptPatchBtn = doc.getElementById('accept-patch-btn');
  const skipPatchBtn = doc.getElementById('skip-patch-btn');
  const patchDecisionBadge = doc.getElementById('patch-decision-badge');
  const patchPruningActions = doc.getElementById('patch-pruning-actions');
  const patchPruningButtons = doc.getElementById('patch-pruning-buttons');
  const pruneShrinkBtn = doc.getElementById('prune-shrink-btn');
  const pruneRescheduleBtn = doc.getElementById('prune-reschedule-btn');
  const pruneReplantBtn = doc.getElementById('prune-replant-btn');
  const pruneDismissBtn = doc.getElementById('prune-dismiss-btn');
  const pruneDoneBadge = doc.getElementById('prune-done-badge');

  // Dialogs
  const settingsDialog = doc.getElementById('settings-dialog');
  const settingsForm = doc.getElementById('settings-form');
  const settingFirstNudge = doc.getElementById('setting-first-nudge');
  const settingClearNudgeBtn = doc.getElementById('setting-clear-nudge-btn');
  const settingCooldown = doc.getElementById('setting-cooldown');
  const settingJitter = doc.getElementById('setting-jitter');
  const settingNotifications = doc.getElementById('setting-notifications');
  const settingAiProvider = doc.getElementById('setting-ai-provider');
  const settingsChromeAiBox = doc.getElementById('settings-chrome-ai-box');
  const chromeAiStatusText = doc.getElementById('chrome-ai-status-text');
  const chromeAiProgress = doc.getElementById('chrome-ai-progress');
  const chromeAiDownloadBtn = doc.getElementById('chrome-ai-download-btn');
  const settingsByokBox = doc.getElementById('settings-byok-box');
  const settingByokEndpoint = doc.getElementById('setting-byok-endpoint');
  const settingByokModel = doc.getElementById('setting-byok-model');
  const settingByokApiKey = doc.getElementById('setting-byok-apikey');
  const settingsExportBtn = doc.getElementById('settings-export-btn');
  const settingsReplantBtn = doc.getElementById('settings-replant-btn');
  const settingsStatusMsg = doc.getElementById('settings-status-msg');

  const archiveDialog = doc.getElementById('archive-dialog');
  const archiveNotesList = doc.getElementById('archive-notes-list');
  const archiveSeedsList = doc.getElementById('archive-seeds-list');

  const pruningDialog = doc.getElementById('pruning-dialog');
  const pruningForm = doc.getElementById('pruning-form');
  const pruningShrinkFields = doc.getElementById('pruning-shrink-fields');
  const pruningLeverInput = doc.getElementById('pruning-lever-input');
  const pruningRescheduleFields = doc.getElementById('pruning-reschedule-fields');
  const pruningNudgeInput = doc.getElementById('pruning-nudge-input');
  const pruningCooldownInput = doc.getElementById('pruning-cooldown-input');

  // Mount 36x36 minimalist sprout sprites
  let onboardingSpriteEl = null;
  let checkinSpriteEl = null;
  if (onboardingSpriteMount) {
    clearElement(onboardingSpriteMount);
    onboardingSpriteEl = createSproutSprite(doc);
    onboardingSpriteMount.appendChild(onboardingSpriteEl);
  }
  if (checkinSpriteMount) {
    clearElement(checkinSpriteMount);
    checkinSpriteEl = createSproutSprite(doc);
    checkinSpriteMount.appendChild(checkinSpriteEl);
  }

  // Mutable session UI state (ephemeral to open popup window only; persisted data lives in storage.js)
  let appState = await reconcileDayRollover(storageOpts());
  let currentViewId = null;
  let activeNoteDate = null;
  let replantContext = null; // null | { mode: 'settings' | 'pruning', date?: string }
  let pruningDialogMode = null; // 'shrink' | 'reschedule'
  let pendingNoteGeneration = null;
  let warmedBaseSession = null;
  let selectedOnboardingPackId = appState.seedProfile?.voicePack || 'desk-buddy';
  let lastEchoIndexByState = {};
  let cooldownIntervalId = null;

  function announce(message) {
    if (announcerEl) {
      announcerEl.textContent = String(message || '');
    }
  }

  function getActiveVoicePack() {
    return getVoicePack(appState?.seedProfile?.voicePack || selectedOnboardingPackId || 'desk-buddy');
  }

  function clearMorphClasses() {
    openPatchSealBtn?.classList?.remove('lp-seal-morph');
    patchAphorismHeading?.classList?.remove('lp-seal-morph');
  }

  function focusViewHeading(viewId) {
    const headingId = VIEW_HEADING_IDS[viewId];
    const headingEl = headingId ? doc.getElementById(headingId) : null;
    if (headingEl && typeof headingEl.focus === 'function') {
      headingEl.focus({ preventScroll: true });
    }
  }

  /**
   * Switch between the 3 views with View Transitions API + single patch-seal morph + focus routing.
   * @param {string} nextViewId
   * @param {{ morphSeal?: boolean }} [options]
   */
  async function switchView(nextViewId, { morphSeal = false } = {}) {
    if (!views[nextViewId]) return;
    const prevViewId = currentViewId;
    currentViewId = nextViewId;

    const shouldMorph =
      Boolean(morphSeal) &&
      typeof doc.startViewTransition === 'function' &&
      ((prevViewId === VIEW_IDS.CHECKIN && nextViewId === VIEW_IDS.PATCH_NOTE) ||
        (prevViewId === VIEW_IDS.PATCH_NOTE && nextViewId === VIEW_IDS.CHECKIN));

    const applyDomToggle = () => {
      for (const [id, el] of Object.entries(views)) {
        if (el) {
          el.hidden = id !== nextViewId;
        }
      }
      if (shouldMorph) {
        if (nextViewId === VIEW_IDS.PATCH_NOTE) {
          openPatchSealBtn?.classList?.remove('lp-seal-morph');
          patchAphorismHeading?.classList?.add('lp-seal-morph');
        } else {
          patchAphorismHeading?.classList?.remove('lp-seal-morph');
          openPatchSealBtn?.classList?.add('lp-seal-morph');
        }
      }
    };

    if (typeof doc.startViewTransition === 'function' && prevViewId !== null && prevViewId !== nextViewId) {
      clearMorphClasses();
      if (shouldMorph) {
        if (nextViewId === VIEW_IDS.PATCH_NOTE) {
          openPatchSealBtn?.classList?.add('lp-seal-morph');
        } else {
          patchAphorismHeading?.classList?.add('lp-seal-morph');
        }
      }
      try {
        const transition = doc.startViewTransition(() => {
          applyDomToggle();
        });
        await Promise.resolve(transition?.finished).finally(() => {
          clearMorphClasses();
          focusViewHeading(nextViewId);
        });
      } catch {
        applyDomToggle();
        clearMorphClasses();
        focusViewHeading(nextViewId);
      }
      return;
    }

    applyDomToggle();
    clearMorphClasses();
    focusViewHeading(nextViewId);
  }

  async function refreshState() {
    appState = await getFullState(storageOpts());
    return appState;
  }

  function renderOnboardingControls() {
    const packs = listVoicePacks();
    const activePack = getVoicePack(selectedOnboardingPackId);

    if (onboardingModeTag) {
      onboardingModeTag.textContent = replantContext ? '换种新心愿' : '词包 v1';
    }
    if (onboardingCancelBtn) {
      onboardingCancelBtn.hidden = !replantContext;
    }

    if (voicePackListEl) {
      clearElement(voicePackListEl);
      for (const pack of packs) {
        if (pack.available) {
          const label = doc.createElement('label');
          label.className = 'lp-voice-pack-card';
          if (pack.id === selectedOnboardingPackId) {
            label.setAttribute('data-selected', 'true');
          }

          const radio = doc.createElement('input');
          radio.type = 'radio';
          radio.name = 'voicePack';
          radio.value = pack.id;
          radio.className = 'visually-hidden';
          radio.checked = pack.id === selectedOnboardingPackId;
          radio.addEventListener('change', () => {
            if (radio.checked) {
              selectedOnboardingPackId = pack.id;
              renderOnboardingControls();
            }
          });

          const head = doc.createElement('div');
          head.className = 'lp-voice-pack-head';
          const nameSpan = doc.createElement('span');
          nameSpan.textContent = pack.name;
          const badge = doc.createElement('span');
          badge.className = 'lp-tag';
          badge.textContent = '当前内置';
          head.appendChild(nameSpan);
          head.appendChild(badge);

          const preview = doc.createElement('p');
          preview.className = 'lp-voice-preview';
          preview.textContent = pack.previewLine;

          label.appendChild(radio);
          label.appendChild(head);
          label.appendChild(preview);
          voicePackListEl.appendChild(label);
        } else {
          const btn = doc.createElement('button');
          btn.type = 'button';
          btn.className = 'lp-voice-pack-card lp-voice-pack-card--disabled';
          btn.setAttribute('aria-disabled', 'true');
          btn.setAttribute('data-pack-id', pack.id);

          const head = doc.createElement('div');
          head.className = 'lp-voice-pack-head';
          const nameSpan = doc.createElement('span');
          nameSpan.textContent = pack.name;
          const badge = doc.createElement('span');
          badge.className = 'lp-tag';
          badge.textContent = '敬请期待';
          head.appendChild(nameSpan);
          head.appendChild(badge);

          const preview = doc.createElement('p');
          preview.className = 'lp-voice-preview';
          preview.textContent = pack.previewLine;

          btn.appendChild(head);
          btn.appendChild(preview);
          btn.addEventListener('click', () => {
            const msg = '首版先由办公桌搭子陪你，更多词包即将开放';
            if (voicePackHintEl) {
              voicePackHintEl.textContent = msg;
              voicePackHintEl.hidden = false;
            }
            announce(msg);
          });
          voicePackListEl.appendChild(btn);
        }
      }
    }

    if (visionPresetsEl) {
      clearElement(visionPresetsEl);
      for (const preset of activePack.visionPresets || []) {
        const chip = doc.createElement('button');
        chip.type = 'button';
        chip.className = 'lp-chip';
        chip.textContent = preset.vision;
        chip.setAttribute('aria-pressed', String(visionInput?.value.trim() === preset.vision));
        chip.addEventListener('click', () => {
          if (visionInput) {
            visionInput.value = preset.vision;
            visionInput.removeAttribute('aria-invalid');
          }
          if (leverInput && preset.dailyLever) {
            const currentLever = leverInput.value.trim();
            const matchesAnyPreset = (activePack.visionPresets || []).some(
              (p) => p.dailyLever === currentLever
            );
            if (!currentLever || matchesAnyPreset) {
              leverInput.value = preset.dailyLever;
              leverInput.removeAttribute('aria-invalid');
            }
          }
          for (const sibling of visionPresetsEl.querySelectorAll('.lp-chip')) {
            const selected = sibling === chip;
            sibling.setAttribute('aria-pressed', String(selected));
            sibling.classList?.toggle('is-selected', selected);
          }
        });
        visionPresetsEl.appendChild(chip);
      }
    }

    if (antiVisionPresetsEl) {
      clearElement(antiVisionPresetsEl);
      for (const presetText of activePack.antiVisionPresets || []) {
        const chip = doc.createElement('button');
        chip.type = 'button';
        chip.className = 'lp-chip';
        chip.textContent = presetText;
        chip.setAttribute('aria-pressed', String(antiVisionInput?.value.trim() === presetText));
        chip.addEventListener('click', () => {
          if (antiVisionInput) {
            antiVisionInput.value = presetText;
            antiVisionInput.removeAttribute('aria-invalid');
          }
          for (const sibling of antiVisionPresetsEl.querySelectorAll('.lp-chip')) {
            const selected = sibling === chip;
            sibling.setAttribute('aria-pressed', String(selected));
            sibling.classList?.toggle('is-selected', selected);
          }
        });
        antiVisionPresetsEl.appendChild(chip);
      }
    }
  }

  function renderCheckinCapsules(voicePack) {
    if (stateCapsulesEl) {
      const checkedValue =
        stateCapsulesEl.querySelector('input[name="state"]:checked')?.value || null;
      clearElement(stateCapsulesEl);

      for (const key of CAPSULE_KEYS) {
        const labelText = voicePack?.capsuleLabels?.[key] || key;
        const label = doc.createElement('label');
        label.className = 'lp-capsule';

        const radio = doc.createElement('input');
        radio.type = 'radio';
        radio.name = 'state';
        radio.value = key;
        radio.className = 'visually-hidden';
        radio.required = true;
        if (checkedValue === key) {
          radio.checked = true;
        }
        radio.addEventListener('change', () => {
          stateCapsulesEl.removeAttribute('aria-invalid');
        });

        const textSpan = doc.createElement('span');
        textSpan.textContent = labelText;

        label.appendChild(radio);
        label.appendChild(textSpan);
        stateCapsulesEl.appendChild(label);
      }
    }

    if (bonusStateSelect) {
      const prevBonusValue = bonusStateSelect.value || 'drift';
      clearElement(bonusStateSelect);
      for (const key of CAPSULE_KEYS) {
        const opt = doc.createElement('option');
        opt.value = key;
        opt.textContent = voicePack?.capsuleLabels?.[key] || key;
        if (key === prevBonusValue) {
          opt.selected = true;
        }
        bonusStateSelect.appendChild(opt);
      }
    }
  }

  function stopCooldownTicker() {
    if (cooldownIntervalId !== null) {
      clearInterval(cooldownIntervalId);
      cooldownIntervalId = null;
    }
  }

  function renderCheckinView() {
    const {
      seedProfile,
      checkInLogs,
      dailyNotes,
      memoryDigest,
      runtimeState,
      todayPrimaryLogs,
      todayAllLogs,
      todayNote,
    } = appState;

    if (!seedProfile) {
      renderOnboardingControls();
      void switchView(VIEW_IDS.ONBOARDING);
      return;
    }

    const voicePack = getActiveVoicePack();
    const nowMs = toEpochMs(nowFn());
    const primaryCount = todayPrimaryLogs.length;

    if (checkinSeedVision) {
      checkinSeedVision.textContent = `心愿：${seedProfile.vision}`;
    }

    if (waterDotsEl) {
      const filledCount = Math.min(3, primaryCount);
      waterDotsEl.setAttribute('aria-label', `今日浇水进度 ${filledCount}/3`);
      const dots = waterDotsEl.querySelectorAll('.lp-water-dot');
      dots.forEach((dot, idx) => {
        dot.classList?.toggle('is-filled', idx < filledCount);
      });
    }

    // Yesterday micro-patch bar (non-blocking optional check)
    const pendingYesterday = runtimeState?.pendingPatchFromYesterday;
    if (yesterdayPatchBar && yesterdayPatchText && yesterdayPatchCheckbox) {
      if (pendingYesterday?.microPatch) {
        yesterdayPatchBar.hidden = false;
        yesterdayPatchText.textContent = `昨日留的小补丁：${pendingYesterday.microPatch}`;
        yesterdayPatchCheckbox.checked = Boolean(pendingYesterday.acked);
      } else {
        yesterdayPatchBar.hidden = true;
      }
    }

    // Peaceful missed-day notice (zero guilt)
    if (missedDayBanner) {
      const showMissed = Boolean(runtimeState?.showMissedDayNotice && todayAllLogs.length === 0);
      missedDayBanner.hidden = !showMissed;
      if (showMissed) {
        missedDayBanner.textContent = voicePack.peacefulMissedDayLine || '';
      }
    }

    // Time-slot prompt
    if (slotPromptEl) {
      const slot = getCurrentTimeSlot(nowMs);
      const prompts = voicePack.slotPrompts?.[slot] || [];
      const promptIdx =
        prompts.length > 0
          ? ((memoryDigest?.totalActiveDays || 0) + todayAllLogs.length) % prompts.length
          : 0;
      slotPromptEl.textContent = prompts[promptIdx] || '';
    }

    // 21-day herbarium branch
    if (herbariumMount) {
      const summaries = buildHerbariumSummaries(checkInLogs, dailyNotes);
      renderHerbariumBranch(herbariumMount, {
        dailySummaries: summaries,
        dailyNotes,
        onSelectNote: (note) => {
          void openPatchNoteInView(note, { morphSeal: false });
        },
      });
    }

    renderCheckinCapsules(voicePack);

    // Cooldown vs active check-in form
    const cooldownUntil = runtimeState?.cooldownUntilEpochMs;
    const remainingText =
      primaryCount > 0 && primaryCount < 3 && typeof cooldownUntil === 'number' && cooldownUntil > nowMs
        ? formatCooldownRemaining(cooldownUntil, nowMs)
        : '';

    const inCooldown = Boolean(remainingText);

    if (checkinForm && cooldownPanel) {
      checkinForm.hidden = inCooldown;
      cooldownPanel.hidden = !inCooldown;

      if (inCooldown && cooldownTimerText) {
        cooldownTimerText.textContent = `再过 ${remainingText} 可浇下一瓢`;
        stopCooldownTicker();
        if (typeof globalScope.setInterval === 'function') {
          cooldownIntervalId = globalScope.setInterval(() => {
            const currentNowMs = toEpochMs(nowFn());
            const updatedText = formatCooldownRemaining(cooldownUntil, currentNowMs);
            if (!updatedText) {
              stopCooldownTicker();
              renderCheckinView();
              return;
            }
            if (cooldownTimerText) {
              cooldownTimerText.textContent = `再过 ${updatedText} 可浇下一瓢`;
            }
          }, 30_000);
          if (cooldownIntervalId && typeof cooldownIntervalId.unref === 'function') {
            cooldownIntervalId.unref();
          }
        }
      } else {
        stopCooldownTicker();
        if (checkinSubmitBtn) {
          checkinSubmitBtn.textContent =
            primaryCount >= 3 ? '再记一笔（自由补水） →' : '浇这瓢水 →';
        }
      }
    }

    // Folded patch-note seal
    if (openPatchSealBtn) {
      const unlocked = primaryCount >= 3;
      openPatchSealBtn.hidden = !unlocked;
      if (unlocked) {
        if (todayNote?.patchAccepted === 'accepted') {
          openPatchSealBtn.textContent = '今日心愿签 · 已领约定';
        } else if (todayNote?.openedAt != null) {
          openPatchSealBtn.textContent = '今日心愿签 · 再看看';
        } else {
          openPatchSealBtn.textContent = '今日心愿签已结出 · 翻开';
        }
      }
    }
  }

  function showEchoForState(state, voicePack) {
    if (!echoBox || !echoText) return;
    const pool = voicePack?.capsuleEchoes?.[state] || [];
    if (pool.length === 0) {
      echoBox.hidden = true;
      return;
    }
    const prevIdx = lastEchoIndexByState[state] ?? -1;
    const nextIdx = (prevIdx + 1) % pool.length;
    lastEchoIndexByState[state] = nextIdx;
    echoText.textContent = pool[nextIdx];
    echoBox.hidden = false;
  }

  function renderPatchNoteContent(note) {
    if (!note) return;
    activeNoteDate = note.date;

    if (patchDayBadge) {
      patchDayBadge.textContent = `Day ${note.dayNumber || 1} · ${formatDateDots(note.date)}`;
    }
    if (patchPruningBadge) {
      patchPruningBadge.hidden = !note.isPruningNote;
    }
    if (patchAphorismHeading) {
      patchAphorismHeading.textContent = note.aphorism || '';
    }
    if (patchSubnote) {
      patchSubnote.textContent = note.subNote || '';
    }
    if (patchReflection) {
      patchReflection.setAttribute('aria-busy', 'false');
      patchReflection.textContent = note.reflection || '';
    }
    if (patchMicroText) {
      patchMicroText.setAttribute('aria-busy', 'false');
      patchMicroText.textContent = note.microPatch || '';
    }

    const isPruning = Boolean(note.isPruningNote);
    if (patchMicroBox) patchMicroBox.hidden = isPruning;
    if (patchNormalActions) patchNormalActions.hidden = isPruning;
    if (patchPruningActions) patchPruningActions.hidden = !isPruning;

    if (!isPruning) {
      if (note.patchAccepted === 'accepted') {
        if (patchDecisionButtons) patchDecisionButtons.hidden = true;
        if (patchDecisionBadge) {
          patchDecisionBadge.textContent = '✓ 已收下这个小约定';
          patchDecisionBadge.hidden = false;
        }
      } else if (note.patchAccepted === 'skipped') {
        if (patchDecisionButtons) patchDecisionButtons.hidden = true;
        if (patchDecisionBadge) {
          patchDecisionBadge.textContent = '今日已选：明天随缘';
          patchDecisionBadge.hidden = false;
        }
      } else {
        if (patchDecisionButtons) patchDecisionButtons.hidden = false;
        if (patchDecisionBadge) patchDecisionBadge.hidden = true;
      }
      return;
    }

    const voicePack = getActiveVoicePack();
    const pruningTemplate = voicePack?.pruningCards?.[note.triggerId];
    const shrinkLabel =
      note.shrinkSuggestion ||
      note.shrinkHint ||
      pruningTemplate?.shrinkHint ||
      '把最小动作再减半到 2–3 分钟';
    const rescheduleLabel =
      note.rescheduleHint ||
      pruningTemplate?.rescheduleHint ||
      '换一个精力更稳的提醒时段';
    const replantLabel =
      note.replantHint ||
      pruningTemplate?.replantHint ||
      '把当前心愿温和封存，换一颗新种子';

    if (pruneShrinkBtn) {
      pruneShrinkBtn.textContent = `✂️ 剪轻一点（${shrinkLabel}）`;
    }
    if (pruneRescheduleBtn) {
      pruneRescheduleBtn.textContent = `🌤️ 挪个向阳处（${rescheduleLabel}）`;
    }
    if (pruneReplantBtn) {
      pruneReplantBtn.textContent = `🌱 坦诚换种（${replantLabel}）`;
    }

    if (note.pruningActionTaken) {
      if (patchPruningButtons) patchPruningButtons.hidden = true;
      if (pruneDoneBadge) {
        const doneTextMap = {
          shrink: '✓ 已把每日小步剪轻',
          reschedule: '✓ 已挪到更顺手的提醒时段',
          replant: '✓ 已诚实封存旧种子并开启新篇',
          dismissed: '已先保持原样，未来 5 天内不再打扰',
        };
        pruneDoneBadge.textContent = doneTextMap[note.pruningActionTaken] || '✓ 已记录修枝调整';
        pruneDoneBadge.hidden = false;
      }
    } else {
      if (patchPruningButtons) patchPruningButtons.hidden = false;
      if (pruneDoneBadge) pruneDoneBadge.hidden = true;
    }
  }

  async function ensureTodayNoteGenerated() {
    if (pendingNoteGeneration) {
      return pendingNoteGeneration;
    }

    pendingNoteGeneration = (async () => {
      const latest = await refreshState();
      const todayDate = getLocalToday(nowFn());
      if (latest.todayNote && latest.todayNote.openedAt != null) {
        return latest.todayNote;
      }

      const voicePack = getVoicePack(latest.seedProfile?.voicePack || 'desk-buddy');
      const generated = await generateDailyPatchNote({
        seedProfile: latest.seedProfile,
        checkInLogs: latest.checkInLogs,
        dailyNotes: latest.dailyNotes,
        memoryDigest: latest.memoryDigest,
        userSettings: latest.userSettings,
        todayDate,
        voicePack,
        baseSession: warmedBaseSession,
        globalScope,
        fetchImpl,
      });

      const saved = await saveDailyNote(
        {
          ...generated.noteRecord,
          ...(generated.rollingSummaryUpdate
            ? { rollingSummaryUpdate: generated.rollingSummaryUpdate }
            : {}),
        },
        {
          ...storageOpts(),
          updatedRecentCardIds: generated.updatedRecentCardIds,
          aiRollingSummary: generated.rollingSummaryUpdate ?? undefined,
        }
      );

      await refreshState();
      return saved;
    })();

    try {
      return await pendingNoteGeneration;
    } finally {
      pendingNoteGeneration = null;
    }
  }

  async function openPatchNoteInView(existingNote = null, { morphSeal = false } = {}) {
    if (existingNote) {
      renderPatchNoteContent(existingNote);
      await switchView(VIEW_IDS.PATCH_NOTE, { morphSeal });
      if (existingNote.openedAt == null) {
        await markDailyNoteOpened(existingNote.date, storageOpts());
        await refreshState();
        await notifyServiceWorker({ type: 'LP_NOTE_OPENED', date: existingNote.date }, globalScope.chrome);
        renderCheckinView();
      }
      return;
    }

    // Prepare busy placeholder while AI/local note is generated
    if (patchDayBadge) {
      patchDayBadge.textContent = `Day ${Math.max(1, appState.memoryDigest?.totalActiveDays || 1)} · ${formatDateDots(getLocalToday(nowFn()))}`;
    }
    if (patchPruningBadge) patchPruningBadge.hidden = true;
    if (patchAphorismHeading) patchAphorismHeading.textContent = '今日心愿签';
    if (patchSubnote) patchSubnote.textContent = '';
    if (patchReflection) {
      patchReflection.setAttribute('aria-busy', 'true');
      patchReflection.textContent = '小芽精正在整理今天的轨迹…';
    }
    if (patchMicroText) {
      patchMicroText.setAttribute('aria-busy', 'true');
      patchMicroText.textContent = '';
    }
    if (patchNormalActions) patchNormalActions.hidden = true;
    if (patchPruningActions) patchPruningActions.hidden = true;

    await switchView(VIEW_IDS.PATCH_NOTE, { morphSeal });

    const note = await ensureTodayNoteGenerated();
    if (note) {
      renderPatchNoteContent(note);
      if (note.openedAt == null) {
        await markDailyNoteOpened(note.date, storageOpts());
        await refreshState();
        await notifyServiceWorker({ type: 'LP_NOTE_OPENED', date: note.date }, globalScope.chrome);
      }
      renderCheckinView();
    }
  }

  async function maybeWarmUpChromeAI() {
    if (warmedBaseSession) return warmedBaseSession;
    if (appState.userSettings?.aiProvider !== 'chrome-builtin') return null;
    try {
      const packId = appState.seedProfile?.voicePack || 'desk-buddy';
      warmedBaseSession = await warmUpChromeAISession(packId, globalScope);
      return warmedBaseSession;
    } catch {
      return null;
    }
  }

  async function refreshChromeAiUi() {
    const provider = settingAiProvider?.value || 'off';
    if (settingsByokBox) {
      settingsByokBox.hidden = provider !== 'openai-compatible';
    }
    if (settingsChromeAiBox) {
      settingsChromeAiBox.hidden = provider !== 'chrome-builtin';
    }
    if (provider !== 'chrome-builtin' || !chromeAiStatusText) {
      return;
    }

    chromeAiStatusText.textContent = '正在检测 Chrome 内置本地模型状态…';
    if (chromeAiProgress) chromeAiProgress.hidden = true;
    if (chromeAiDownloadBtn) chromeAiDownloadBtn.hidden = true;

    const status = await checkChromeAIAvailability(globalScope);
    if (status === 'available') {
      chromeAiStatusText.textContent = 'Chrome 内置本地模型已就绪（离线可用）';
      if (chromeAiDownloadBtn) chromeAiDownloadBtn.hidden = true;
      if (chromeAiProgress) chromeAiProgress.hidden = true;
    } else if (status === 'downloadable') {
      chromeAiStatusText.textContent = '检测到可启用端侧本地模型，请点击下方按钮手动下载。';
      if (chromeAiDownloadBtn) {
        chromeAiDownloadBtn.hidden = false;
        chromeAiDownloadBtn.disabled = false;
      }
    } else if (status === 'downloading') {
      chromeAiStatusText.textContent = '本地模型正在下载中，可点击下方按钮追踪进度。';
      if (chromeAiDownloadBtn) {
        chromeAiDownloadBtn.hidden = false;
        chromeAiDownloadBtn.disabled = false;
      }
    } else {
      chromeAiStatusText.textContent = '当前环境暂不支持 Chrome LanguageModel，将自动静默回退至本地词包。';
      if (chromeAiDownloadBtn) chromeAiDownloadBtn.hidden = true;
    }
  }

  function hydrateSettingsDialog() {
    const settings = appState.userSettings || {};
    if (settingFirstNudge) settingFirstNudge.value = settings.firstNudgeTime ?? '09:30';
    if (settingCooldown) settingCooldown.value = String(settings.cooldownMinutes ?? 150);
    if (settingJitter) settingJitter.checked = settings.enableJitter !== false;
    if (settingNotifications) settingNotifications.checked = settings.enableNotifications !== false;
    if (settingAiProvider) settingAiProvider.value = settings.aiProvider || 'off';
    if (settingByokEndpoint) {
      settingByokEndpoint.value = settings.llmConfig?.endpoint || '';
      settingByokEndpoint.removeAttribute('aria-invalid');
    }
    if (settingByokModel) settingByokModel.value = settings.llmConfig?.model || '';
    if (settingByokApiKey) settingByokApiKey.value = settings.llmConfig?.apiKey || '';
    if (settingsStatusMsg) settingsStatusMsg.textContent = '';

    void refreshChromeAiUi();
    const dialogBody = settingsDialog?.querySelector?.('.lp-dialog-body');
    if (dialogBody) dialogBody.scrollTop = 0;
  }

  function hydrateArchiveDialog() {
    const notes = Object.values(appState.dailyNotes || {}).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const archivedSeeds = [...(appState.seedProfile?.archivedSeeds || [])].reverse();

    if (archiveNotesList) {
      clearElement(archiveNotesList);
      if (notes.length === 0) {
        const empty = doc.createElement('p');
        empty.className = 'lp-field-hint';
        empty.textContent = '还没有结出心愿签，每天浇满 3 瓢水就会在这里存成标本。';
        archiveNotesList.appendChild(empty);
      } else {
        for (const note of notes) {
          const item = doc.createElement('article');
          item.className = 'lp-archive-item';

          const head = doc.createElement('div');
          head.className = 'lp-archive-item-head';
          const dateSpan = doc.createElement('span');
          dateSpan.textContent = `Day ${note.dayNumber || 1} · ${formatDateDots(note.date)}${note.isPruningNote ? ' · 修枝' : ''}`;
          const openBtn = doc.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'lp-btn-link';
          openBtn.textContent = '翻阅';
          openBtn.addEventListener('click', () => {
            archiveDialog?.close?.();
            void openPatchNoteInView(note, { morphSeal: false });
          });
          head.appendChild(dateSpan);
          head.appendChild(openBtn);

          const aphorism = doc.createElement('p');
          aphorism.className = 'lp-archive-item-aphorism';
          aphorism.textContent = note.aphorism || '';

          const meta = doc.createElement('p');
          meta.className = 'lp-archive-item-meta';
          meta.textContent = note.microPatch
            ? `微补丁：${note.microPatch}`
            : note.subNote || '';

          item.appendChild(head);
          item.appendChild(aphorism);
          item.appendChild(meta);
          archiveNotesList.appendChild(item);
        }
      }
    }

    if (archiveSeedsList) {
      clearElement(archiveSeedsList);
      if (archivedSeeds.length === 0) {
        const empty = doc.createElement('p');
        empty.className = 'lp-field-hint';
        empty.textContent = '树洞里暂时空空的，放下的旧心愿会安静躺在这里。';
        archiveSeedsList.appendChild(empty);
      } else {
        for (const seed of archivedSeeds) {
          const item = doc.createElement('article');
          item.className = 'lp-archive-item';

          const head = doc.createElement('div');
          head.className = 'lp-archive-item-head';
          const dateSpan = doc.createElement('span');
          dateSpan.textContent = formatEpochAsLocalDate(seed.archivedAt);
          const reasonSpan = doc.createElement('span');
          reasonSpan.textContent = seed.reason || '已诚实放下';
          head.appendChild(dateSpan);
          head.appendChild(reasonSpan);

          const vision = doc.createElement('p');
          vision.className = 'lp-archive-item-meta';
          vision.textContent = seed.vision || '';

          item.appendChild(head);
          item.appendChild(vision);
          archiveSeedsList.appendChild(item);
        }
      }
    }
  }

  function openPruningDialog(mode, note) {
    pruningDialogMode = mode;
    if (pruningShrinkFields) pruningShrinkFields.hidden = mode !== 'shrink';
    if (pruningRescheduleFields) pruningRescheduleFields.hidden = mode !== 'reschedule';

    if (mode === 'shrink' && pruningLeverInput) {
      pruningLeverInput.value =
        note?.shrinkSuggestion || appState.seedProfile?.dailyLever || '';
      pruningLeverInput.removeAttribute('aria-invalid');
    } else if (mode === 'reschedule') {
      if (pruningNudgeInput) {
        pruningNudgeInput.value = appState.userSettings?.firstNudgeTime || '09:00';
      }
      if (pruningCooldownInput) {
        pruningCooldownInput.value = String(appState.userSettings?.cooldownMinutes ?? 150);
      }
    }

    pruningDialog?.showModal?.();
  }

  async function finalizeSettingsSave(settingsPatch, permissionPromise) {
    if (permissionPromise) {
      try {
        const granted = await permissionPromise;
        if (!granted) {
          const deniedMsg = '未获得该域名访问权限，暂未保存 BYOK 配置';
          if (settingsStatusMsg) settingsStatusMsg.textContent = deniedMsg;
          announce(deniedMsg);
          return;
        }
      } catch {
        const errMsg = '请求域名权限失败，请确认接口地址后重试';
        if (settingsStatusMsg) settingsStatusMsg.textContent = errMsg;
        announce(errMsg);
        return;
      }
    }

    await updateUserSettings(settingsPatch, storageOpts());
    await refreshState();
    await notifyServiceWorker({ type: 'LP_SYNC_ALARMS' }, globalScope.chrome);

    if (appState.userSettings?.aiProvider !== 'chrome-builtin' && warmedBaseSession) {
      try {
        await warmedBaseSession.destroy?.();
      } catch {
        // ignore cleanup error
      }
      warmedBaseSession = null;
    }

    settingsDialog?.close?.();
    renderCheckinView();
    announce('设置已保存');
  }

  function bindImeSafeEnter(inputEl, onEnterSubmit) {
    if (!inputEl) return;
    inputEl.addEventListener('keydown', (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        onEnterSubmit();
      }
    });
  }

  // ---------------- Event Bindings ----------------

  // Clear aria-invalid interactively on onboarding inputs
  for (const fieldEl of [visionInput, leverInput, antiVisionInput]) {
    fieldEl?.addEventListener('input', () => {
      if (fieldEl.value.trim()) {
        fieldEl.removeAttribute('aria-invalid');
      }
    });
  }

  bindImeSafeEnter(visionInput, () => onboardingForm?.requestSubmit?.());
  bindImeSafeEnter(leverInput, () => onboardingForm?.requestSubmit?.());
  bindImeSafeEnter(antiVisionInput, () => onboardingForm?.requestSubmit?.());

  onboardingForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const vision = visionInput?.value.trim() || '';
    const dailyLever = leverInput?.value.trim() || '';
    const antiVision = antiVisionInput?.value.trim() || '';

    const validations = [
      { el: visionInput, ok: Boolean(vision), msg: '请先写一句你想推进的心愿' },
      { el: leverInput, ok: Boolean(dailyLever), msg: '请填写每天 5 分钟就能碰一下的最小动作' },
      { el: antiVisionInput, ok: Boolean(antiVision), msg: '请选择或填写最容易拉回原地的老套路' },
    ];

    let firstInvalid = null;
    for (const v of validations) {
      if (!v.ok) {
        v.el?.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = v;
      } else {
        v.el?.removeAttribute('aria-invalid');
      }
    }

    if (firstInvalid) {
      announce(firstInvalid.msg);
      firstInvalid.el?.focus?.();
      return;
    }

    if (onboardingSubmitBtn) onboardingSubmitBtn.disabled = true;
    try {
      const seedInput = {
        vision,
        dailyLever,
        antiVision,
        voicePack: selectedOnboardingPackId || 'desk-buddy',
        difficultyMode: 'mirror',
      };

      if (replantContext?.mode === 'pruning') {
        await applyPruningAction(
          {
            date: replantContext.date,
            action: 'replant',
            newSeedInput: { ...seedInput, archiveReason: '已诚实放下' },
          },
          storageOpts()
        );
      } else if (replantContext?.mode === 'settings') {
        await saveSeedProfile(
          { ...seedInput, archiveReason: '主动重启新种子' },
          storageOpts()
        );
      } else {
        await saveSeedProfile(seedInput, storageOpts());
      }

      replantContext = null;
      await refreshState();
      await notifyServiceWorker({ type: 'LP_SYNC_ALARMS' }, globalScope.chrome);

      renderCheckinView();
      triggerSpriteMood(checkinSpriteEl, 'progress', 460);
      await switchView(VIEW_IDS.CHECKIN);
      announce('心愿种子已埋进土里');
    } finally {
      if (onboardingSubmitBtn) onboardingSubmitBtn.disabled = false;
    }
  });

  onboardingCancelBtn?.addEventListener('click', () => {
    const fromPruning = replantContext?.mode === 'pruning';
    replantContext = null;
    if (fromPruning && activeNoteDate && appState.dailyNotes?.[activeNoteDate]) {
      renderPatchNoteContent(appState.dailyNotes[activeNoteDate]);
      void switchView(VIEW_IDS.PATCH_NOTE);
    } else {
      renderCheckinView();
      void switchView(VIEW_IDS.CHECKIN);
    }
  });

  // Yesterday micro-patch non-blocking checkbox
  yesterdayPatchCheckbox?.addEventListener('change', async () => {
    await acknowledgeYesterdayPatch(yesterdayPatchCheckbox.checked, storageOpts());
    await refreshState();
  });

  // Check-in note counter + IME-safe Enter submit
  checkinNoteInput?.addEventListener('input', () => {
    if (checkinNoteCounter) {
      checkinNoteCounter.textContent = `${checkinNoteInput.value.length}/140`;
    }
  });
  bindImeSafeEnter(checkinNoteInput, () => checkinForm?.requestSubmit?.());
  bindImeSafeEnter(bonusNoteInput, () => bonusLogForm?.requestSubmit?.());

  // Primary Check-in submit
  checkinForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const checkedRadio = stateCapsulesEl?.querySelector('input[name="state"]:checked');
    const state = checkedRadio?.value || '';
    if (!state) {
      stateCapsulesEl?.setAttribute('aria-invalid', 'true');
      announce('请先选一枚最贴近此刻的状态胶囊');
      return;
    }
    stateCapsulesEl?.removeAttribute('aria-invalid');

    const note = checkinNoteInput?.value || '';
    const yesterdayPatchAck = Boolean(yesterdayPatchCheckbox?.checked);

    if (checkinSubmitBtn) checkinSubmitBtn.disabled = true;
    try {
      const result = await recordCheckIn(
        { state, note, isBonusLog: false, yesterdayPatchAck },
        storageOpts()
      );
      await refreshState();

      const voicePack = getActiveVoicePack();
      triggerSpriteMood(checkinSpriteEl, state, 460);
      showEchoForState(state, voicePack);

      if (checkinNoteInput) checkinNoteInput.value = '';
      if (checkinNoteCounter) checkinNoteCounter.textContent = '0/140';
      if (checkedRadio) checkedRadio.checked = false;

      if (result.todayPrimaryCount === 2) {
        void maybeWarmUpChromeAI();
      }

      if (result.unlockedDailyNote) {
        if (!appState.todayNote) {
          await ensureTodayNoteGenerated();
        } else if (
          appState.todayNote.openedAt == null &&
          appState.userSettings?.aiProvider !== 'off'
        ) {
          await ensureTodayNoteGenerated();
        }
      }

      await notifyServiceWorker({ type: 'LP_SYNC_ALARMS' }, globalScope.chrome);
      renderCheckinView();
      announce(
        result.unlockedDailyNote
          ? '已完成今日第 3 瓢水，折角心愿签已结出'
          : `已记录今日第 ${result.todayPrimaryCount} 瓢水`
      );
    } finally {
      if (checkinSubmitBtn) checkinSubmitBtn.disabled = false;
    }
  });

  // Cooldown bonus log submit
  bonusLogForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const state = bonusStateSelect?.value || 'drift';
    const note = bonusNoteInput?.value || '';

    await recordCheckIn(
      {
        state,
        note,
        isBonusLog: true,
        yesterdayPatchAck: Boolean(yesterdayPatchCheckbox?.checked),
      },
      storageOpts()
    );
    await refreshState();

    const voicePack = getActiveVoicePack();
    triggerSpriteMood(checkinSpriteEl, state, 460);
    showEchoForState(state, voicePack);

    if (bonusNoteInput) bonusNoteInput.value = '';
    if (bonusDetails) bonusDetails.open = false;
    renderCheckinView();
    announce('已记入今日记忆流');
  });

  // Open today's folded seal
  openPatchSealBtn?.addEventListener('click', () => {
    void openPatchNoteInView(appState.todayNote, { morphSeal: true });
  });

  // Patch-note back button
  patchBackBtn?.addEventListener('click', () => {
    const isToday = activeNoteDate && activeNoteDate === getLocalToday(nowFn());
    renderCheckinView();
    const canMorphBack = Boolean(isToday && openPatchSealBtn && !openPatchSealBtn.hidden);
    void switchView(VIEW_IDS.CHECKIN, { morphSeal: canMorphBack });
  });

  // Normal patch-note decisions
  acceptPatchBtn?.addEventListener('click', async () => {
    if (!activeNoteDate) return;
    const updated = await respondToMicroPatch(activeNoteDate, 'accepted', storageOpts());
    await refreshState();
    if (updated) renderPatchNoteContent(updated);
    renderCheckinView();
    announce('已收下这个明日小约定');
  });

  skipPatchBtn?.addEventListener('click', async () => {
    if (!activeNoteDate) return;
    const updated = await respondToMicroPatch(activeNoteDate, 'skipped', storageOpts());
    await refreshState();
    if (updated) renderPatchNoteContent(updated);
    renderCheckinView();
    announce('已选择明天随缘');
  });

  // Pruning note 3+1 repair actions
  pruneShrinkBtn?.addEventListener('click', () => {
    const note = activeNoteDate ? appState.dailyNotes?.[activeNoteDate] : appState.todayNote;
    openPruningDialog('shrink', note);
  });

  pruneRescheduleBtn?.addEventListener('click', () => {
    const note = activeNoteDate ? appState.dailyNotes?.[activeNoteDate] : appState.todayNote;
    openPruningDialog('reschedule', note);
  });

  pruneReplantBtn?.addEventListener('click', () => {
    replantContext = {
      mode: 'pruning',
      date: activeNoteDate || getLocalToday(nowFn()),
    };
    if (visionInput) {
      visionInput.value = '';
      visionInput.removeAttribute('aria-invalid');
    }
    if (leverInput) {
      leverInput.value = '';
      leverInput.removeAttribute('aria-invalid');
    }
    if (antiVisionInput) {
      antiVisionInput.value = '';
      antiVisionInput.removeAttribute('aria-invalid');
    }
    renderOnboardingControls();
    void switchView(VIEW_IDS.ONBOARDING);
  });

  pruneDismissBtn?.addEventListener('click', async () => {
    const targetDate = activeNoteDate || getLocalToday(nowFn());
    const result = await applyPruningAction(
      { date: targetDate, action: 'dismissed' },
      storageOpts()
    );
    await refreshState();
    if (result.dailyNote) renderPatchNoteContent(result.dailyNote);
    announce('已先保持原样，未来 5 天内不再打扰');
  });

  pruningForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const targetDate = activeNoteDate || getLocalToday(nowFn());

    if (pruningDialogMode === 'shrink') {
      const nextLever = pruningLeverInput?.value.trim() || '';
      if (!nextLever) {
        pruningLeverInput?.setAttribute('aria-invalid', 'true');
        pruningLeverInput?.focus?.();
        return;
      }
      pruningLeverInput?.removeAttribute('aria-invalid');
      const result = await applyPruningAction(
        { date: targetDate, action: 'shrink', newDailyLever: nextLever },
        storageOpts()
      );
      await refreshState();
      pruningDialog?.close?.();
      if (result.dailyNote) renderPatchNoteContent(result.dailyNote);
      renderCheckinView();
      announce('已把每日最小动作剪轻');
      return;
    }

    if (pruningDialogMode === 'reschedule') {
      const nextNudge = pruningNudgeInput?.value.trim() ?? '';
      const nextCooldown = Number(pruningCooldownInput?.value || 150);
      const result = await applyPruningAction(
        {
          date: targetDate,
          action: 'reschedule',
          newFirstNudgeTime: nextNudge,
          newCooldownMinutes: nextCooldown,
        },
        storageOpts()
      );
      await refreshState();
      await notifyServiceWorker({ type: 'LP_SYNC_ALARMS' }, globalScope.chrome);
      pruningDialog?.close?.();
      if (result.dailyNote) renderPatchNoteContent(result.dailyNote);
      announce('已调整提醒时段与冷却节奏');
    }
  });

  // Dialog hydration triggers
  openSettingsBtn?.addEventListener('click', () => {
    hydrateSettingsDialog();
  });

  openArchiveBtn?.addEventListener('click', () => {
    hydrateArchiveDialog();
  });

  settingClearNudgeBtn?.addEventListener('click', () => {
    if (settingFirstNudge) settingFirstNudge.value = '';
  });

  settingAiProvider?.addEventListener('change', () => {
    void refreshChromeAiUi();
    const nextProvider = settingAiProvider?.value || 'off';
    const revealedBox =
      nextProvider === 'openai-compatible'
        ? settingsByokBox
        : nextProvider === 'chrome-builtin'
          ? settingsChromeAiBox
          : null;
    revealedBox?.scrollIntoView?.({ block: 'nearest' });
  });

  // User-gesture Chrome AI download (no await before LanguageModel.create via downloadChromeAIModel)
  chromeAiDownloadBtn?.addEventListener('click', () => {
    if (chromeAiProgress) {
      chromeAiProgress.hidden = false;
      chromeAiProgress.value = 0;
    }
    if (chromeAiDownloadBtn) chromeAiDownloadBtn.disabled = true;
    if (chromeAiStatusText) chromeAiStatusText.textContent = '正在启动本地模型下载…';

    downloadChromeAIModel({
      globalScope,
      onProgress(ratio) {
        if (chromeAiProgress) chromeAiProgress.value = ratio;
        if (chromeAiStatusText) {
          chromeAiStatusText.textContent = `本地模型下载中：${Math.round(ratio * 100)}%`;
        }
      },
    })
      .then(async (session) => {
        try {
          await session?.destroy?.();
        } catch {
          // ignore cleanup
        }
        if (chromeAiProgress) chromeAiProgress.hidden = true;
        if (chromeAiDownloadBtn) chromeAiDownloadBtn.hidden = true;
        if (chromeAiStatusText) chromeAiStatusText.textContent = 'Chrome 内置本地模型下载完成，已就绪';
        announce('Chrome 内置本地模型已就绪');
      })
      .catch(() => {
        if (chromeAiDownloadBtn) chromeAiDownloadBtn.disabled = false;
        if (chromeAiStatusText) {
          chromeAiStatusText.textContent = '下载未完成，稍后可重试，期间仍可使用本地精品词包。';
        }
      });
  });

  // Settings Save with BYOK optional_host_permissions Iron Rule:
  // ZERO await statements inside this handler before calling chrome.permissions.request(...)!
  settingsForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const aiProvider = settingAiProvider?.value || 'off';
    const firstNudgeTime = settingFirstNudge?.value.trim() || '';
    const cooldownRaw = Number(settingCooldown?.value || 150);
    const cooldownMinutes = Number.isFinite(cooldownRaw)
      ? Math.min(180, Math.max(120, cooldownRaw))
      : 150;
    const enableJitter = Boolean(settingJitter?.checked);
    const enableNotifications = Boolean(settingNotifications?.checked);

    const endpoint = settingByokEndpoint?.value.trim() || '';
    const model = settingByokModel?.value.trim() || '';
    const apiKey = settingByokApiKey?.value.trim() || '';

    let permissionPromise = null;
    if (aiProvider === 'openai-compatible') {
      let parsedUrl;
      try {
        parsedUrl = new URL(endpoint);
      } catch {
        settingByokEndpoint?.setAttribute('aria-invalid', 'true');
        settingByokEndpoint?.focus?.();
        if (settingsStatusMsg) settingsStatusMsg.textContent = '请填写合法的 HTTPS 接口地址';
        announce('请填写合法的 HTTPS 接口地址');
        return;
      }

      const isLocalhost =
        parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
      if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && isLocalhost)) {
        settingByokEndpoint?.setAttribute('aria-invalid', 'true');
        settingByokEndpoint?.focus?.();
        if (settingsStatusMsg) settingsStatusMsg.textContent = 'BYOK 接口必须使用 HTTPS 协议';
        announce('BYOK 接口必须使用 HTTPS 协议');
        return;
      }

      if (!model || !apiKey) {
        if (settingsStatusMsg) settingsStatusMsg.textContent = '请填写模型名称与 API Key';
        announce('请填写模型名称与 API Key');
        return;
      }

      settingByokEndpoint?.removeAttribute('aria-invalid');
      if (!isLocalhost && typeof chrome !== 'undefined' && typeof chrome?.permissions?.request === 'function') {
        const originPattern = `${parsedUrl.origin}/*`;
        permissionPromise = chrome.permissions.request({ origins: [originPattern] });
      }
    }

    const settingsPatch = {
      firstNudgeTime,
      cooldownMinutes,
      enableJitter,
      enableNotifications,
      aiProvider,
      llmConfig: { endpoint, model, apiKey },
    };

    void finalizeSettingsSave(settingsPatch, permissionPromise);
  });

  settingsExportBtn?.addEventListener('click', async () => {
    const jsonText = await exportAllDataJson(storageOpts());
    const today = getLocalToday(nowFn());

    if (
      typeof globalScope.Blob === 'function' &&
      typeof globalScope.URL?.createObjectURL === 'function'
    ) {
      const blob = new globalScope.Blob([jsonText], { type: 'application/json' });
      const url = globalScope.URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url;
      a.download = `lifepatch-backup-${today}.json`;
      doc.body?.appendChild?.(a);
      a.click?.();
      a.remove?.();
      globalScope.URL.revokeObjectURL?.(url);
    }

    if (settingsStatusMsg) {
      settingsStatusMsg.textContent = '已生成脱敏 JSON 备份（API Key 已隐藏）';
    }
    announce('已导出 JSON 备份');
  });

  settingsReplantBtn?.addEventListener('click', () => {
    settingsDialog?.close?.();
    replantContext = { mode: 'settings' };
    if (visionInput) {
      visionInput.value = '';
      visionInput.removeAttribute('aria-invalid');
    }
    if (leverInput) {
      leverInput.value = '';
      leverInput.removeAttribute('aria-invalid');
    }
    if (antiVisionInput) {
      antiVisionInput.value = '';
      antiVisionInput.removeAttribute('aria-invalid');
    }
    renderOnboardingControls();
    void switchView(VIEW_IDS.ONBOARDING);
  });

  // Initial view routing
  if (!appState.seedProfile) {
    renderOnboardingControls();
    await switchView(VIEW_IDS.ONBOARDING);
  } else {
    renderCheckinView();
    await switchView(VIEW_IDS.CHECKIN);
    if (appState.todayPrimaryLogs.length === 2 && !appState.todayNote) {
      void maybeWarmUpChromeAI();
    }
  }

  return {
    getState: () => appState,
    switchView,
    refreshState,
    renderCheckinView,
    destroy() {
      stopCooldownTicker();
      try {
        warmedBaseSession?.destroy?.();
      } catch {
        // ignore cleanup error
      }
      warmedBaseSession = null;
    },
  };
}

// Auto-boot only inside real Popup HTML document (skipped when imported in Node.js unit tests)
if (
  typeof globalThis.document !== 'undefined' &&
  typeof globalThis.document.getElementById === 'function' &&
  globalThis.document.getElementById('view-onboarding')
) {
  initPopupApp().catch(() => {});
}
