import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { UI_COPY } from '../data/locales/ui.js';
import { DESK_BUDDY_PACK, DESK_BUDDY_PACK_EN } from '../data/voice-packs/index.js';
import {
  createMemoryStorageArea,
  reconcileDayRollover,
  recordCheckIn,
  saveDailyNote,
  saveSeedProfile,
  updateUserSettings,
} from '../engine/storage.js';
import { initPopupApp, installDialogClosedByFallback } from '../popup/popup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const VOID_TAGS = new Set([
  'meta',
  'link',
  'input',
  'hr',
  'br',
  'img',
  'area',
  'base',
  'col',
  'embed',
  'param',
  'source',
  'track',
  'wbr',
]);

function parseAttrs(raw) {
  const attrs = new Map();
  const re = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(raw)) !== null) {
    attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function createClassList(el) {
  const classes = new Set();
  const syncAttr = () => {
    const joined = [...classes].join(' ');
    if (joined) el._attrs.set('class', joined);
    else el._attrs.delete('class');
  };
  return {
    add(...tokens) {
      for (const t of tokens) {
        for (const part of String(t).split(/\s+/).filter(Boolean)) classes.add(part);
      }
      syncAttr();
    },
    remove(...tokens) {
      for (const t of tokens) classes.delete(t);
      syncAttr();
    },
    toggle(token, force) {
      if (force === true) classes.add(token);
      else if (force === false) classes.delete(token);
      else if (classes.has(token)) classes.delete(token);
      else classes.add(token);
      syncAttr();
      return classes.has(token);
    },
    contains(token) {
      return classes.has(token);
    },
    _load(rawClass) {
      classes.clear();
      for (const part of String(rawClass || '').split(/\s+/).filter(Boolean)) {
        classes.add(part);
      }
    },
  };
}

function createDomElement(tagName, namespaceURI, ownerDocument) {
  const attrs = new Map();
  const children = [];
  const listeners = new Map();
  let text = '';
  let value = '';
  let checked = false;
  let disabled = false;
  let open = false;
  let hidden = false;

  const el = {
    tagName: tagName.toUpperCase(),
    namespaceURI,
    ownerDocument,
    children,
    _attrs: attrs,
    style: {},
    parentNode: null,
    get firstChild() {
      return children[0] || null;
    },
    get id() {
      return attrs.get('id') || '';
    },
    set id(val) {
      el.setAttribute('id', val);
    },
    get className() {
      return attrs.get('class') || '';
    },
    set className(val) {
      el.setAttribute('class', val);
    },
    get type() {
      return attrs.get('type') || '';
    },
    set type(val) {
      el.setAttribute('type', val);
    },
    get name() {
      return attrs.get('name') || '';
    },
    set name(val) {
      el.setAttribute('name', val);
    },
    get value() {
      if (el.tagName === 'SELECT' && !value && children.length > 0) {
        const selected = children.find((c) => c.selected) || children[0];
        return selected?.value ?? '';
      }
      return value;
    },
    set value(val) {
      value = String(val ?? '');
      if (el.tagName === 'SELECT') {
        for (const opt of children) {
          opt.selected = opt.value === value;
        }
      }
    },
    get checked() {
      return checked;
    },
    set checked(val) {
      checked = Boolean(val);
      if (checked && el.type === 'radio' && el.name && ownerDocument?.body) {
        for (const other of ownerDocument.body.querySelectorAll(`input[name="${el.name}"]`)) {
          if (other !== el) other._setCheckedRaw(false);
        }
      }
    },
    _setCheckedRaw(val) {
      checked = Boolean(val);
    },
    get disabled() {
      return disabled;
    },
    set disabled(val) {
      disabled = Boolean(val);
    },
    get open() {
      return open;
    },
    set open(val) {
      open = Boolean(val);
      if (open) attrs.set('open', '');
      else attrs.delete('open');
    },
    get hidden() {
      return hidden;
    },
    set hidden(val) {
      hidden = Boolean(val);
      if (hidden) attrs.set('hidden', '');
      else attrs.delete('hidden');
    },
    get textContent() {
      if (children.length === 0) return text;
      return text + children.map((c) => c.textContent).join('');
    },
    set textContent(val) {
      children.length = 0;
      text = String(val ?? '');
    },
    setAttribute(k, v) {
      const key = String(k).toLowerCase();
      const val = String(v ?? '');
      attrs.set(key, val);
      if (key === 'class') el.classList._load(val);
      else if (key === 'value') value = val;
      else if (key === 'hidden') hidden = true;
      else if (key === 'checked') checked = true;
      else if (key === 'disabled') disabled = true;
      else if (key === 'open') open = true;
    },
    getAttribute(k) {
      const key = String(k).toLowerCase();
      return attrs.has(key) ? attrs.get(key) : null;
    },
    hasAttribute(k) {
      return attrs.has(String(k).toLowerCase());
    },
    removeAttribute(k) {
      const key = String(k).toLowerCase();
      attrs.delete(key);
      if (key === 'hidden') hidden = false;
      else if (key === 'disabled') disabled = false;
      else if (key === 'open') open = false;
    },
    appendChild(child) {
      child.parentNode = el;
      children.push(child);
      return child;
    },
    insertBefore(newChild, refChild) {
      newChild.parentNode = el;
      const idx = refChild ? children.indexOf(refChild) : -1;
      if (idx === -1) children.push(newChild);
      else children.splice(idx, 0, newChild);
      return newChild;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx !== -1) {
        children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      el.parentNode?.removeChild(el);
    },
    replaceChildren(...nodes) {
      children.length = 0;
      text = '';
      for (const n of nodes) el.appendChild(n);
    },
    addEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, capture });
    },
    removeEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter((i) => i.fn !== fn || i.capture !== capture));
    },
    dispatchEvent(event) {
      const evt = {
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        target: el,
        currentTarget: el,
        ...event,
      };
      for (const item of listeners.get(evt.type) || []) {
        item.fn(evt);
      }
      return !evt.defaultPrevented;
    },
    click() {
      el.dispatchEvent({ type: 'click', target: el });
    },
    focus() {
      ownerDocument.activeElement = el;
    },
    requestSubmit() {
      if (el.tagName === 'FORM') {
        el.dispatchEvent({ type: 'submit', target: el });
      }
    },
    showModal() {
      el.open = true;
    },
    close() {
      el.open = false;
    },
    getBoundingClientRect() {
      return { left: 10, top: 10, right: 300, bottom: 400, width: 290, height: 390 };
    },
    querySelectorAll(selector) {
      const results = [];
      const visit = (node) => {
        for (const child of node.children) {
          if (matchesSelector(child, selector)) results.push(child);
          visit(child);
        }
      };
      visit(el);
      return results;
    },
    querySelector(selector) {
      return el.querySelectorAll(selector)[0] || null;
    },
  };

  el.classList = createClassList(el);
  return el;
}

function matchesSelector(node, selector) {
  const s = selector.trim();
  if (s === '.lp-chip') return node.classList.contains('lp-chip');
  if (s === '.lp-water-dot') return node.classList.contains('lp-water-dot');
  if (s === '.lp-fruit-dot') return node.classList.contains('lp-fruit-dot');
  if (s === 'dialog[closedby="any"]') {
    return node.tagName === 'DIALOG' && node.getAttribute('closedby') === 'any';
  }
  if (s === '[commandfor]') return node.hasAttribute('commandfor');
  if (s === 'input[name="state"]:checked') {
    return node.tagName === 'INPUT' && node.getAttribute('name') === 'state' && node.checked;
  }
  const radioNameMatch = s.match(/^input\[name="([^"]+)"\]$/);
  if (radioNameMatch) {
    return node.tagName === 'INPUT' && node.getAttribute('name') === radioNameMatch[1];
  }
  const attrValMatch = s.match(/^\[([a-zA-Z0-9-]+)="([^"]*)"\]$/);
  if (attrValMatch) {
    return node.getAttribute(attrValMatch[1]) === attrValMatch[2];
  }
  const attrMatch = s.match(/^\[([a-zA-Z0-9-]+)\]$/);
  if (attrMatch) {
    return node.hasAttribute(attrMatch[1]);
  }
  return false;
}

function appendParsedHtmlFragment(container, fragmentHtml, doc) {
  const cleanHtml = String(fragmentHtml || '').replace(/<!--[\s\S]*?-->/g, '');
  const stack = [container];
  const tokenRe = /<(\/?)([a-zA-Z0-9-]+)([^>]*)>|([^<]+)/g;
  let tok;
  while ((tok = tokenRe.exec(cleanHtml)) !== null) {
    if (tok[4] !== undefined) {
      const txt = tok[4].trim();
      if (txt && stack[stack.length - 1]) {
        stack[stack.length - 1].textContent += tok[4].replace(/\s+/g, ' ').trim();
      }
      continue;
    }
    const isClosing = tok[1] === '/';
    const tag = tok[2].toLowerCase();
    const attrStr = tok[3] || '';
    if (isClosing) {
      if (stack.length > 1 && stack[stack.length - 1].tagName.toLowerCase() === tag) {
        stack.pop();
      }
      continue;
    }
    const el = doc.createElement(tag);
    for (const [k, v] of parseAttrs(attrStr).entries()) {
      el.setAttribute(k, v);
    }
    stack[stack.length - 1].appendChild(el);
    if (!VOID_TAGS.has(tag) && !attrStr.trim().endsWith('/')) {
      stack.push(el);
    }
  }
}

function buildStubDocumentFromHtml(htmlString, { supportViewTransition = true } = {}) {
  const docListeners = new Map();
  let viewTransitionCalls = 0;

  const doc = {
    activeElement: null,
    documentElement: null,
    head: null,
    body: null,
    createElement(tag) {
      return createDomElement(tag, 'http://www.w3.org/1999/xhtml', doc);
    },
    createElementNS(ns, tag) {
      return createDomElement(tag, ns, doc);
    },
    addEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push({ fn, capture });
    },
    removeEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = docListeners.get(type) || [];
      docListeners.set(type, list.filter((i) => i.fn !== fn || i.capture !== capture));
    },
    getElementById(id) {
      const visit = (node) => {
        if (!node) return null;
        if (node.id === id) return node;
        for (const child of node.children) {
          const hit = visit(child);
          if (hit) return hit;
        }
        return null;
      };
      return visit(doc.documentElement || doc.body);
    },
    querySelectorAll(selector) {
      const root = doc.documentElement || doc.body;
      return root ? root.querySelectorAll(selector) : [];
    },
    querySelector(selector) {
      const root = doc.documentElement || doc.body;
      return root ? root.querySelector(selector) : null;
    },
  };

  if (supportViewTransition) {
    doc.startViewTransition = (cb) => {
      viewTransitionCalls += 1;
      cb();
      return { finished: Promise.resolve() };
    };
  }
  doc.getViewTransitionCalls = () => viewTransitionCalls;

  const rootHtml = doc.createElement('html');
  const htmlOpenMatch = htmlString.match(/<html\b([^>]*)>/i);
  if (htmlOpenMatch) {
    for (const [k, v] of parseAttrs(htmlOpenMatch[1]).entries()) {
      rootHtml.setAttribute(k, v);
      if (k === 'lang') rootHtml.lang = v;
    }
  }
  doc.documentElement = rootHtml;

  const headMatch = htmlString.match(/<head\b([^>]*)>([\s\S]*?)<\/head>/i);
  if (headMatch) {
    const rootHead = doc.createElement('head');
    for (const [k, v] of parseAttrs(headMatch[1]).entries()) {
      rootHead.setAttribute(k, v);
    }
    appendParsedHtmlFragment(rootHead, headMatch[2], doc);
    rootHtml.appendChild(rootHead);
    doc.head = rootHead;
  }

  const bodyMatch = htmlString.match(/<body\b([^>]*)>([\s\S]*?)<\/body>/i);
  const rootBody = doc.createElement('body');
  if (bodyMatch) {
    for (const [k, v] of parseAttrs(bodyMatch[1]).entries()) {
      rootBody.setAttribute(k, v);
    }
  }
  appendParsedHtmlFragment(rootBody, bodyMatch ? bodyMatch[2] : htmlString, doc);
  rootHtml.appendChild(rootBody);
  doc.body = rootBody;

  return doc;
}

const POPUP_HTML = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
const POPUP_JS = fs.readFileSync(path.join(ROOT, 'popup/popup.js'), 'utf8');

test('popup/popup.html & popup/popup.js satisfy MV3, CSP, color-scheme, and static invariants', () => {
  const charsetIdx = POPUP_HTML.indexOf('<meta charset="utf-8">');
  const colorSchemeIdx = POPUP_HTML.indexOf('<meta name="color-scheme" content="light dark">');
  const stylesheetIdx = POPUP_HTML.indexOf('<link rel="stylesheet" href="./popup.css">');
  assert.ok(charsetIdx !== -1);
  assert.ok(colorSchemeIdx > charsetIdx);
  assert.ok(colorSchemeIdx < stylesheetIdx);

  // Zero inline scripts or on*= attributes
  const scriptMatches = [...POPUP_HTML.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scriptMatches.length, 1);
  assert.match(scriptMatches[0][1], /type="module"/);
  assert.match(scriptMatches[0][1], /src="\.\/popup\.js"/);
  assert.equal(scriptMatches[0][2].trim(), '');
  assert.doesNotMatch(POPUP_HTML, /\son[a-z]+\s*=/i);

  // Required views & tabindex="-1" headings & dialogs
  for (const id of ['view-onboarding', 'view-checkin', 'view-patch-note', 'lp-announcer']) {
    assert.ok(POPUP_HTML.includes(`id="${id}"`), `Missing #${id}`);
  }
  for (const hId of ['onboarding-heading', 'checkin-heading', 'patch-aphorism-heading']) {
    assert.match(POPUP_HTML, new RegExp(`id="${hId}"[^>]*tabindex="-1"|tabindex="-1"[^>]*id="${hId}"`));
  }
  for (const dId of ['settings-dialog', 'archive-dialog', 'pruning-dialog']) {
    assert.match(POPUP_HTML, new RegExp(`<dialog[^>]*id="${dId}"[^>]*closedby="any"`));
  }

  // JS invariants
  assert.equal(POPUP_JS.includes('.innerHTML'), false);
  assert.equal(POPUP_JS.includes('toISOString().split'), false);
  assert.ok(POPUP_JS.includes('isComposing'));
  assert.ok(POPUP_JS.includes('keyCode === 229'));
});

test('Onboarding flow: voicePack preview slots, validation, preset fill, and seed planting', async () => {
  const doc = buildStubDocumentFromHtml(POPUP_HTML);
  const storageArea = createMemoryStorageArea();
  const sentMessages = [];
  const fakeChrome = {
    runtime: {
      async sendMessage(msg) {
        sentMessages.push(msg);
        return { ok: true };
      },
    },
  };

  let nowMs = Date.parse('2026-05-01T09:10:00+08:00');
  const app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => nowMs,
    globalScope: { chrome: fakeChrome, navigator: { language: 'zh-CN' } },
  });

  try {
    assert.equal(doc.getElementById('view-onboarding').hidden, false);
    assert.equal(doc.getElementById('view-checkin').hidden, true);
    assert.equal(doc.activeElement, doc.getElementById('onboarding-heading'));

    // Disabled preview voice pack button shows gentle hint without switching
    const disabledPackBtn = doc.getElementById('voice-pack-list').children[1];
    assert.equal(disabledPackBtn.getAttribute('aria-disabled'), 'true');
    disabledPackBtn.click();
    assert.match(doc.getElementById('lp-announcer').textContent, /办公桌搭子/);

    // Empty submit sets aria-invalid & announces
    doc.getElementById('onboarding-form').requestSubmit();
    assert.equal(doc.getElementById('onboarding-vision').getAttribute('aria-invalid'), 'true');
    assert.ok(doc.getElementById('lp-announcer').textContent.length > 0);

    // Click preset chips to populate vision, lever, antiVision
    const firstVisionChip = doc.getElementById('vision-presets').querySelectorAll('.lp-chip')[0];
    firstVisionChip.click();
    assert.ok(doc.getElementById('onboarding-vision').value.length > 0);
    assert.ok(doc.getElementById('onboarding-lever').value.length > 0);

    const firstAntiChip = doc.getElementById('anti-vision-presets').querySelectorAll('.lp-chip')[0];
    firstAntiChip.click();
    assert.ok(doc.getElementById('onboarding-antivision').value.length > 0);

    doc.getElementById('onboarding-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 20));

    assert.equal(doc.getElementById('view-onboarding').hidden, true);
    assert.equal(doc.getElementById('view-checkin').hidden, false);
    assert.equal(doc.activeElement, doc.getElementById('checkin-heading'));
    assert.ok(sentMessages.some((m) => m.type === 'LP_SYNC_ALARMS'));
    assert.ok(app.getState().seedProfile?.vision);
  } finally {
    app.destroy();
  }
});

test('Check-in -> IME guard -> Cooldown + Bonus Log -> Primary #3 -> Morph Seal -> Patch Note -> Next-day rollover', async () => {
  const storageArea = createMemoryStorageArea();
  const baseTime = Date.parse('2026-05-01T09:00:00+08:00');
  await saveSeedProfile(
    {
      vision: '完成开源小原型',
      dailyLever: '打开编辑器写 5 行',
      antiVision: '一遇到模糊处就切去刷屏',
    },
    { storageArea, now: baseTime }
  );

  let currentNowMs = baseTime;
  const sentMessages = [];
  const fakeChrome = {
    runtime: {
      async sendMessage(msg) {
        sentMessages.push(msg);
        return { ok: true };
      },
    },
  };

  let doc = buildStubDocumentFromHtml(POPUP_HTML);
  let app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => currentNowMs,
    globalScope: { chrome: fakeChrome, navigator: { language: 'zh-CN' } },
  });

  try {
    // CJK IME composition Enter must NOT submit check-in
    const noteInput = doc.getElementById('checkin-note-input');
    const progressRadio = doc
      .getElementById('state-capsules')
      .querySelectorAll('input[name="state"]')[0];
    progressRadio.checked = true;
    noteInput.value = '正在选字';
    noteInput.dispatchEvent({
      type: 'keydown',
      key: 'Enter',
      isComposing: true,
      keyCode: 229,
    });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(app.getState().todayPrimaryLogs.length, 0);

    // Primary #1 -> enters cooldown + shows echo
    doc.getElementById('checkin-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(app.getState().todayPrimaryLogs.length, 1);
    assert.equal(doc.getElementById('echo-box').hidden, false);
    assert.equal(doc.getElementById('checkin-form').hidden, true);
    assert.equal(doc.getElementById('cooldown-panel').hidden, false);
    assert.ok(doc.getElementById('cooldown-timer-text').textContent.includes('再过'));

    // Bonus log inside cooldown does not increment primary count
    doc.getElementById('bonus-note-input').value = '冷却期记一个灵感';
    doc.getElementById('bonus-log-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(app.getState().todayPrimaryLogs.length, 1);
    assert.equal(app.getState().todayAllLogs.length, 2);

    // Advance 3 hours -> Primary #2
    currentNowMs += 3 * 3600_000;
    app.renderCheckinView();
    assert.equal(doc.getElementById('checkin-form').hidden, false);
    doc.getElementById('state-capsules').querySelectorAll('input[name="state"]')[0].checked = true;
    doc.getElementById('checkin-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(app.getState().todayPrimaryLogs.length, 2);

    // Advance 3 hours -> Primary #3 -> unlocks folded seal
    currentNowMs += 3 * 3600_000;
    app.renderCheckinView();
    doc.getElementById('state-capsules').querySelectorAll('input[name="state"]')[0].checked = true;
    doc.getElementById('checkin-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(app.getState().todayPrimaryLogs.length, 3);
    assert.equal(doc.getElementById('open-patch-seal-btn').hidden, false);

    // Open folded seal -> View Transition + focus routing + LP_NOTE_OPENED
    doc.getElementById('open-patch-seal-btn').click();
    await new Promise((r) => setTimeout(r, 30));

    assert.ok(doc.getViewTransitionCalls() >= 1);
    assert.equal(doc.getElementById('view-patch-note').hidden, false);
    assert.equal(doc.activeElement, doc.getElementById('patch-aphorism-heading'));
    assert.ok(doc.getElementById('patch-aphorism-heading').textContent.length > 0);
    assert.ok(sentMessages.some((m) => m.type === 'LP_NOTE_OPENED'));

    // Accept micro-patch
    doc.getElementById('accept-patch-btn').click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(app.getState().todayNote?.patchAccepted, 'accepted');
  } finally {
    app.destroy();
  }

  // Next local day: yesterday's microPatch appears in #yesterday-patch-bar
  const nextDayMs = Date.parse('2026-05-02T09:00:00+08:00');
  doc = buildStubDocumentFromHtml(POPUP_HTML);
  app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => nextDayMs,
    globalScope: { chrome: fakeChrome, navigator: { language: 'zh-CN' } },
  });
  try {
    assert.equal(doc.getElementById('yesterday-patch-bar').hidden, false);
    assert.match(doc.getElementById('yesterday-patch-text').textContent, /昨日留的小补丁/);
  } finally {
    app.destroy();
  }

  // Two days later with missed day -> peaceful moon notice shown (zero guilt)
  const missedDayMs = Date.parse('2026-05-04T09:00:00+08:00');
  doc = buildStubDocumentFromHtml(POPUP_HTML);
  app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => missedDayMs,
    globalScope: { chrome: fakeChrome, navigator: { language: 'zh-CN' } },
  });
  try {
    assert.equal(doc.getElementById('missed-day-banner').hidden, false);
    assert.match(doc.getElementById('missed-day-banner').textContent, /晒了会儿月亮/);
  } finally {
    app.destroy();
  }
});

test('Open popup refreshes the check-in view when the service worker rolls the day over', async () => {
  const storageArea = createMemoryStorageArea();
  // Local-time constructors keep the midnight crossing valid in any machine time zone.
  const day1Ms = new Date(2026, 4, 1, 23, 50).getTime();
  await saveSeedProfile(
    { vision: 'Ship the prototype', dailyLever: 'Write 5 lines', antiVision: 'Doomscrolling' },
    { storageArea, now: day1Ms }
  );
  await recordCheckIn({ state: 'progress' }, { storageArea, now: day1Ms });

  const listeners = new Set();
  const fakeChrome = {
    runtime: { async sendMessage() { return { ok: true }; } },
    storage: {
      onChanged: {
        addListener: (fn) => listeners.add(fn),
        removeListener: (fn) => listeners.delete(fn),
      },
    },
  };

  let currentNowMs = day1Ms;
  const doc = buildStubDocumentFromHtml(POPUP_HTML);
  const app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => currentNowMs,
    globalScope: { chrome: fakeChrome, navigator: { language: 'en-US' } },
  });

  try {
    assert.equal(listeners.size, 1);
    assert.equal(doc.getElementById('cooldown-panel').hidden, false);

    // Simulate the service worker's midnight alarm reconciling storage from another context.
    currentNowMs = new Date(2026, 4, 2, 0, 1).getTime();
    const before = (await storageArea.get('runtimeState')).runtimeState;
    await reconcileDayRollover({ storageArea, now: currentNowMs });
    const after = (await storageArea.get('runtimeState')).runtimeState;
    for (const fn of listeners) {
      fn({ runtimeState: { oldValue: before, newValue: after } }, 'local');
    }
    await new Promise((r) => setTimeout(r, 20));

    assert.equal(app.getState().runtimeState.lastReconciledDate, '2026-05-02');
    assert.equal(app.getState().todayPrimaryLogs.length, 0);
    assert.equal(doc.getElementById('cooldown-panel').hidden, true);
  } finally {
    app.destroy();
  }
  assert.equal(listeners.size, 0, 'destroy() removes the storage listener');
});

test('On-demand Pruning Note flow: triggers pruning view, shrink micro-edit, and replant archive', async () => {
  const storageArea = createMemoryStorageArea();
  const day1 = Date.parse('2026-05-01T10:00:00+08:00');
  await saveSeedProfile(
    {
      vision: '每周读半本书',
      dailyLever: '每天读 20 页并写 500 字笔记',
      antiVision: '拖到睡前直接刷手机',
    },
    { storageArea, now: day1 }
  );

  // Seed 2 prior active days heavily skewed to avoid/drift
  await storageArea.set({
    checkInLogs: [
      { id: 'c1', date: '2026-05-01', timestamp: day1, slot: 'morning', state: 'avoid', isBonusLog: false },
      { id: 'c2', date: '2026-05-01', timestamp: day1 + 1000, slot: 'midday', state: 'drift', isBonusLog: false },
      { id: 'c3', date: '2026-05-01', timestamp: day1 + 2000, slot: 'evening', state: 'avoid', isBonusLog: false },
      { id: 'c4', date: '2026-05-02', timestamp: day1 + 86400_000, slot: 'morning', state: 'drift', isBonusLog: false },
      { id: 'c5', date: '2026-05-02', timestamp: day1 + 86401_000, slot: 'midday', state: 'avoid', isBonusLog: false },
      { id: 'c6', date: '2026-05-02', timestamp: day1 + 86402_000, slot: 'evening', state: 'drift', isBonusLog: false },
    ],
  });

  let nowMs = Date.parse('2026-05-03T08:00:00+08:00');
  const doc = buildStubDocumentFromHtml(POPUP_HTML);
  const app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => nowMs,
    globalScope: { navigator: { language: 'zh-CN' } },
  });

  try {
    // Day 3: 3 avoid check-ins -> triggers pruning card
    for (let i = 0; i < 3; i++) {
      doc.getElementById('state-capsules').querySelectorAll('input[name="state"]')[3].checked = true;
      doc.getElementById('checkin-form').requestSubmit();
      await new Promise((r) => setTimeout(r, 20));
      nowMs += 3 * 3600_000;
      app.renderCheckinView();
    }

    assert.equal(app.getState().todayNote?.isPruningNote, true);
    doc.getElementById('open-patch-seal-btn').click();
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(doc.getElementById('patch-pruning-badge').hidden, false);
    assert.equal(doc.getElementById('patch-pruning-actions').hidden, false);

    // Shrink action via #pruning-dialog
    doc.getElementById('prune-shrink-btn').click();
    assert.equal(doc.getElementById('pruning-dialog').open, true);
    doc.getElementById('pruning-lever-input').value = '只翻开书读 1 页';
    doc.getElementById('pruning-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(doc.getElementById('pruning-dialog').open, false);
    assert.equal(app.getState().seedProfile.dailyLever, '只翻开书读 1 页');
    assert.equal(app.getState().todayNote.pruningActionTaken, 'shrink');

    // Replant action archives old seed cleanly
    await saveDailyNote(
      {
        ...app.getState().todayNote,
        pruningActionTaken: undefined,
      },
      { storageArea }
    );
    await app.refreshState();
    doc.getElementById('prune-replant-btn').click();
    assert.equal(doc.getElementById('view-onboarding').hidden, false);

    doc.getElementById('onboarding-vision').value = '每天散步 15 分钟';
    doc.getElementById('onboarding-lever').value = '下楼绕小区走一圈';
    doc.getElementById('onboarding-antivision').value = '吃完晚饭直接瘫沙发';
    doc.getElementById('onboarding-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(app.getState().seedProfile.vision, '每天散步 15 分钟');
    assert.equal(app.getState().seedProfile.archivedSeeds.length, 1);
    assert.equal(app.getState().seedProfile.archivedSeeds[0].reason, '已诚实放下');
  } finally {
    app.destroy();
  }
});

test('Settings BYOK permissions.request runs synchronously before await + Chrome AI manual download + dialog fallback', async () => {
  const storageArea = createMemoryStorageArea();
  const baseTime = Date.parse('2026-05-01T10:00:00+08:00');
  await saveSeedProfile(
    { vision: '写完技术文档', dailyLever: '写一个小节', antiVision: '刷新闻' },
    { storageArea, now: baseTime }
  );

  // Dialog backdrop click fallback when closedBy === undefined
  const stubDialog = {
    closedBy: undefined,
    closed: false,
    _listeners: [],
    addEventListener(type, fn) {
      if (type === 'click') this._listeners.push(fn);
    },
    getBoundingClientRect() {
      return { left: 20, top: 20, right: 320, bottom: 420 };
    },
    close() {
      this.closed = true;
    },
  };
  installDialogClosedByFallback({ querySelectorAll: () => [stubDialog] });
  stubDialog._listeners[0]({ target: stubDialog, clientX: 100, clientY: 100 });
  assert.equal(stubDialog.closed, false);
  stubDialog._listeners[0]({ target: stubDialog, clientX: 5, clientY: 5 });
  assert.equal(stubDialog.closed, true);

  let downloadTriggeredOnBoot = false;
  let requestedOrigins = null;
  let permSyncCalledBeforeMicrotask = false;

  const prevChrome = globalThis.chrome;
  globalThis.chrome = {
    permissions: {
      request(opts) {
        requestedOrigins = opts.origins;
        permSyncCalledBeforeMicrotask = true;
        return Promise.resolve(true);
      },
    },
    runtime: {
      async sendMessage() {
        return { ok: true };
      },
    },
  };

  const fakeLanguageModel = {
    async availability() {
      return 'downloadable';
    },
    async create({ monitor }) {
      downloadTriggeredOnBoot = true;
      const listeners = [];
      monitor?.({
        addEventListener(type, fn) {
          if (type === 'downloadprogress') listeners.push(fn);
        },
      });
      for (const fn of listeners) fn({ loaded: 0.5, total: 1 });
      return { destroy() {} };
    },
  };

  const doc = buildStubDocumentFromHtml(POPUP_HTML);
  const app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => baseTime,
    globalScope: {
      chrome: globalThis.chrome,
      navigator: { language: 'zh-CN' },
      LanguageModel: fakeLanguageModel,
    },
  });

  try {
    // Open settings -> must NOT auto-download when status is 'downloadable'
    doc.getElementById('open-settings-btn').click();
    doc.getElementById('setting-ai-provider').value = 'chrome-builtin';
    doc.getElementById('setting-ai-provider').dispatchEvent({ type: 'change' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(downloadTriggeredOnBoot, false);
    assert.equal(doc.getElementById('chrome-ai-download-btn').hidden, false);

    // Explicit click triggers download
    doc.getElementById('chrome-ai-download-btn').click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(downloadTriggeredOnBoot, true);

    // Switch to BYOK and submit: chrome.permissions.request MUST run synchronously inside submit
    doc.getElementById('setting-ai-provider').value = 'openai-compatible';
    doc.getElementById('setting-byok-endpoint').value = 'https://api.deepseek.com/v1/chat/completions';
    doc.getElementById('setting-byok-model').value = 'deepseek-chat';
    doc.getElementById('setting-byok-apikey').value = 'sk-secret-key';

    doc.getElementById('settings-form').requestSubmit();
    // Synchronous check BEFORE any await / microtask flush!
    assert.equal(permSyncCalledBeforeMicrotask, true);
    assert.deepEqual(requestedOrigins, ['https://api.deepseek.com/*']);

    await new Promise((r) => setTimeout(r, 25));
    assert.equal(app.getState().userSettings.aiProvider, 'openai-compatible');

    // Local http endpoint (e.g. Ollama) also requests its declared port-less origin synchronously
    for (const [endpoint, expected] of [
      ['http://localhost:11434/v1/chat/completions', 'http://localhost/*'],
      ['http://127.0.0.1:1234/v1/chat/completions', 'http://127.0.0.1/*'],
    ]) {
      requestedOrigins = null;
      doc.getElementById('open-settings-btn').click();
      doc.getElementById('setting-ai-provider').value = 'openai-compatible';
      doc.getElementById('setting-byok-endpoint').value = endpoint;
      doc.getElementById('settings-form').requestSubmit();
      assert.deepEqual(requestedOrigins, [expected]);
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(app.getState().userSettings.llmConfig.endpoint, endpoint);
    }

    // Non-local plain http is rejected before any permission prompt
    requestedOrigins = null;
    doc.getElementById('open-settings-btn').click();
    doc.getElementById('setting-byok-endpoint').value = 'http://api.example.com/v1/chat/completions';
    doc.getElementById('settings-form').requestSubmit();
    assert.equal(requestedOrigins, null);
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(app.getState().userSettings.llmConfig.endpoint, 'http://127.0.0.1:1234/v1/chat/completions');

    // JSON export redacts API key
    await updateUserSettings({ aiProvider: 'openai-compatible' }, { storageArea });
    doc.getElementById('settings-export-btn').click();
    await new Promise((r) => setTimeout(r, 15));
    assert.match(doc.getElementById('settings-status-msg').textContent, /API Key 已隐藏/);
  } finally {
    app.destroy();
    globalThis.chrome = prevChrome;
  }
});

test('English (en-US) end-to-end onboarding + check-in + live language switching (auto -> zh -> en) without reload', async () => {
  const storageArea = createMemoryStorageArea();
  let nowMs = Date.parse('2026-05-01T09:15:00Z');

  let permSyncCalledBeforeMicrotask = false;
  let requestedOrigins = null;
  const sentMessages = [];

  const fakeChrome = {
    runtime: {
      async sendMessage(msg) {
        sentMessages.push(msg);
        return { ok: true };
      },
    },
    permissions: {
      request(opts) {
        requestedOrigins = opts.origins;
        permSyncCalledBeforeMicrotask = true;
        return Promise.resolve(true);
      },
    },
  };
  const prevChrome = globalThis.chrome;
  globalThis.chrome = fakeChrome;

  function collectSvgAriaLabels(root) {
    const labels = [];
    const visit = (node) => {
      if (!node) return;
      if (node.tagName === 'SVG') {
        const lbl = node.getAttribute('aria-label');
        if (lbl) labels.push(lbl);
      }
      for (const child of node.children || []) visit(child);
    };
    visit(root);
    return labels;
  }

  const doc = buildStubDocumentFromHtml(POPUP_HTML);
  const app = await initPopupApp({
    doc,
    storageArea,
    nowFn: () => nowMs,
    globalScope: { chrome: fakeChrome, navigator: { language: 'en-US' } },
  });

  try {
    // 1. Initial 'auto' + en-US hydration across static [data-i18n*] nodes and voice-pack preview
    assert.equal(app.getLocale(), 'en');
    assert.equal(doc.documentElement.getAttribute('lang'), 'en');
    assert.equal(doc.getElementById('onboarding-heading').textContent, UI_COPY.en.onboardingHeading);
    assert.equal(
      doc.getElementById('onboarding-vision').getAttribute('placeholder'),
      UI_COPY.en.onboardingVisionPlaceholder,
    );
    assert.equal(doc.getElementById('open-settings-btn').getAttribute('aria-label'), UI_COPY.en.openSettingsAria);
    assert.equal(doc.getElementById('open-settings-btn').getAttribute('title'), UI_COPY.en.openSettingsTitle);
    assert.equal(doc.getElementById('open-archive-btn').textContent, UI_COPY.en.openArchiveBtn);

    const deskBuddyBtn = doc.getElementById('voice-pack-list').children[0];
    assert.ok(deskBuddyBtn.textContent.includes(DESK_BUDDY_PACK_EN.name));

    // 2. Onboarding in English via preset chips
    doc.getElementById('vision-presets').querySelectorAll('.lp-chip')[0].click();
    doc.getElementById('anti-vision-presets').querySelectorAll('.lp-chip')[0].click();
    doc.getElementById('onboarding-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(doc.getElementById('view-checkin').hidden, false);
    assert.ok(doc.getElementById('checkin-seed-vision').textContent.startsWith('Wish: '));
    assert.equal(doc.getElementById('checkin-submit-btn').textContent, UI_COPY.en.checkinSubmitPrimary);
    const checkinLabelsEn = collectSvgAriaLabels(doc.getElementById('view-checkin'));
    assert.ok(
      checkinLabelsEn.some((l) => l.includes('herbarium')),
      `Expected English herbarium SVG aria-label, got ${JSON.stringify(checkinLabelsEn)}`,
    );
    assert.ok(doc.getElementById('checkin-sprite-mount').children.length > 0);

    // 3. Three primary English check-ins -> cooldown copy -> folded seal -> English patch note
    doc.getElementById('state-capsules').querySelectorAll('input[name="state"]')[0].checked = true;
    doc.getElementById('checkin-note-input').value = 'Wrote the first outline';
    doc.getElementById('checkin-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(doc.getElementById('cooldown-panel').hidden, false);
    assert.ok(
      doc.getElementById('cooldown-timer-text').textContent.includes('Next check-in ready in '),
    );

    nowMs += 3 * 3600_000;
    app.renderCheckinView();
    doc.getElementById('state-capsules').querySelectorAll('input[name="state"]')[1].checked = true;
    doc.getElementById('checkin-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 25));

    nowMs += 3 * 3600_000;
    app.renderCheckinView();
    doc.getElementById('state-capsules').querySelectorAll('input[name="state"]')[0].checked = true;
    doc.getElementById('checkin-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(doc.getElementById('open-patch-seal-btn').hidden, false);
    assert.equal(doc.getElementById('open-patch-seal-btn').textContent, UI_COPY.en.patchSealReady);
    doc.getElementById('open-patch-seal-btn').click();
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(doc.getElementById('view-patch-note').hidden, false);
    assert.equal(doc.getElementById('patch-back-btn').textContent, UI_COPY.en.backArrow);
    assert.equal(doc.getElementById('patch-micro-label').textContent, UI_COPY.en.patchMicroLabel);
    assert.ok(doc.getElementById('patch-aphorism-heading').textContent.length > 0);
    assert.ok(sentMessages.some((m) => m.type === 'LP_NOTE_OPENED'));

    // Return to check-in view so herbarium fruit dot is rendered
    doc.getElementById('patch-back-btn').click();
    await new Promise((r) => setTimeout(r, 15));
    const fruitDotsEn = doc.querySelectorAll('.lp-fruit-dot');
    assert.equal(fruitDotsEn.length, 1);
    assert.match(fruitDotsEn[0].getAttribute('aria-label'), /Day 1/);

    // 4. Open Settings, configure BYOK + switch language 'auto' -> 'zh', verify synchronous permissions.request AND live DOM/SVG update
    doc.getElementById('open-settings-btn').click();
    assert.equal(doc.getElementById('setting-language').value, 'auto');
    doc.getElementById('setting-language').value = 'zh';
    doc.getElementById('setting-ai-provider').value = 'openai-compatible';
    doc.getElementById('setting-byok-endpoint').value = 'https://api.example.com/v1/chat/completions';
    doc.getElementById('setting-byok-model').value = 'gpt-4o-mini';
    doc.getElementById('setting-byok-apikey').value = 'sk-en-zh-test';

    doc.getElementById('settings-form').requestSubmit();
    assert.equal(
      permSyncCalledBeforeMicrotask,
      true,
      'chrome.permissions.request must be called synchronously before any await',
    );
    assert.deepEqual(requestedOrigins, ['https://api.example.com/*']);

    await new Promise((r) => setTimeout(r, 30));
    assert.equal(app.getState().userSettings.language, 'zh');
    assert.equal(app.getLocale(), 'zh');
    assert.equal(doc.documentElement.getAttribute('lang'), 'zh-CN');
    assert.ok(doc.getElementById('checkin-seed-vision').textContent.startsWith('心愿：'));
    assert.equal(doc.getElementById('open-archive-btn').textContent, UI_COPY.zh.openArchiveBtn);
    assert.equal(doc.getElementById('open-settings-btn').getAttribute('aria-label'), UI_COPY.zh.openSettingsAria);
    assert.equal(doc.getElementById('open-settings-btn').getAttribute('title'), UI_COPY.zh.openSettingsTitle);
    assert.equal(doc.getElementById('open-patch-seal-btn').textContent, UI_COPY.zh.patchSealRevisit);

    const checkinLabelsZh = collectSvgAriaLabels(doc.getElementById('view-checkin'));
    assert.ok(
      checkinLabelsZh.some((l) => l.includes('植物标本枝条')),
      `Expected Chinese herbarium SVG aria-label, got ${JSON.stringify(checkinLabelsZh)}`,
    );
    const fruitDotsZh = doc.querySelectorAll('.lp-fruit-dot');
    assert.equal(fruitDotsZh.length, 1);
    assert.match(fruitDotsZh[0].getAttribute('aria-label'), /第 1 天/);

    // 5. Switch language 'zh' -> 'en' live without reload
    doc.getElementById('open-settings-btn').click();
    doc.getElementById('setting-ai-provider').value = 'off';
    doc.getElementById('setting-language').value = 'en';
    doc.getElementById('settings-form').requestSubmit();
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(app.getState().userSettings.language, 'en');
    assert.equal(app.getLocale(), 'en');
    assert.equal(doc.documentElement.getAttribute('lang'), 'en');
    assert.ok(doc.getElementById('checkin-seed-vision').textContent.startsWith('Wish: '));
    assert.equal(doc.getElementById('open-archive-btn').textContent, UI_COPY.en.openArchiveBtn);
    assert.equal(doc.getElementById('open-settings-btn').getAttribute('aria-label'), UI_COPY.en.openSettingsAria);
    assert.equal(doc.getElementById('open-settings-btn').getAttribute('title'), UI_COPY.en.openSettingsTitle);
    const checkinLabelsEnAfter = collectSvgAriaLabels(doc.getElementById('view-checkin'));
    assert.ok(
      checkinLabelsEnAfter.some((l) => /herbarium/i.test(l)),
      `Expected English herbarium SVG aria-label after switch, got ${JSON.stringify(checkinLabelsEnAfter)}`,
    );
    const fruitDotsEnAfter = doc.querySelectorAll('.lp-fruit-dot');
    assert.match(fruitDotsEnAfter[0].getAttribute('aria-label'), /Day 1/);
  } finally {
    app.destroy();
    globalThis.chrome = prevChrome;
  }
});
