/**
 * 36x36px minimalist sprout companion SVG and 6-mood micro-expression controller.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** @type {readonly ['idle', 'progress', 'firefighting', 'drift', 'avoid', 'recharge']} */
export const SPRITE_MOODS = Object.freeze([
  'idle',
  'progress',
  'firefighting',
  'drift',
  'avoid',
  'recharge',
]);

/** @type {WeakMap<Element, ReturnType<typeof setTimeout>>} */
const activeMoodTimers = new WeakMap();

/**
 * Helper to create an SVG element with attributes via createElementNS.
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
 * Create the 36x36px 1.5px-stroke minimalist sprout sprite SVG element.
 * @param {Document} [doc]
 * @returns {SVGSVGElement}
 */
export function createSproutSprite(doc = globalThis.document) {
  if (!doc || typeof doc.createElementNS !== 'function') {
    throw new TypeError('createSproutSprite requires a Document with createElementNS');
  }

  const svg = /** @type {SVGSVGElement} */ (
    createSvgNode(doc, 'svg', {
      viewBox: '0 0 36 36',
      width: '36',
      height: '36',
      fill: 'none',
      'stroke-width': '1.5',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      class: 'lp-sprite',
      'data-mood': 'idle',
      'aria-hidden': 'true',
    })
  );

  // Top single leaf tilted ~12deg at rest; sage accent stroke.
  const leafGroup = createSvgNode(doc, 'g', {
    class: 'lp-sprite-leaf',
    stroke: 'var(--lp-accent, #4D7C66)',
  });
  leafGroup.appendChild(
    createSvgNode(doc, 'path', {
      class: 'lp-sprite-stem',
      d: 'M18 14 C18 11.6 18.6 9.8 19.5 8.6',
    })
  );
  leafGroup.appendChild(
    createSvgNode(doc, 'path', {
      class: 'lp-sprite-blade',
      d: 'M18.8 10.6 C18.5 7 21.2 4.6 25.2 4.8 C24.8 8.6 22.2 10.9 18.8 10.6 Z',
    })
  );

  // Rounded seed/sprout silhouette and subtle soil baseline.
  const bodyGroup = createSvgNode(doc, 'g', {
    class: 'lp-sprite-body',
    stroke: 'var(--lp-text-primary, #1F2124)',
  });
  bodyGroup.appendChild(
    createSvgNode(doc, 'path', {
      class: 'lp-sprite-outline',
      d: 'M10.5 22.5 C10.5 16.5 13.8 14 18 14 C22.2 14 25.5 16.5 25.5 22.5 C25.5 27.6 22.3 30.2 18 30.2 C13.7 30.2 10.5 27.6 10.5 22.5 Z',
    })
  );
  bodyGroup.appendChild(
    createSvgNode(doc, 'path', {
      class: 'lp-sprite-soil',
      d: 'M13.5 32.2 L22.5 32.2',
      stroke: 'var(--lp-border-strong, #D5D6CF)',
    })
  );

  // Facial expressions layered cleanly so mood switches stay crisp without DOM thrash.
  const eyesGroup = createSvgNode(doc, 'g', {
    class: 'lp-sprite-eyes',
    stroke: 'var(--lp-text-primary, #1F2124)',
  });

  const defaultEyes = createSvgNode(doc, 'g', { class: 'lp-eyes-default' });
  defaultEyes.appendChild(createSvgNode(doc, 'path', { d: 'M14.8 21.1 L14.8 22.4' }));
  defaultEyes.appendChild(createSvgNode(doc, 'path', { d: 'M21.2 21.1 L21.2 22.4' }));

  const progressEyes = createSvgNode(doc, 'g', { class: 'lp-eyes-progress' });
  progressEyes.appendChild(createSvgNode(doc, 'path', { d: 'M13.6 22.2 Q14.8 20.6 16.0 22.2' }));
  progressEyes.appendChild(createSvgNode(doc, 'path', { d: 'M20.0 22.2 Q21.2 20.6 22.4 22.2' }));

  const firefightingEyes = createSvgNode(doc, 'g', { class: 'lp-eyes-firefighting' });
  firefightingEyes.appendChild(createSvgNode(doc, 'path', { d: 'M13.5 21.8 L16.1 21.8' }));
  firefightingEyes.appendChild(createSvgNode(doc, 'path', { d: 'M19.9 21.8 L22.5 21.8' }));

  const rechargeEyes = createSvgNode(doc, 'g', { class: 'lp-eyes-recharge' });
  rechargeEyes.appendChild(createSvgNode(doc, 'path', { d: 'M13.6 21.4 Q14.8 23.0 16.0 21.4' }));
  rechargeEyes.appendChild(createSvgNode(doc, 'path', { d: 'M20.0 21.4 Q21.2 23.0 22.4 21.4' }));

  eyesGroup.appendChild(defaultEyes);
  eyesGroup.appendChild(progressEyes);
  eyesGroup.appendChild(firefightingEyes);
  eyesGroup.appendChild(rechargeEyes);

  svg.appendChild(leafGroup);
  svg.appendChild(bodyGroup);
  svg.appendChild(eyesGroup);

  return svg;
}

/**
 * Trigger a micro-expression mood on the sprout sprite and restore 'idle' after durationMs.
 * @param {Element | null | undefined} svgEl
 * @param {string} [mood='idle']
 * @param {number} [durationMs=460]
 */
export function triggerSpriteMood(svgEl, mood = 'idle', durationMs = 460) {
  if (!svgEl || typeof svgEl.setAttribute !== 'function') return;

  const targetMood = SPRITE_MOODS.includes(/** @type {any} */ (mood)) ? mood : 'idle';

  const prevTimer = activeMoodTimers.get(svgEl);
  if (prevTimer !== undefined) {
    clearTimeout(prevTimer);
    activeMoodTimers.delete(svgEl);
  }

  // Restart CSS animations cleanly when re-triggering the same non-idle mood.
  if (targetMood !== 'idle' && svgEl.getAttribute?.('data-mood') === targetMood) {
    svgEl.setAttribute('data-mood', 'idle');
    svgEl.getBoundingClientRect?.();
  }

  svgEl.setAttribute('data-mood', targetMood);

  if (targetMood !== 'idle' && Number.isFinite(durationMs) && durationMs > 0) {
    const timer = setTimeout(() => {
      activeMoodTimers.delete(svgEl);
      svgEl.setAttribute('data-mood', 'idle');
    }, durationMs);
    if (timer && typeof timer === 'object' && typeof timer.unref === 'function') {
      timer.unref();
    }
    activeMoodTimers.set(svgEl, timer);
  }
}

/** Alias preserved for PLAN.md naming compatibility. */
export const setSpriteMood = triggerSpriteMood;
