/**
 * 21-day minimalist herbarium branch SVG and popover="hint" fruit-dot renderer.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const BRANCH_WIDTH = 312;
const BRANCH_HEIGHT = 64;
const MAX_ACTIVE_DAYS = 21;

/** @type {WeakSet<EventTarget>} */
const installedRoots = new WeakSet();

/**
 * Round SVG/CSS coordinates cleanly to 2 decimals.
 * @param {number} value
 * @returns {number}
 */
function round2(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Create an SVG element with attributes via createElementNS.
 * @param {Document} doc
 * @param {string} tag
 * @param {Record<string, string>} attrs
 * @returns {SVGElement}
 */
function createSvgNode(doc, tag, attrs = {}) {
  const node = doc.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, value);
  }
  return node;
}

/**
 * Create an HTML element with optional className and attributes.
 * @param {Document} doc
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @returns {HTMLElement}
 */
function createHtmlNode(doc, tag, attrs = {}) {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, value);
  }
  return node;
}

/**
 * Extract progress check-in count from a flexible daily summary object.
 * @param {Record<string, any>} summary
 * @returns {number}
 */
function getProgressCount(summary) {
  if (!summary || typeof summary !== 'object') return 0;
  if (typeof summary.progress === 'number') return summary.progress;
  if (typeof summary.progressCount === 'number') return summary.progressCount;
  if (typeof summary.counts?.progress === 'number') return summary.counts.progress;
  if (Array.isArray(summary.entries)) {
    return summary.entries.filter((entry) => entry?.state === 'progress').length;
  }
  if (Array.isArray(summary.states)) {
    return summary.states.filter((state) => state === 'progress').length;
  }
  return summary.hasProgress ? 1 : 0;
}

/**
 * Normalize dailyNotes input (Array or date-keyed map) to a Map<string, DailyNoteRecord>.
 * @param {Array<Record<string, any>> | Record<string, Record<string, any>>} dailyNotes
 * @returns {Map<string, Record<string, any>>}
 */
function normalizeNotesMap(dailyNotes) {
  const map = new Map();
  const list = Array.isArray(dailyNotes)
    ? dailyNotes
    : dailyNotes && typeof dailyNotes === 'object'
      ? Object.values(dailyNotes)
      : [];

  for (const note of list) {
    if (note && typeof note.date === 'string' && note.date) {
      map.set(note.date, note);
    }
  }
  return map;
}

/**
 * Clear children safely across real DOM and lightweight test stubs.
 * @param {Element} containerEl
 */
function clearContainer(containerEl) {
  if (typeof containerEl.replaceChildren === 'function') {
    containerEl.replaceChildren();
    return;
  }
  while (containerEl.firstChild) {
    containerEl.removeChild(containerEl.firstChild);
  }
  containerEl.textContent = '';
}

/**
 * Compute deterministic node coordinates for up to 21 active days.
 * @param {number} count
 * @returns {Array<{ x: number, y: number }>}
 */
function computeBranchNodes(count) {
  const startX = 20;
  const endX = 292;
  const maxSpan = endX - startX;
  const stepX = count <= 1 ? 0 : Math.min(26, maxSpan / (count - 1));
  const slopeDenom = Math.max(count - 1, 10);

  /** @type {Array<{ x: number, y: number }>} */
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const x = round2(startX + i * stepX);
    const t = i / slopeDenom;
    const wave = Math.sin(i * 0.85) * 3.2;
    const rawY = 47 - t * 28 + wave;
    const y = round2(Math.max(15, Math.min(50, rawY)));
    points.push({ x, y });
  }
  return points;
}

/**
 * Build a smooth cubic Bezier SVG path string across node points.
 * @param {Array<{ x: number, y: number }>} points
 * @returns {string}
 */
function buildCubicBranchPath(points) {
  if (points.length === 0) {
    return 'M 18 48 C 36 46, 52 44, 68 42';
  }
  if (points.length === 1) {
    const p = points[0];
    return `M 10 51 C 14 50, 17 48.5, ${p.x} ${p.y}`;
  }

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const curr = points[i];
    const next = points[i + 1];
    const dx = round2((next.x - curr.x) * 0.45);
    const cx1 = round2(curr.x + dx);
    const cy1 = curr.y;
    const cx2 = round2(next.x - dx);
    const cy2 = next.y;
    d += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${next.x} ${next.y}`;
  }
  return d;
}

/**
 * Build a botanical leaf or hollow bud path anchored at (x, y).
 * @param {number} x
 * @param {number} y
 * @param {-1 | 1} side
 * @param {boolean} isFilledLeaf
 * @returns {string}
 */
function buildLeafPath(x, y, side, isFilledLeaf) {
  if (isFilledLeaf) {
    const c1y = round2(y + side * 6);
    const c2x = round2(x + 7);
    const c2y = round2(y + side * 10);
    const tipX = round2(x + 10);
    const tipY = round2(y + side * 8);
    const r1x = round2(x + 9);
    const r1y = round2(y + side * 3);
    const r2x = round2(x + 4);
    const r2y = round2(y + side * 1);
    return `M ${x} ${y} C ${round2(x + 1)} ${c1y}, ${c2x} ${c2y}, ${tipX} ${tipY} C ${r1x} ${r1y}, ${r2x} ${r2y}, ${x} ${y} Z`;
  }

  const c1y = round2(y + side * 3.5);
  const c2x = round2(x + 4.5);
  const c2y = round2(y + side * 5.5);
  const tipX = round2(x + 6);
  const tipY = round2(y + side * 4.5);
  const r1x = round2(x + 5.5);
  const r1y = round2(y + side * 1.5);
  const r2x = round2(x + 2.5);
  const r2y = round2(y + side * 0.5);
  return `M ${x} ${y} C ${round2(x + 0.5)} ${c1y}, ${c2x} ${c2y}, ${tipX} ${tipY} C ${r1x} ${r1y}, ${r2x} ${r2y}, ${x} ${y} Z`;
}

/**
 * Detect native popover="hint" support (Chrome 151+).
 * @param {Document | EventTarget | null | undefined} docLike
 * @returns {boolean}
 */
export function supportsPopoverHint(docLike = globalThis.document) {
  const doc = docLike && typeof /** @type {any} */ (docLike).createElement === 'function'
    ? /** @type {Document} */ (docLike)
    : globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') return false;
  const probe = doc.createElement('div');
  if (typeof probe.setAttribute === 'function') {
    probe.setAttribute('popover', 'hint');
  }
  return /** @type {any} */ (probe).popover === 'hint';
}

/**
 * Install a capture-phase beforetoggle fallback that downgrades popover="hint"
 * to popover="auto" on browsers without native hint-popover support (Chrome < 151).
 * @param {EventTarget} [root]
 * @returns {() => void}
 */
export function installPopoverHintFallback(root = globalThis.document) {
  if (!root || typeof root.addEventListener !== 'function') {
    return () => {};
  }

  if (installedRoots.has(root)) {
    return () => {};
  }

  /** @param {Event} event */
  const onBeforeToggle = (event) => {
    const target = /** @type {HTMLElement | null} */ (event?.target ?? null);
    if (!target || typeof target.getAttribute !== 'function' || typeof target.setAttribute !== 'function') {
      return;
    }

    const newState = /** @type {any} */ (event).newState;
    if (newState && newState !== 'open') return;
    if (target.getAttribute('popover') !== 'hint') return;

    const ownerDoc = target.ownerDocument || (typeof /** @type {any} */ (root).createElement === 'function' ? root : null);
    if (/** @type {any} */ (target).popover === 'hint' && supportsPopoverHint(ownerDoc)) {
      return;
    }

    target.setAttribute('popover', 'auto');
    if ('popover' in target && /** @type {any} */ (target).popover !== 'auto') {
      try {
        /** @type {any} */ (target).popover = 'auto';
      } catch {
        // Ignore read-only stub implementations.
      }
    }
  };

  root.addEventListener('beforetoggle', onBeforeToggle, true);
  installedRoots.add(root);

  return () => {
    root.removeEventListener('beforetoggle', onBeforeToggle, true);
    installedRoots.delete(root);
  };
}

/**
 * Render the 21-day geometric cubic Bezier herbarium branch and interactive fruit-dot popovers.
 * @param {Element | null | undefined} containerEl
 * @param {{
 *   dailySummaries?: Array<Record<string, any>>,
 *   dailyNotes?: Array<Record<string, any>> | Record<string, Record<string, any>>,
 *   onSelectNote?: (note: Record<string, any>) => void,
 * }} [options]
 * @returns {HTMLElement | null}
 */
export function renderHerbariumBranch(
  containerEl,
  { dailySummaries = [], dailyNotes = [], onSelectNote } = {}
) {
  if (!containerEl) return null;

  const doc = containerEl.ownerDocument || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function' || typeof doc.createElementNS !== 'function') {
    throw new TypeError('renderHerbariumBranch requires a Document with createElement and createElementNS');
  }

  clearContainer(containerEl);

  const ordered = Array.isArray(dailySummaries) ? [...dailySummaries] : [];
  if (ordered.length > 1 && ordered.every((item) => typeof item?.date === 'string')) {
    ordered.sort((a, b) => a.date.localeCompare(b.date));
  }
  const recentDays = ordered.slice(-MAX_ACTIVE_DAYS);
  const notesByDate = normalizeNotesMap(dailyNotes);

  const stage = createHtmlNode(doc, 'div', {
    class: 'lp-herbarium-stage',
  });

  const svg = createSvgNode(doc, 'svg', {
    class: 'lp-herbarium-svg',
    viewBox: `0 0 ${BRANCH_WIDTH} ${BRANCH_HEIGHT}`,
    width: String(BRANCH_WIDTH),
    height: String(BRANCH_HEIGHT),
    fill: 'none',
    role: 'img',
    'aria-label':
      recentDays.length > 0
        ? `最近 ${recentDays.length} 个活跃日的植物标本枝条`
        : '尚未浇水的初始植物标本枝条',
  });

  const points = computeBranchNodes(recentDays.length);
  const stemPath = buildCubicBranchPath(points);

  svg.appendChild(
    createSvgNode(doc, 'path', {
      class: 'lp-branch-stem',
      d: stemPath,
      stroke: 'var(--lp-border-strong, #D5D6CF)',
      'stroke-width': '1.5',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    })
  );

  if (recentDays.length === 0) {
    svg.appendChild(
      createSvgNode(doc, 'circle', {
        class: 'lp-branch-seed-dot',
        cx: '18',
        cy: '48',
        r: '2.4',
        fill: 'var(--lp-bg-card, #FFFFFF)',
        stroke: 'var(--lp-border-strong, #D5D6CF)',
        'stroke-width': '1.25',
      })
    );
    stage.appendChild(svg);
    containerEl.appendChild(stage);
    return stage;
  }

  /** @type {Set<string>} */
  const usedHintIds = new Set();

  recentDays.forEach((day, index) => {
    const { x, y } = points[index];
    const progress = getProgressCount(day);
    const hasProgress = progress > 0;

    /** @type {-1 | 1} */
    let side = index % 2 === 0 ? -1 : 1;
    if (y < 20) side = 1;
    else if (y > 46) side = -1;

    const leafPath = buildLeafPath(x, y, side, hasProgress);
    const leafAttrs = {
      class: hasProgress
        ? 'lp-branch-leaf lp-branch-leaf--filled'
        : 'lp-branch-leaf lp-branch-leaf--bud',
      d: leafPath,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      fill: hasProgress ? 'var(--lp-accent, #4D7C66)' : 'var(--lp-bg-card, #FFFFFF)',
      stroke: hasProgress ? 'var(--lp-accent-ink, #385E4C)' : 'var(--lp-border-strong, #D5D6CF)',
      'stroke-width': hasProgress ? '1' : '1.2',
    };
    if (typeof day?.date === 'string') {
      leafAttrs['data-date'] = day.date;
    }
    leafAttrs['data-progress'] = String(progress);
    svg.appendChild(createSvgNode(doc, 'path', leafAttrs));

    svg.appendChild(
      createSvgNode(doc, 'circle', {
        class: 'lp-branch-node',
        cx: String(x),
        cy: String(y),
        r: '1.5',
        fill: hasProgress ? 'var(--lp-accent-ink, #385E4C)' : 'var(--lp-border-strong, #D5D6CF)',
      })
    );

    const note = typeof day?.date === 'string' ? notesByDate.get(day.date) : undefined;
    if (note) {
      const fruitX = x;
      const fruitY = round2(Math.max(8, Math.min(56, y - side * 5.5)));

      svg.appendChild(
        createSvgNode(doc, 'path', {
          class: 'lp-fruit-stalk',
          d: `M ${x} ${y} L ${fruitX} ${fruitY}`,
          stroke: 'var(--lp-border-strong, #D5D6CF)',
          'stroke-width': '1',
          'stroke-linecap': 'round',
        })
      );

      const dayNum = note.dayNumber ?? day.dayNumber ?? index + 1;
      let hintId = `fruit-hint-${dayNum}`;
      if (usedHintIds.has(hintId)) {
        hintId = `fruit-hint-${dayNum}-${index}`;
      }
      usedHintIds.add(hintId);

      const anchorWrap = createHtmlNode(doc, 'span', {
        class: 'lp-fruit-anchor',
      });
      if (anchorWrap.style) {
        anchorWrap.style.left = `${round2(fruitX - 7)}px`;
        anchorWrap.style.top = `${round2(fruitY - 7)}px`;
      }

      const kindLabel = note.isPruningNote ? '修枝签' : '心愿签';
      const dotBtnAttrs = {
        type: 'button',
        class: note.isPruningNote ? 'lp-fruit-dot lp-fruit-dot--pruning' : 'lp-fruit-dot',
        interestfor: hintId,
        popovertarget: hintId,
        'aria-label': `第 ${dayNum} 天${kindLabel}：${note.aphorism || day.date}`,
      };
      if (typeof day.date === 'string') {
        dotBtnAttrs['data-date'] = day.date;
      }

      const dotBtn = createHtmlNode(doc, 'button', dotBtnAttrs);
      dotBtn.setAttribute('popovertargetaction', 'show');
      if (typeof dotBtn.addEventListener === 'function') {
        dotBtn.addEventListener('click', () => {
          if (typeof onSelectNote === 'function') {
            onSelectNote(note);
          }
        });
      }

      const popoverEl = createHtmlNode(doc, 'div', {
        id: hintId,
        popover: 'hint',
        role: 'tooltip',
        class: 'lp-hint-popover',
      });

      const cardEl = createHtmlNode(doc, 'div', { class: 'lp-hint-card' });

      const metaEl = createHtmlNode(doc, 'div', { class: 'lp-hint-meta' });
      metaEl.textContent = `Day ${dayNum} · ${note.date || day.date}${note.isPruningNote ? ' · 修枝' : ''}`;
      cardEl.appendChild(metaEl);

      const aphorismEl = createHtmlNode(doc, 'p', { class: 'lp-hint-aphorism' });
      aphorismEl.textContent = note.aphorism || '';
      cardEl.appendChild(aphorismEl);

      if (note.subNote) {
        const subEl = createHtmlNode(doc, 'p', { class: 'lp-hint-sub' });
        subEl.textContent = note.subNote;
        cardEl.appendChild(subEl);
      }

      popoverEl.appendChild(cardEl);
      anchorWrap.appendChild(dotBtn);
      anchorWrap.appendChild(popoverEl);
      stage.appendChild(anchorWrap);
    }
  });

  // Ensure SVG sits as first child beneath interactive fruit-dot overlays.
  if (typeof stage.insertBefore === 'function') {
    stage.insertBefore(svg, stage.firstChild || null);
  } else {
    stage.appendChild(svg);
  }

  containerEl.appendChild(stage);
  return stage;
}
