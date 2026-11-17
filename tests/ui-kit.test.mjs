import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SPRITE_MOODS,
  createSproutSprite,
  triggerSpriteMood,
} from '../popup/components/sprout-sprite.js';
import { renderHerbariumBranch } from '../popup/components/herbarium-branch.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function createStubElement(tagName, namespaceURI = 'http://www.w3.org/1999/xhtml', ownerDocument = null) {
  const attrs = new Map();
  const children = [];
  const listeners = new Map();
  let text = '';

  const el = {
    tagName: tagName.toUpperCase(),
    namespaceURI,
    ownerDocument,
    children,
    style: {},
    parentNode: null,
    get firstChild() {
      return children[0] || null;
    },
    setAttribute(name, value) {
      attrs.set(String(name), String(value));
    },
    getAttribute(name) {
      return attrs.has(String(name)) ? attrs.get(String(name)) : null;
    },
    hasAttribute(name) {
      return attrs.has(String(name));
    },
    appendChild(child) {
      child.parentNode = el;
      children.push(child);
      return child;
    },
    insertBefore(newChild, refChild) {
      newChild.parentNode = el;
      const idx = refChild ? children.indexOf(refChild) : -1;
      if (idx === -1) {
        children.push(newChild);
      } else {
        children.splice(idx, 0, newChild);
      }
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
    replaceChildren(...nodes) {
      children.length = 0;
      for (const n of nodes) {
        el.appendChild(n);
      }
    },
    get textContent() {
      return text;
    },
    set textContent(val) {
      text = String(val ?? '');
    },
    addEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, capture });
    },
    removeEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = listeners.get(type) || [];
      listeners.set(
        type,
        list.filter((item) => item.fn !== fn || item.capture !== capture)
      );
    },
    dispatchEvent(event) {
      const list = listeners.get(event.type) || [];
      for (const item of list) {
        item.fn(event);
      }
    },
    getListeners(type) {
      return listeners.get(type) || [];
    },
    getBoundingClientRect() {
      return { x: 0, y: 0, width: 36, height: 36 };
    },
  };

  return el;
}

function createStubDocument() {
  const listeners = new Map();
  let htmlCreateCount = 0;
  let svgCreateCount = 0;

  const doc = {
    createElement(tag) {
      htmlCreateCount += 1;
      return createStubElement(tag, 'http://www.w3.org/1999/xhtml', doc);
    },
    createElementNS(ns, tag) {
      svgCreateCount += 1;
      return createStubElement(tag, ns, doc);
    },
    addEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, capture });
    },
    removeEventListener(type, fn, options) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = listeners.get(type) || [];
      listeners.set(
        type,
        list.filter((item) => item.fn !== fn || item.capture !== capture)
      );
    },
    dispatchEvent(event) {
      const list = listeners.get(event.type) || [];
      for (const item of list) {
        item.fn(event);
      }
    },
    getListeners(type) {
      return listeners.get(type) || [];
    },
    getCounts() {
      return { htmlCreateCount, svgCreateCount };
    },
  };

  return doc;
}

function findAll(root, predicate) {
  const results = [];
  if (!root) return results;
  if (predicate(root)) results.push(root);
  for (const child of root.children || []) {
    results.push(...findAll(child, predicate));
  }
  return results;
}

function hasClass(el, cls) {
  const raw = el.getAttribute?.('class') || '';
  return raw.split(/\s+/).includes(cls);
}

test('popup/popup.css obeys all MV3, token, layout, anchor, and motion invariants', () => {
  const cssPath = path.join(ROOT, 'popup', 'popup.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  // 1. Color scheme, light-dark(), dark fallback, accent-color, thin scrollbar
  assert.match(css, /color-scheme:\s*light dark;/);
  assert.match(css, /@media\s*\(\s*prefers-color-scheme:\s*dark\s*\)/);
  assert.match(css, /@supports\s*\(\s*color:\s*light-dark\(white,\s*black\)\s*\)/);
  assert.match(css, /accent-color:\s*var\(--lp-accent\);/);
  assert.match(css, /scrollbar-width:\s*thin;/);
  assert.match(css, /scrollbar-color:\s*var\(--lp-border-strong\)\s+transparent;/);

  const requiredTokens = [
    '--lp-bg-canvas',
    '--lp-bg-card',
    '--lp-bg-subtle',
    '--lp-bg-hover',
    '--lp-border',
    '--lp-border-strong',
    '--lp-text-primary',
    '--lp-text-secondary',
    '--lp-text-muted',
    '--lp-accent',
    '--lp-accent-soft',
    '--lp-accent-ink',
    '--lp-warn-soft',
  ];
  for (const token of requiredTokens) {
    assert.ok(css.includes(`${token}:`), `Missing semantic token ${token}`);
    assert.ok(
      css.includes(`${token}: light-dark(`),
      `Missing light-dark() mapping for ${token}`
    );
  }

  // 2. Strictly NO transition touching scrollbar-color or "all"
  assert.doesNotMatch(css, /transition[^;{}]*scrollbar-color/i);
  assert.doesNotMatch(css, /transition(?:-property)?\s*:\s*all\b/i);

  // 3. Fixed 360px canvas & font stacks
  assert.match(css, /width:\s*360px;/);
  assert.match(css, /min-height:\s*440px;/);
  assert.match(css, /max-height:\s*540px;/);
  assert.match(css, /overflow-x:\s*hidden;/);
  assert.match(css, /--lp-font-sans:/);
  assert.match(css, /--lp-font-serif:/);

  // 4. text-wrap: balance ONLY on short headings/prompts (never inside * rule)
  assert.doesNotMatch(css, /\*\s*\{[^}]*text-wrap:\s*balance/s);
  assert.match(
    css,
    /\.lp-aphorism-title,\s*\.lp-slot-prompt,\s*\.lp-view-heading\s*\{\s*text-wrap:\s*balance;\s*\}/
  );
  assert.match(
    css,
    /\.lp-reflection,\s*\.lp-micro-patch\s*\{\s*text-wrap:\s*pretty;\s*\}/
  );
  assert.match(
    css,
    /\.lp-fold-seal::after\s*\{\s*content:\s*" →";\s*content:\s*" →"\s*\/\s*"";\s*\}/
  );

  // 5. :has(), visually-hidden, and .lp-note-input field-sizing paired with width: 100%
  assert.match(css, /\.lp-capsule:has\(input:checked\)/);
  assert.match(css, /\.lp-field:has\(:user-invalid\)/);
  assert.match(css, /\.visually-hidden\s*\{/);
  const noteBlockMatch = css.match(/\.lp-note-input\s*\{([^}]+)\}/);
  assert.ok(noteBlockMatch, 'Missing .lp-note-input rule');
  const noteBlock = noteBlockMatch[1];
  assert.match(noteBlock, /field-sizing:\s*content;/);
  assert.match(noteBlock, /width:\s*100%;/);
  assert.match(noteBlock, /height:\s*auto;/);
  assert.match(noteBlock, /min-block-size:\s*2lh;/);
  assert.match(noteBlock, /max-block-size:\s*5lh;/);

  // 6. dialog / popover @starting-style & standalone transition-behavior: allow-discrete AFTER other transition-* props
  assert.match(css, /@starting-style/);
  assert.match(css, /transition-property:\s*opacity,\s*scale,\s*display,\s*overlay;/);
  const dialogTransitionMatch = css.match(
    /dialog,\s*\[popover\]\.lp-hint-popover\s*\{([^}]+)\}/
  );
  assert.ok(dialogTransitionMatch, 'Missing dialog, [popover].lp-hint-popover transition block');
  const dialogLines = dialogTransitionMatch[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const allowIdx = dialogLines.findIndex((line) => line === 'transition-behavior: allow-discrete;');
  assert.notEqual(allowIdx, -1, 'transition-behavior: allow-discrete; must stand on its own line');
  const propIdx = dialogLines.findIndex((line) => line.startsWith('transition-property:'));
  const durIdx = dialogLines.findIndex((line) => line.startsWith('transition-duration:'));
  const timingIdx = dialogLines.findIndex((line) => line.startsWith('transition-timing-function:'));
  assert.ok(allowIdx > propIdx && allowIdx > durIdx && allowIdx > timingIdx);

  // 7. Anchor positioning inside @supports + @container + fallback
  assert.match(css, /@supports\s*\(\s*position-area:\s*block-start\s*\)/);
  assert.match(css, /position-try-fallbacks:\s*flip-block;/);
  assert.match(css, /container-type:\s*anchored;/);
  assert.match(css, /@container\s+anchored\(\s*fallback:\s*flip-block\s*\)/);
  assert.match(css, /@supports\s+not\s*\(\s*position-area:\s*block-start\s*\)/);

  // 8. View transition group + identity sprite transforms + reduced motion safety
  assert.match(css, /::view-transition-group\(patch-seal\)/);
  assert.match(
    css,
    /\.lp-sprite,\s*\.lp-sprite-leaf,\s*\.lp-sprite-eyes\s*\{[^}]*translate:\s*0 0;\s*rotate:\s*0deg;\s*scale:\s*1;/s
  );
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion:\s*no-preference\s*\)/);
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/);
  assert.doesNotMatch(css, /\*\s*\{[^}]*animation-duration:\s*0\.01ms/s);

  // 9. Popup expansion & viewport-bounded dialog flex layout (prevents clipping in 440px-520px popup)
  assert.match(
    css,
    /:has\(#settings-dialog\[open\],\s*#archive-dialog\[open\]\)[^{]*\{[^}]*min-height:\s*520px;/s
  );
  assert.doesNotMatch(css, /max-height:\s*492px;/);
  assert.doesNotMatch(css, /max-height:\s*390px;/);
  assert.match(css, /dialog\.lp-dialog\s*\{[^}]*max-height:\s*calc\(100dvh\s*-\s*16px\);/s);
  assert.match(
    css,
    /dialog\.lp-dialog\[open\]\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/s
  );
  assert.match(
    css,
    /dialog\.lp-dialog\s*>\s*form\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*min-height:\s*0;/s
  );
  assert.match(css, /\.lp-dialog-body\s*\{[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/s);
});

test('component source files have zero innerHTML and include mandatory attributes', () => {
  const spriteSrc = fs.readFileSync(
    path.join(ROOT, 'popup', 'components', 'sprout-sprite.js'),
    'utf8'
  );
  const branchSrc = fs.readFileSync(
    path.join(ROOT, 'popup', 'components', 'herbarium-branch.js'),
    'utf8'
  );

  assert.doesNotMatch(spriteSrc, /innerHTML/i);
  assert.doesNotMatch(branchSrc, /innerHTML/i);
  assert.match(branchSrc, /setAttribute\s*\(\s*['"]popovertargetaction['"]\s*,\s*['"]show['"]\s*\)/);
});

test('createSproutSprite builds 36x36 1.5px stroke SVG purely via createElementNS', () => {
  assert.deepEqual(SPRITE_MOODS, [
    'idle',
    'progress',
    'firefighting',
    'drift',
    'avoid',
    'recharge',
  ]);

  const doc = createStubDocument();
  const svg = createSproutSprite(doc);

  assert.equal(doc.getCounts().htmlCreateCount, 0);
  assert.ok(doc.getCounts().svgCreateCount > 0);
  assert.equal(svg.tagName, 'SVG');
  assert.equal(svg.namespaceURI, 'http://www.w3.org/2000/svg');
  assert.equal(svg.getAttribute('viewBox'), '0 0 36 36');
  assert.equal(svg.getAttribute('width'), '36');
  assert.equal(svg.getAttribute('height'), '36');
  assert.equal(svg.getAttribute('stroke-width'), '1.5');
  assert.equal(svg.getAttribute('stroke-linecap'), 'round');
  assert.equal(svg.getAttribute('stroke-linejoin'), 'round');
  assert.equal(svg.getAttribute('fill'), 'none');
  assert.equal(svg.getAttribute('data-mood'), 'idle');
  assert.ok(hasClass(svg, 'lp-sprite'));

  const leaves = findAll(svg, (n) => hasClass(n, 'lp-sprite-leaf'));
  const eyes = findAll(svg, (n) => hasClass(n, 'lp-sprite-eyes'));
  assert.equal(leaves.length, 1);
  assert.equal(eyes.length, 1);
});

test('triggerSpriteMood updates data-mood cleanly and restores idle after durationMs', async () => {
  const doc = createStubDocument();
  const svg = createSproutSprite(doc);

  triggerSpriteMood(svg, 'progress', 25);
  assert.equal(svg.getAttribute('data-mood'), 'progress');

  // Re-trigger rapidly with another mood; old timer must not cancel new mood early.
  await new Promise((r) => setTimeout(r, 10));
  triggerSpriteMood(svg, 'drift', 40);
  assert.equal(svg.getAttribute('data-mood'), 'drift');

  await new Promise((r) => setTimeout(r, 22));
  assert.equal(svg.getAttribute('data-mood'), 'drift');

  await new Promise((r) => setTimeout(r, 30));
  assert.equal(svg.getAttribute('data-mood'), 'idle');

  // Unknown mood falls back safely to idle.
  triggerSpriteMood(svg, 'non-existent-mood', 50);
  assert.equal(svg.getAttribute('data-mood'), 'idle');
});

test('renderHerbariumBranch slices to 21 active days, renders cubic Bezier branch, leaves, buds, and fruit-dot popovers', () => {
  const doc = createStubDocument();
  const container = createStubElement('div', 'http://www.w3.org/1999/xhtml', doc);

  const dailySummaries = Array.from({ length: 25 }, (_, i) => {
    const day = String(i + 1).padStart(2, '0');
    return {
      date: `2026-10-${day}`,
      dayNumber: i + 1,
      progress: i % 2 === 0 ? 1 : 0,
    };
  });

  const selectedNotes = [];
  const dailyNotes = [
    {
      date: '2026-10-03', // Outside recent 21 window (days 5..25)
      dayNumber: 3,
      aphorism: 'Old note outside 21 days',
      subNote: 'Should not render in branch',
    },
    {
      date: '2026-10-20',
      dayNumber: 20,
      isPruningNote: false,
      aphorism: '芝麻开花 <script>alert(1)</script>',
      subNote: '一节一节长',
    },
    {
      date: '2026-10-25',
      dayNumber: 25,
      isPruningNote: true,
      aphorism: '松松土再出发',
      subNote: '把动作剪轻一点',
    },
  ];

  renderHerbariumBranch(container, {
    dailySummaries,
    dailyNotes,
    onSelectNote: (note) => selectedNotes.push(note),
  });

  const svgs = findAll(container, (n) => n.tagName === 'SVG');
  assert.equal(svgs.length, 1);
  const svg = svgs[0];
  assert.equal(svg.getAttribute('viewBox'), '0 0 312 64');
  assert.equal(svg.getAttribute('width'), '312');
  assert.equal(svg.getAttribute('height'), '64');

  const stemPaths = findAll(svg, (n) => hasClass(n, 'lp-branch-stem'));
  assert.equal(stemPaths.length, 1);
  assert.match(stemPaths[0].getAttribute('d'), /\bC\b/);

  const allLeaves = findAll(svg, (n) => hasClass(n, 'lp-branch-leaf'));
  assert.equal(allLeaves.length, 21);
  // First rendered day in recent 21 slice is 2026-10-05
  assert.equal(allLeaves[0].getAttribute('data-date'), '2026-10-05');
  assert.equal(allLeaves[20].getAttribute('data-date'), '2026-10-25');

  const filledLeaves = findAll(svg, (n) => hasClass(n, 'lp-branch-leaf--filled'));
  const hollowBuds = findAll(svg, (n) => hasClass(n, 'lp-branch-leaf--bud'));
  assert.ok(filledLeaves.length > 0);
  assert.ok(hollowBuds.length > 0);
  assert.equal(filledLeaves.length + hollowBuds.length, 21);

  // Interactive fruit-dot + popover sibling pairs (only for notes within 21-day window)
  const anchors = findAll(container, (n) => hasClass(n, 'lp-fruit-anchor'));
  assert.equal(anchors.length, 2);

  for (const anchor of anchors) {
    assert.equal(anchor.children.length, 2);
    const [btn, popover] = anchor.children;
    assert.equal(btn.tagName, 'BUTTON');
    assert.equal(btn.getAttribute('type'), 'button');
    assert.ok(hasClass(btn, 'lp-fruit-dot'));
    assert.equal(btn.getAttribute('popovertargetaction'), 'show');
    assert.equal(btn.getAttribute('interestfor'), popover.getAttribute('id'));
    assert.equal(btn.getAttribute('popovertarget'), popover.getAttribute('id'));

    assert.equal(popover.tagName, 'DIV');
    assert.equal(popover.getAttribute('popover'), 'hint');
    assert.equal(popover.getAttribute('role'), 'tooltip');
    assert.ok(hasClass(popover, 'lp-hint-popover'));
  }

  // XSS safety: literal string stays inside textContent, never parsed as DOM element
  const aphorisms = findAll(container, (n) => hasClass(n, 'lp-hint-aphorism'));
  assert.equal(aphorisms[0].textContent, '芝麻开花 <script>alert(1)</script>');
  assert.equal(aphorisms[0].children.length, 0);

  // Clicking a fruit dot calls onSelectNote with the matched note
  const firstDot = anchors[0].children[0];
  firstDot.dispatchEvent({ type: 'click' });
  assert.equal(selectedNotes.length, 1);
  assert.equal(selectedNotes[0].date, '2026-10-20');
});

test('renderHerbariumBranch handles empty state and object-map dailyNotes safely', () => {
  const doc = createStubDocument();
  const container = createStubElement('div', 'http://www.w3.org/1999/xhtml', doc);

  renderHerbariumBranch(container, { dailySummaries: [], dailyNotes: {} });
  const svgs = findAll(container, (n) => n.tagName === 'SVG');
  assert.equal(svgs.length, 1);
  assert.equal(findAll(container, (n) => hasClass(n, 'lp-fruit-dot')).length, 0);

  // Also test date-keyed map input for dailyNotes
  renderHerbariumBranch(container, {
    dailySummaries: [{ date: '2026-11-14', progress: 2 }],
    dailyNotes: {
      '2026-11-14': {
        date: '2026-11-14',
        dayNumber: 1,
        aphorism: '第一天稳住了',
        subNote: '小步试水',
      },
    },
  });
  const dots = findAll(container, (n) => hasClass(n, 'lp-fruit-dot'));
  assert.equal(dots.length, 1);
  assert.equal(dots[0].getAttribute('popovertargetaction'), 'show');
});

test('renderHerbariumBranch localizes SVG aria-labels and fruit-dot metadata across en and zh locales', () => {
  const doc = createStubDocument();

  // Empty branch localization
  const emptyEn = createStubElement('div', 'http://www.w3.org/1999/xhtml', doc);
  renderHerbariumBranch(emptyEn, { dailySummaries: [], dailyNotes: {}, locale: 'en' });
  const emptyEnSvg = findAll(emptyEn, (n) => n.tagName === 'SVG')[0];
  assert.match(emptyEnSvg.getAttribute('aria-label'), /Initial herbarium branch/i);

  const emptyZh = createStubDocument();
  const emptyZhContainer = createStubElement('div', 'http://www.w3.org/1999/xhtml', emptyZh);
  renderHerbariumBranch(emptyZhContainer, { dailySummaries: [], dailyNotes: {}, locale: 'zh' });
  const emptyZhSvg = findAll(emptyZhContainer, (n) => n.tagName === 'SVG')[0];
  assert.match(emptyZhSvg.getAttribute('aria-label'), /初始植物标本枝条/);

  // Active branch with normal and pruning notes in en and zh
  const summaries = [
    { date: '2026-11-01', dayNumber: 1, progress: 1 },
    { date: '2026-11-02', dayNumber: 2, progress: 0 },
  ];
  const notes = {
    '2026-11-01': { date: '2026-11-01', dayNumber: 1, isPruningNote: false, aphorism: 'Note A', subNote: 'Sub A' },
    '2026-11-02': { date: '2026-11-02', dayNumber: 2, isPruningNote: true, aphorism: 'Prune B', subNote: 'Sub B' },
  };

  const activeEn = createStubElement('div', 'http://www.w3.org/1999/xhtml', doc);
  renderHerbariumBranch(activeEn, { dailySummaries: summaries, dailyNotes: notes, locale: 'en' });
  const enSvg = findAll(activeEn, (n) => n.tagName === 'SVG')[0];
  assert.match(enSvg.getAttribute('aria-label'), /past 2 active days/i);
  const enDots = findAll(activeEn, (n) => hasClass(n, 'lp-fruit-dot'));
  assert.equal(enDots.length, 2);
  assert.match(enDots[0].getAttribute('aria-label'), /Day 1 Patch Note/);
  assert.match(enDots[1].getAttribute('aria-label'), /Day 2 Pruning Note/);
  const enMeta = findAll(activeEn, (n) => hasClass(n, 'lp-hint-meta'));
  assert.match(enMeta[0].textContent, /Day 1 · 2026-11-01/);
  assert.match(enMeta[1].textContent, /Day 2 · 2026-11-02 · Pruning/);

  const activeZh = createStubElement('div', 'http://www.w3.org/1999/xhtml', emptyZh);
  renderHerbariumBranch(activeZh, { dailySummaries: summaries, dailyNotes: notes, locale: 'zh' });
  const zhSvg = findAll(activeZh, (n) => n.tagName === 'SVG')[0];
  assert.match(zhSvg.getAttribute('aria-label'), /最近 2 个活跃日的植物标本枝条/);
  const zhDots = findAll(activeZh, (n) => hasClass(n, 'lp-fruit-dot'));
  assert.match(zhDots[0].getAttribute('aria-label'), /第 1 天心愿签/);
  assert.match(zhDots[1].getAttribute('aria-label'), /第 2 天修枝签/);
  const zhMeta = findAll(activeZh, (n) => hasClass(n, 'lp-hint-meta'));
  assert.equal(zhMeta[0].textContent, 'Day 1 · 2026-11-01');
  assert.equal(zhMeta[1].textContent, 'Day 2 · 2026-11-02 · 修枝');
});
