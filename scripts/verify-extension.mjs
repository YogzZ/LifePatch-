import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const results = [];

function recordCheck(id, label, ok, detail = '') {
  results.push({ id, label, ok, detail });
}

function relPath(absPath) {
  return path.relative(ROOT, absPath).replace(/\\/g, '/');
}

function lineNumberAt(text, index) {
  if (index <= 0) return 1;
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function listFilesRecursive(dirAbs, exts = ['.js', '.mjs']) {
  if (!fs.existsSync(dirAbs)) return [];
  const out = [];
  const entries = fs.readdirSync(dirAbs, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(full, exts));
    } else if (entry.isFile() && exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function stripHtmlCommentsPreserveLines(html) {
  return html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
}

function parseAttributes(attrSource) {
  const attrs = [];
  let i = 0;
  const len = attrSource.length;
  while (i < len) {
    while (i < len && /\s/.test(attrSource[i])) i++;
    if (i >= len || attrSource[i] === '/') {
      i++;
      continue;
    }
    const nameStart = i;
    while (i < len && !/[\s=/>]/.test(attrSource[i])) i++;
    const name = attrSource.slice(nameStart, i).toLowerCase();
    if (!name) {
      i++;
      continue;
    }
    while (i < len && /\s/.test(attrSource[i])) i++;
    let value = '';
    let hasValue = false;
    if (attrSource[i] === '=') {
      hasValue = true;
      i++;
      while (i < len && /\s/.test(attrSource[i])) i++;
      if (attrSource[i] === '"' || attrSource[i] === "'") {
        const quote = attrSource[i++];
        const valStart = i;
        while (i < len && attrSource[i] !== quote) i++;
        value = attrSource.slice(valStart, i);
        if (attrSource[i] === quote) i++;
      } else {
        const valStart = i;
        while (i < len && !/[\s>]/.test(attrSource[i])) i++;
        value = attrSource.slice(valStart, i);
      }
    }
    attrs.push({ name, value, hasValue });
  }
  return attrs;
}

function parseHtmlOpeningTags(htmlClean) {
  const tags = [];
  let i = 0;
  const len = htmlClean.length;
  while (i < len) {
    const lt = htmlClean.indexOf('<', i);
    if (lt === -1) break;
    const next = htmlClean[lt + 1];
    if (!next || !/[a-zA-Z]/.test(next)) {
      i = lt + 1;
      continue;
    }
    let j = lt + 1;
    while (j < len && /[a-zA-Z0-9:-]/.test(htmlClean[j])) j++;
    const tagName = htmlClean.slice(lt + 1, j).toLowerCase();
    let quote = null;
    while (j < len) {
      const ch = htmlClean[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      j++;
    }
    const attrSource = htmlClean.slice(lt + 1 + tagName.length, j);
    const attrs = parseAttributes(attrSource);
    const attrMap = new Map();
    for (const a of attrs) {
      if (!attrMap.has(a.name)) attrMap.set(a.name, a.value);
    }
    tags.push({
      tagName,
      attrs,
      attrMap,
      start: lt,
      end: j + 1,
      line: lineNumberAt(htmlClean, lt),
    });
    i = j + 1;
  }
  return tags;
}

function stripCssCommentsPreserveLines(css) {
  let out = '';
  let i = 0;
  const len = css.length;
  let quote = null;
  while (i < len) {
    const ch = css[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += css[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && css[i + 1] === '*') {
      out += '  ';
      i += 2;
      while (i < len && !(css[i] === '*' && css[i + 1] === '/')) {
        out += css[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < len) {
        out += '  ';
        i += 2;
      }
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function parseCssBlocks(cssClean) {
  const root = { selector: ':root-sheet', ancestors: [], ownDecls: [], children: [], startLine: 1 };
  const stack = [root];
  let buf = '';
  let bufStartIdx = 0;
  let quote = null;

  function flushDeclaration(rawText, startIdx) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const colon = trimmed.indexOf(':');
    if (colon === -1) return;
    const prop = trimmed.slice(0, colon).trim().toLowerCase();
    const value = trimmed.slice(colon + 1).trim();
    const current = stack[stack.length - 1];
    current.ownDecls.push({
      prop,
      value,
      raw: trimmed,
      line: lineNumberAt(cssClean, startIdx + rawText.search(/\S|$/)),
    });
  }

  for (let i = 0; i < cssClean.length; i++) {
    const ch = cssClean[i];
    if (quote) {
      buf += ch;
      if (ch === '\\' && i + 1 < cssClean.length) {
        buf += cssClean[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      if (!buf.trim()) bufStartIdx = i;
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '{') {
      const selector = buf.trim();
      const parent = stack[stack.length - 1];
      const block = {
        selector,
        ancestors: parent === root ? [] : [...parent.ancestors, parent.selector],
        ownDecls: [],
        children: [],
        startLine: lineNumberAt(cssClean, bufStartIdx),
      };
      parent.children.push(block);
      stack.push(block);
      buf = '';
      bufStartIdx = i + 1;
      continue;
    }
    if (ch === ';') {
      flushDeclaration(buf, bufStartIdx);
      buf = '';
      bufStartIdx = i + 1;
      continue;
    }
    if (ch === '}') {
      flushDeclaration(buf, bufStartIdx);
      buf = '';
      bufStartIdx = i + 1;
      if (stack.length > 1) stack.pop();
      continue;
    }
    if (!buf.trim() && !/\s/.test(ch)) bufStartIdx = i;
    buf += ch;
  }
  return root;
}

function collectCssBlocks(node, out = []) {
  for (const child of node.children) {
    out.push(child);
    collectCssBlocks(child, out);
  }
  return out;
}

const REGEX_PREV_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'default',
  'typeof',
  'void',
  'delete',
  'in',
  'instanceof',
  'of',
  'await',
  'yield',
  'new',
  'else',
  'do',
]);

function scanJs(src) {
  const len = src.length;
  const noComments = [];
  const codeOnly = [];
  const comments = [];
  const templateBraceStack = [];
  let i = 0;
  let canStartRegex = true;

  function pushBoth(ch) {
    noComments.push(ch);
    codeOnly.push(ch);
  }

  function pushCommentSpace(ch) {
    const keep = ch === '\n' ? '\n' : ' ';
    noComments.push(keep);
    codeOnly.push(keep);
  }

  function scanTemplateLiteralText() {
    while (i < len) {
      const ch = src[i];
      if (ch === '\\' && i + 1 < len) {
        noComments.push(ch, src[i + 1]);
        codeOnly.push(ch === '\n' ? '\n' : ' ', src[i + 1] === '\n' ? '\n' : ' ');
        i += 2;
        continue;
      }
      if (ch === '`') {
        noComments.push('`');
        codeOnly.push('`');
        i++;
        canStartRegex = false;
        return;
      }
      if (ch === '$' && src[i + 1] === '{') {
        pushBoth('$');
        pushBoth('{');
        i += 2;
        templateBraceStack.push(0);
        canStartRegex = true;
        return;
      }
      noComments.push(ch);
      codeOnly.push(ch === '\n' ? '\n' : ' ');
      i++;
    }
  }

  while (i < len) {
    const ch = src[i];
    const next = src[i + 1];

    if (ch === '/' && next === '/') {
      const startIdx = i;
      pushCommentSpace(ch);
      pushCommentSpace(next);
      i += 2;
      while (i < len && src[i] !== '\n') {
        pushCommentSpace(src[i]);
        i++;
      }
      comments.push({ line: lineNumberAt(src, startIdx), text: src.slice(startIdx, i) });
      continue;
    }

    if (ch === '/' && next === '*') {
      const startIdx = i;
      pushCommentSpace(ch);
      pushCommentSpace(next);
      i += 2;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) {
        pushCommentSpace(src[i]);
        i++;
      }
      if (i < len) {
        pushCommentSpace(src[i]);
        pushCommentSpace(src[i + 1]);
        i += 2;
      }
      comments.push({ line: lineNumberAt(src, startIdx), text: src.slice(startIdx, i) });
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      pushBoth(ch);
      i++;
      while (i < len) {
        const sc = src[i];
        if (sc === '\\' && i + 1 < len) {
          noComments.push(sc, src[i + 1]);
          codeOnly.push(sc === '\n' ? '\n' : ' ', src[i + 1] === '\n' ? '\n' : ' ');
          i += 2;
          continue;
        }
        if (sc === quote) {
          pushBoth(sc);
          i++;
          break;
        }
        noComments.push(sc);
        codeOnly.push(sc === '\n' ? '\n' : ' ');
        i++;
      }
      canStartRegex = false;
      continue;
    }

    if (ch === '`') {
      pushBoth('`');
      i++;
      scanTemplateLiteralText();
      continue;
    }

    if (ch === '/' && canStartRegex) {
      pushBoth('/');
      i++;
      let inClass = false;
      while (i < len) {
        const rc = src[i];
        if (rc === '\\' && i + 1 < len) {
          noComments.push(rc, src[i + 1]);
          codeOnly.push(' ', ' ');
          i += 2;
          continue;
        }
        if (rc === '[') inClass = true;
        else if (rc === ']' && inClass) inClass = false;
        else if (rc === '/' && !inClass) {
          pushBoth('/');
          i++;
          while (i < len && /[a-z]/i.test(src[i])) {
            pushBoth(src[i]);
            i++;
          }
          break;
        } else if (rc === '\n') {
          pushBoth(rc);
          i++;
          break;
        }
        noComments.push(rc);
        codeOnly.push(' ');
        i++;
      }
      canStartRegex = false;
      continue;
    }

    if (ch === '{' && templateBraceStack.length > 0) {
      templateBraceStack[templateBraceStack.length - 1]++;
      pushBoth(ch);
      i++;
      canStartRegex = true;
      continue;
    }

    if (ch === '}' && templateBraceStack.length > 0) {
      if (templateBraceStack[templateBraceStack.length - 1] === 0) {
        templateBraceStack.pop();
        pushBoth(ch);
        i++;
        scanTemplateLiteralText();
        continue;
      }
      templateBraceStack[templateBraceStack.length - 1]--;
      pushBoth(ch);
      i++;
      canStartRegex = false;
      continue;
    }

    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[a-zA-Z0-9_$]/.test(src[j])) j++;
      const word = src.slice(i, j);
      for (let k = i; k < j; k++) pushBoth(src[k]);
      i = j;
      canStartRegex = REGEX_PREV_KEYWORDS.has(word);
      continue;
    }

    if (/[0-9]/.test(ch)) {
      pushBoth(ch);
      i++;
      while (i < len && /[0-9a-fA-FxXoObBn._]/.test(src[i])) {
        pushBoth(src[i]);
        i++;
      }
      canStartRegex = false;
      continue;
    }

    pushBoth(ch);
    if (!/\s/.test(ch)) {
      canStartRegex = '([{:;,=!&|?+-*%^~<>'.includes(ch);
    }
    i++;
  }

  return {
    noComments: noComments.join(''),
    codeOnly: codeOnly.join(''),
    comments,
  };
}

const CJK_COMMENT_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3001-\u303F\uFF01-\uFF5E]/;

function extractCssComments(src) {
  const comments = [];
  const len = src.length;
  let i = 0;
  while (i < len) {
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      while (i < len) {
        if (src[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (src[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      const startIdx = i;
      i += 2;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) {
        i++;
      }
      if (i < len) i += 2;
      comments.push({ line: lineNumberAt(src, startIdx), text: src.slice(startIdx, i) });
      continue;
    }
    i++;
  }
  return comments;
}

function extractHtmlComments(src) {
  const comments = [];
  const len = src.length;
  let i = 0;
  while (i < len) {
    if (src.startsWith('<!--', i)) {
      const startIdx = i;
      const endIdx = src.indexOf('-->', i + 4);
      i = endIdx === -1 ? len : endIdx + 3;
      comments.push({ line: lineNumberAt(src, startIdx), text: src.slice(startIdx, i) });
      continue;
    }
    if (src[i] === '<') {
      i++;
      let quote = '';
      while (i < len) {
        const c = src[i];
        if (quote) {
          if (c === quote) quote = '';
        } else if (c === '"' || c === "'") {
          quote = c;
        } else if (c === '>') {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    i++;
  }
  return comments;
}

function findCjkCommentErrors(rel, comments, errors) {
  for (const comment of comments) {
    if (CJK_COMMENT_RE.test(comment.text)) {
      errors.push(`${rel}:${comment.line} non-English CJK character in code comment`);
    }
  }
}

function extractBraceBlock(text, openBraceIdx) {
  let depth = 0;
  for (let i = openBraceIdx; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) {
        return text.slice(openBraceIdx, i + 1);
      }
    }
  }
  return null;
}

function findEnclosingFunctionOpenBrace(codeOnly, idx) {
  let depth = 0;
  const controlKeywords = new Set(['if', 'for', 'while', 'switch', 'catch', 'with']);
  const bareKeywords = new Set(['try', 'else', 'finally', 'do']);

  for (let i = idx - 1; i >= 0; i--) {
    const ch = codeOnly[i];
    if (ch === '}') {
      depth++;
    } else if (ch === '{') {
      if (depth > 0) {
        depth--;
        continue;
      }
      // Step out into candidate block opening `{` at index `i`.
      const before = codeOnly.slice(0, i).trimEnd();
      if (before.endsWith('=>')) return i;
      const lastWordMatch = before.match(/([a-zA-Z_$][a-zA-Z0-9_$]*)\s*$/);
      if (lastWordMatch && bareKeywords.has(lastWordMatch[1])) {
        continue;
      }
      if (before.endsWith(')')) {
        let pDepth = 0;
        let pStart = before.length - 1;
        for (; pStart >= 0; pStart--) {
          if (before[pStart] === ')') pDepth++;
          else if (before[pStart] === '(') {
            pDepth--;
            if (pDepth === 0) break;
          }
        }
        const beforeParen = before.slice(0, pStart).trimEnd();
        const kwMatch = beforeParen.match(/([a-zA-Z_$][a-zA-Z0-9_$]*)$/);
        if (kwMatch && controlKeywords.has(kwMatch[1])) {
          continue;
        }
        return i;
      }
    }
  }
  return -1;
}

/* ---------------- CHECK A: manifest.json ---------------- */
function checkManifest() {
  const manifestPath = path.join(ROOT, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    recordCheck('A', 'manifest.json exists and valid MV3', false, 'manifest.json missing');
    return null;
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    recordCheck('A', 'manifest.json valid JSON', false, `JSON parse error: ${err.message}`);
    return null;
  }

  const errors = [];
  if (manifest.manifest_version !== 3) {
    errors.push(`manifest_version expected 3, got ${JSON.stringify(manifest.manifest_version)}`);
  }
  if (manifest.minimum_chrome_version !== '135') {
    errors.push(`minimum_chrome_version expected "135", got ${JSON.stringify(manifest.minimum_chrome_version)}`);
  }

  const expectedPerms = ['storage', 'alarms', 'notifications'];
  const actualPerms = Array.isArray(manifest.permissions) ? manifest.permissions : null;
  if (
    !actualPerms ||
    actualPerms.length !== expectedPerms.length ||
    !expectedPerms.every((p) => actualPerms.includes(p))
  ) {
    errors.push(`permissions must strictly be ${JSON.stringify(expectedPerms)}, got ${JSON.stringify(manifest.permissions)}`);
  }

  const optHosts = Array.isArray(manifest.optional_host_permissions) ? manifest.optional_host_permissions : [];
  const requiredOptHosts = ['https://*/*', 'http://localhost/*', 'http://127.0.0.1/*'];
  for (const pattern of requiredOptHosts) {
    if (!optHosts.includes(pattern)) {
      errors.push(`optional_host_permissions must include "${pattern}", got ${JSON.stringify(manifest.optional_host_permissions)}`);
    }
  }
  for (const pattern of optHosts) {
    if (!requiredOptHosts.includes(pattern)) {
      errors.push(`optional_host_permissions entry "${pattern}" is outside the allowed BYOK set ${JSON.stringify(requiredOptHosts)}`);
    }
  }

  const forbiddenTopKeys = ['content_scripts', 'browser_action', 'page_action', 'host_permissions'];
  for (const key of forbiddenTopKeys) {
    if (key in manifest) errors.push(`forbidden top-level key "${key}" present`);
  }

  const forbiddenPerms = new Set([
    'tabs',
    'activeTab',
    'scripting',
    'history',
    'bookmarks',
    '<all_urls>',
    'content_scripts',
    'browser_action',
    'aiLanguageModelOriginTrial',
  ]);
  for (const field of ['permissions', 'optional_permissions', 'optional_host_permissions', 'host_permissions']) {
    if (Array.isArray(manifest[field])) {
      for (const entry of manifest[field]) {
        if (forbiddenPerms.has(entry)) errors.push(`forbidden permission "${entry}" in ${field}`);
      }
    }
  }

  const mustExistPaths = [];
  if (!manifest.background?.service_worker || typeof manifest.background.service_worker !== 'string') {
    errors.push('background.service_worker missing');
  } else {
    mustExistPaths.push(['background.service_worker', manifest.background.service_worker]);
    if (manifest.background.type !== 'module') {
      errors.push(`background.type expected "module", got ${JSON.stringify(manifest.background.type)}`);
    }
  }

  if (!manifest.action?.default_popup || typeof manifest.action.default_popup !== 'string') {
    errors.push('action.default_popup missing');
  } else {
    mustExistPaths.push(['action.default_popup', manifest.action.default_popup]);
  }

  const iconSizes = ['16', '48', '128'];
  if (!manifest.icons || typeof manifest.icons !== 'object') {
    errors.push('manifest.icons missing');
  } else {
    for (const s of iconSizes) {
      if (typeof manifest.icons[s] !== 'string') errors.push(`manifest.icons["${s}"] missing`);
    }
    for (const [k, v] of Object.entries(manifest.icons)) {
      mustExistPaths.push([`icons.${k}`, v]);
    }
  }

  const defaultIcon = manifest.action?.default_icon;
  if (!defaultIcon) {
    errors.push('action.default_icon missing');
  } else if (typeof defaultIcon === 'string') {
    mustExistPaths.push(['action.default_icon', defaultIcon]);
  } else if (typeof defaultIcon === 'object') {
    for (const s of iconSizes) {
      if (typeof defaultIcon[s] !== 'string') errors.push(`action.default_icon["${s}"] missing`);
    }
    for (const [k, v] of Object.entries(defaultIcon)) {
      mustExistPaths.push([`action.default_icon.${k}`, v]);
    }
  }

  for (const [label, rel] of mustExistPaths) {
    if (typeof rel !== 'string') {
      errors.push(`${label} is not a string path`);
      continue;
    }
    const target = path.resolve(ROOT, rel);
    if (!target.startsWith(ROOT + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
      errors.push(`referenced path for ${label} missing on disk: ${rel}`);
    }
  }

  if (manifest.default_locale !== 'en') {
    errors.push(`default_locale expected "en", got ${JSON.stringify(manifest.default_locale)}`);
  }

  const localeFiles = {
    en: path.join(ROOT, '_locales/en/messages.json'),
    zh_CN: path.join(ROOT, '_locales/zh_CN/messages.json'),
  };
  const parsedLocales = {};
  for (const [loc, locPath] of Object.entries(localeFiles)) {
    if (!fs.existsSync(locPath) || !fs.statSync(locPath).isFile()) {
      errors.push(`_locales/${loc}/messages.json missing`);
      continue;
    }
    try {
      const data = JSON.parse(fs.readFileSync(locPath, 'utf8'));
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        errors.push(`_locales/${loc}/messages.json must be a JSON object`);
      } else {
        parsedLocales[loc] = data;
      }
    } catch (err) {
      errors.push(`_locales/${loc}/messages.json invalid JSON: ${err.message}`);
    }
  }

  const msgTokens = new Set();
  const collectMsgTokens = (val) => {
    if (typeof val === 'string') {
      const re = /__MSG_([a-zA-Z0-9_@]+)__/g;
      let match;
      while ((match = re.exec(val)) !== null) {
        msgTokens.add(match[1]);
      }
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) collectMsgTokens(item);
      return;
    }
    if (val && typeof val === 'object') {
      for (const v of Object.values(val)) collectMsgTokens(v);
    }
  };
  collectMsgTokens(manifest);

  for (const field of [
    ['manifest.name', manifest.name, '__MSG_extName__'],
    ['manifest.description', manifest.description, '__MSG_extDescription__'],
    ['manifest.action.default_title', manifest.action?.default_title, '__MSG_extActionTitle__'],
  ]) {
    if (field[1] !== field[2]) {
      errors.push(`${field[0]} expected ${JSON.stringify(field[2])}, got ${JSON.stringify(field[1])}`);
    }
  }

  for (const token of msgTokens) {
    for (const loc of Object.keys(localeFiles)) {
      const dict = parsedLocales[loc];
      if (!dict) continue;
      const entry = dict[token];
      if (!entry || typeof entry.message !== 'string' || !entry.message.trim()) {
        errors.push(`__MSG_${token}__ missing non-empty message in _locales/${loc}/messages.json`);
      }
    }
  }

  recordCheck('A', 'manifest.json MV3 permissions & paths', errors.length === 0, errors.join('; '));
  return manifest;
}

/* ---------------- CHECK B: PNG Icons ---------------- */
function checkIcons() {
  const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const sizes = [16, 48, 128];
  const errors = [];

  for (const size of sizes) {
    const iconRel = `icons/icon-${size}.png`;
    const iconAbs = path.join(ROOT, iconRel);
    if (!fs.existsSync(iconAbs)) {
      errors.push(`${iconRel} missing`);
      continue;
    }
    const buf = fs.readFileSync(iconAbs);
    if (buf.length < 24) {
      errors.push(`${iconRel} too small (${buf.length} bytes)`);
      continue;
    }
    if (!buf.subarray(0, 8).equals(PNG_MAGIC)) {
      errors.push(`${iconRel} invalid PNG magic bytes`);
      continue;
    }
    const ihdr = buf.toString('ascii', 12, 16);
    if (ihdr !== 'IHDR') {
      errors.push(`${iconRel} missing IHDR chunk (got ${ihdr})`);
      continue;
    }
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width !== size || height !== size) {
      errors.push(`${iconRel} dimensions ${width}x${height} !== ${size}x${size}`);
    }
  }

  recordCheck('B', 'icons/icon-{16,48,128}.png magic + IHDR sizes', errors.length === 0, errors.join('; '));
}

/* ---------------- CHECK C: popup/popup.html ---------------- */
function checkPopupHtml() {
  const htmlPath = path.join(ROOT, 'popup/popup.html');
  if (!fs.existsSync(htmlPath)) {
    recordCheck('C', 'popup/popup.html CSP & modern HTML', false, 'popup/popup.html missing');
    return;
  }
  const rawHtml = fs.readFileSync(htmlPath, 'utf8');
  const cleanHtml = stripHtmlCommentsPreserveLines(rawHtml);
  const errors = [];

  const headMatch = cleanHtml.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i);
  if (!headMatch) {
    errors.push('<head> section missing');
  } else {
    const headTags = parseHtmlOpeningTags(headMatch[1]);
    const colorSchemeMeta = headTags.find(
      (t) =>
        t.tagName === 'meta' &&
        (t.attrMap.get('name') || '').toLowerCase() === 'color-scheme' &&
        (t.attrMap.get('content') || '').trim().replace(/\s+/g, ' ').toLowerCase() === 'light dark',
    );
    const firstStylesheet = headTags.find(
      (t) =>
        t.tagName === 'link' &&
        (t.attrMap.get('rel') || '')
          .toLowerCase()
          .split(/\s+/)
          .includes('stylesheet'),
    );
    if (!colorSchemeMeta) {
      errors.push('<meta name="color-scheme" content="light dark"> missing in <head>');
    } else if (firstStylesheet && colorSchemeMeta.start > firstStylesheet.start) {
      errors.push('<meta name="color-scheme" content="light dark"> must appear BEFORE <link rel="stylesheet">');
    }
  }

  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let scriptMatch;
  while ((scriptMatch = scriptRe.exec(cleanHtml)) !== null) {
    const attrs = parseAttributes(scriptMatch[1]);
    const hasSrc = attrs.some((a) => a.name === 'src' && a.value.trim().length > 0);
    const body = scriptMatch[2].trim();
    const line = lineNumberAt(cleanHtml, scriptMatch.index);
    if (body.length > 0) {
      errors.push(`popup/popup.html:${line} inline <script> body forbidden`);
    }
    if (!hasSrc) {
      errors.push(`popup/popup.html:${line} <script> without src forbidden`);
    }
  }

  const allTags = parseHtmlOpeningTags(cleanHtml);
  const dialogs = [];
  for (const tag of allTags) {
    for (const attr of tag.attrs) {
      if (/^on[a-z]+$/i.test(attr.name)) {
        errors.push(`popup/popup.html:${tag.line} inline event attribute "${attr.name}=" forbidden on <${tag.tagName}>`);
      }
    }
    if (tag.attrMap.has('popovertarget') && tag.attrMap.has('commandfor')) {
      errors.push(`popup/popup.html:${tag.line} <${tag.tagName}> mixes popovertarget and commandfor`);
    }
    if (tag.tagName === 'dialog') {
      dialogs.push(tag);
      if (tag.attrMap.get('closedby') !== 'any') {
        errors.push(`popup/popup.html:${tag.line} <dialog> missing closedby="any"`);
      }
    }
  }
  if (dialogs.length === 0) {
    errors.push('popup/popup.html has zero <dialog> elements');
  }

  recordCheck('C', 'popup/popup.html color-scheme, CSP, dialogs & invokers', errors.length === 0, errors.join('; '));
}

/* ---------------- CHECK D: popup/popup.css ---------------- */
function checkPopupCss() {
  const cssPath = path.join(ROOT, 'popup/popup.css');
  if (!fs.existsSync(cssPath)) {
    recordCheck('D', 'popup/popup.css invariants', false, 'popup/popup.css missing');
    return;
  }
  const rawCss = fs.readFileSync(cssPath, 'utf8');
  const cssClean = stripCssCommentsPreserveLines(rawCss);
  const rawLines = rawCss.split('\n');
  const cleanLines = cssClean.split('\n');
  const root = parseCssBlocks(cssClean);
  const blocks = collectCssBlocks(root);
  const errors = [];

  let allowDiscreteCount = 0;
  let fieldSizingCount = 0;
  let positionAreaCount = 0;
  let translateZeroCount = 0;

  for (const block of blocks) {
    const selectorParts = block.selector
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const isUniversalSelector = selectorParts.some(
      (part) => part === '*' || part === '*::before' || part === '*::after',
    );

    let lastOtherTransitionIdx = -1;
    let hasFieldSizingContent = false;
    let hasWidth100 = false;

    for (let idx = 0; idx < block.ownDecls.length; idx++) {
      const decl = block.ownDecls[idx];
      if (/^transition(?:-property)?$/.test(decl.prop) && /\bscrollbar-color\b/i.test(decl.value)) {
        errors.push(`popup/popup.css:${decl.line} transition must NOT touch scrollbar-color`);
      }
      if (decl.prop === 'transition' && /\ballow-discrete\b/i.test(decl.value)) {
        errors.push(`popup/popup.css:${decl.line} transition shorthand must NOT embed allow-discrete`);
      }
      if (/^transition(?:-(?:property|duration|timing-function|delay))?$/.test(decl.prop)) {
        lastOtherTransitionIdx = idx;
      }
      if (decl.prop === 'transition-behavior' && /^allow-discrete(?:\s*!important)?$/i.test(decl.value)) {
        allowDiscreteCount++;
        const lineText = (cleanLines[decl.line - 1] ?? rawLines[decl.line - 1] ?? '').trim();
        if (!/^transition-behavior\s*:\s*allow-discrete(?:\s*!important)?\s*;$/i.test(lineText)) {
          errors.push(`popup/popup.css:${decl.line} transition-behavior: allow-discrete must stand on its own line`);
        }
        if (lastOtherTransitionIdx !== -1 && idx < lastOtherTransitionIdx) {
          errors.push(`popup/popup.css:${decl.line} transition-behavior: allow-discrete must come AFTER other transition-* props`);
        }
      }

      if (isUniversalSelector && decl.prop === 'text-wrap' && /\bbalance\b/i.test(decl.value)) {
        errors.push(`popup/popup.css:${decl.line} text-wrap: balance forbidden inside * global rule`);
      }
      if (isUniversalSelector && decl.prop === 'animation-duration' && /0\.01ms/i.test(decl.value)) {
        errors.push(`popup/popup.css:${decl.line} * { animation-duration: 0.01ms } forbidden`);
      }

      if (decl.prop === 'field-sizing' && /\bcontent\b/i.test(decl.value)) {
        fieldSizingCount++;
        hasFieldSizingContent = true;
      }
      if (decl.prop === 'width' && /^100%(?:\s*!important)?$/i.test(decl.value)) {
        hasWidth100 = true;
      }

      if (decl.prop === 'position-area' && /\bblock-start\b/i.test(decl.value)) {
        positionAreaCount++;
        const inSupports = block.ancestors.some(
          (a) => /^@supports\b/i.test(a) && !/^@supports\s+not\b/i.test(a) && /position-area\s*:\s*block-start/i.test(a),
        );
        if (!inSupports) {
          errors.push(`popup/popup.css:${decl.line} position-area: block-start must be wrapped in @supports`);
        }
      }

      if (decl.prop === 'translate' && /^0(?:\s+0){1,2}$/.test(decl.value)) {
        translateZeroCount++;
      }
    }

    if (hasFieldSizingContent && !hasWidth100) {
      errors.push(`popup/popup.css:${block.startLine} field-sizing: content must be paired with width: 100%`);
    }
  }

  if (allowDiscreteCount === 0) {
    errors.push('popup/popup.css missing standalone transition-behavior: allow-discrete');
  }
  if (fieldSizingCount === 0) {
    errors.push('popup/popup.css missing field-sizing: content');
  }
  if (positionAreaCount === 0) {
    errors.push('popup/popup.css missing position-area: block-start inside @supports');
  }
  if (translateZeroCount === 0) {
    errors.push('popup/popup.css missing translate: 0 0 baseline');
  }
  if (!/@media\s*\(\s*prefers-reduced-motion\b/i.test(cssClean)) {
    errors.push('popup/popup.css missing @media (prefers-reduced-motion ...)');
  }
  if (/\*\s*\{[^}]*animation-duration\s*:\s*0\.01ms/i.test(cssClean)) {
    errors.push('popup/popup.css contains forbidden * { animation-duration: 0.01ms ... }');
  }

  recordCheck('D', 'popup/popup.css modern web primitives & motion rules', errors.length === 0, errors.join('; '));
}

/* ---------------- CHECK E: JS Static Rules ---------------- */
async function checkJsRules() {
  const errors = [];
  const requiredDirs = ['background', 'data', 'engine', 'popup'];
  const allJsFiles = [];

  for (const dir of requiredDirs) {
    const dirAbs = path.join(ROOT, dir);
    if (!fs.existsSync(dirAbs)) {
      errors.push(`required directory ${dir}/ missing`);
      continue;
    }
    const files = listFilesRecursive(dirAbs);
    if (files.length === 0) errors.push(`directory ${dir}/ has no JS files`);
    allJsFiles.push(...files);
  }

  const scanned = new Map();
  for (const abs of allJsFiles) {
    const raw = fs.readFileSync(abs, 'utf8');
    const { noComments, codeOnly, comments } = scanJs(raw);
    const rel = relPath(abs);
    scanned.set(rel, { raw, noComments, codeOnly, comments });

    // 1. Zero .innerHTML
    const innerHtmlRe = /\.innerHTML\b|\[\s*['"`]innerHTML['"`]\s*\]/g;
    let m;
    while ((m = innerHtmlRe.exec(noComments)) !== null) {
      errors.push(`${rel}:${lineNumberAt(noComments, m.index)} forbidden .innerHTML usage`);
    }

    // 2. Zero toISOString().split('T')[0] (or .slice(0, 10))
    const isoDateRe = /toISOString\s*\(\s*\)\s*\.\s*(?:split\s*\(\s*['"`]T['"`]\s*\)|slice\s*\(\s*0\s*,\s*10\s*\))/g;
    while ((m = isoDateRe.exec(noComments)) !== null) {
      errors.push(`${rel}:${lineNumberAt(noComments, m.index)} forbidden UTC date slice/split on toISOString()`);
    }

    // 3. Zero window.ai / self.ai / globalThis.ai / aiLanguageModelOriginTrial
    const legacyAiRe = /\b(?:window|self|globalThis)\s*\.\s*ai\b|\baiLanguageModelOriginTrial\b/g;
    while ((m = legacyAiRe.exec(noComments)) !== null) {
      errors.push(`${rel}:${lineNumberAt(noComments, m.index)} forbidden legacy AI API (${m[0]})`);
    }

    // 4. Zero document/window in data/* and engine/*
    if (rel.startsWith('data/') || rel.startsWith('engine/')) {
      const domIdentRe = /(?<![.\w$])\b(?:document|window)\b/g;
      while ((m = domIdentRe.exec(codeOnly)) !== null) {
        errors.push(`${rel}:${lineNumberAt(codeOnly, m.index)} forbidden DOM identifier "${m[0]}" in ${rel.split('/')[0]}/*`);
      }
      const domBracketRe = /\b(?:globalThis|self)\s*\[\s*['"`](?:document|window)['"`]\s*\]|['"`](?:document|window)['"`]\s+in\s+(?:globalThis|self)\b/g;
      while ((m = domBracketRe.exec(noComments)) !== null) {
        errors.push(`${rel}:${lineNumberAt(noComments, m.index)} forbidden DOM lookup in ${rel.split('/')[0]}/*`);
      }
    }
  }

  // 5. Zero maxLength in buildDailyNoteSchema (engine/ai-bridge.js)
  const aiBridge = scanned.get('engine/ai-bridge.js');
  if (!aiBridge) {
    errors.push('engine/ai-bridge.js missing');
  } else {
    const fnMatch = /(?:export\s+)?function\s+buildDailyNoteSchema\b|\bbuildDailyNoteSchema\s*=\s*(?:\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>/.exec(
      aiBridge.noComments,
    );
    if (!fnMatch) {
      errors.push('engine/ai-bridge.js missing buildDailyNoteSchema');
    } else {
      const braceIdx = aiBridge.noComments.indexOf('{', fnMatch.index);
      const body = braceIdx !== -1 ? extractBraceBlock(aiBridge.noComments, braceIdx) : null;
      if (!body) {
        errors.push('engine/ai-bridge.js could not extract buildDailyNoteSchema body');
      } else if (/maxLength/.test(body)) {
        errors.push('engine/ai-bridge.js buildDailyNoteSchema must NOT contain maxLength');
      }
    }
    try {
      const mod = await import(pathToFileURL(path.join(ROOT, 'engine/ai-bridge.js')).href);
      if (typeof mod.buildDailyNoteSchema !== 'function') {
        errors.push('engine/ai-bridge.js does not export buildDailyNoteSchema function');
      } else {
        for (const mode of [false, true]) {
          const schemaStr = JSON.stringify(mod.buildDailyNoteSchema(mode));
          if (schemaStr.includes('maxLength')) {
            errors.push(`engine/ai-bridge.js buildDailyNoteSchema(${mode}) JSON contains maxLength`);
          }
        }
      }
    } catch (err) {
      errors.push(`engine/ai-bridge.js failed import for schema verification: ${err.message}`);
    }
  }

  // 6 & 7. popup/popup.js: IME guard + zero await before chrome.permissions.request
  const popupJs = scanned.get('popup/popup.js');
  if (!popupJs) {
    errors.push('popup/popup.js missing');
  } else {
    if (!popupJs.noComments.includes('isComposing') || !/keyCode\s*===\s*229/.test(popupJs.noComments)) {
      errors.push('popup/popup.js missing IME guard (isComposing + keyCode === 229)');
    }

    const permRe = /\bchrome\s*\.\s*permissions\s*\.\s*request\b/g;
    const permMatches = [...popupJs.codeOnly.matchAll(permRe)];
    if (permMatches.length === 0) {
      errors.push('popup/popup.js missing chrome.permissions.request');
    } else {
      for (const pm of permMatches) {
        const callIdx = pm.index;
        const fnOpenIdx = findEnclosingFunctionOpenBrace(popupJs.codeOnly, callIdx);
        if (fnOpenIdx === -1) {
          errors.push(`popup/popup.js:${lineNumberAt(popupJs.codeOnly, callIdx)} could not resolve enclosing handler for chrome.permissions.request`);
          continue;
        }
        const sliceBeforeCall = popupJs.codeOnly
          .slice(fnOpenIdx + 1, callIdx)
          .replace(/\bawait\s*$/, '');
        if (/\bawait\b/.test(sliceBeforeCall)) {
          errors.push(
            `popup/popup.js:${lineNumberAt(popupJs.codeOnly, callIdx)} await found BEFORE chrome.permissions.request (consumes user gesture)`,
          );
        }

        // If inside a named helper function, check all call sites of that helper too.
        const headerBefore = popupJs.codeOnly.slice(Math.max(0, fnOpenIdx - 180), fnOpenIdx);
        const namedFn = headerBefore.match(/function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*$/);
        if (namedFn) {
          const helperName = namedFn[1];
          const callSiteRe = new RegExp(`\\b${helperName}\\s*\\(`, 'g');
          let cm;
          while ((cm = callSiteRe.exec(popupJs.codeOnly)) !== null) {
            if (cm.index <= fnOpenIdx && cm.index >= fnOpenIdx - 180) continue;
            const callerOpen = findEnclosingFunctionOpenBrace(popupJs.codeOnly, cm.index);
            if (callerOpen !== -1) {
              const callerSlice = popupJs.codeOnly
                .slice(callerOpen + 1, cm.index)
                .replace(/\bawait\s*$/, '');
              if (/\bawait\b/.test(callerSlice)) {
                errors.push(
                  `popup/popup.js:${lineNumberAt(popupJs.codeOnly, cm.index)} await before helper "${helperName}" calling chrome.permissions.request`,
                );
              }
            }
          }
        }
      }
    }
  }

  // 8. popovertargetaction="show" in popup/components/herbarium-branch.js
  const herbarium = scanned.get('popup/components/herbarium-branch.js');
  if (!herbarium) {
    errors.push('popup/components/herbarium-branch.js missing');
  } else {
    const hasShowAction =
      /setAttribute\s*\(\s*['"]popovertargetaction['"]\s*,\s*['"]show['"]\s*\)/.test(herbarium.noComments) ||
      /popovertargetaction\s*=\s*['"]show['"]/.test(herbarium.noComments);
    if (!hasShowAction) {
      errors.push('popup/components/herbarium-branch.js missing popovertargetaction="show"');
    }
  }

  // 9. No setTimeout / setInterval in background/service-worker.js
  const sw = scanned.get('background/service-worker.js');
  if (!sw) {
    errors.push('background/service-worker.js missing');
  } else {
    const timerRe = /\b(?:setTimeout|setInterval)\b/g;
    let tm;
    while ((tm = timerRe.exec(sw.codeOnly)) !== null) {
      errors.push(`background/service-worker.js:${lineNumberAt(sw.codeOnly, tm.index)} forbidden ${tm[0]} in MV3 service worker`);
    }
  }

  // 10. English-first code comments audit across source & test files
  const commentAuditDirs = ['background', 'data', 'engine', 'popup', 'scripts', 'tests'];
  for (const dir of commentAuditDirs) {
    const dirAbs = path.join(ROOT, dir);
    for (const abs of listFilesRecursive(dirAbs, ['.js', '.mjs'])) {
      const rel = relPath(abs);
      const existing = scanned.get(rel);
      const comments = existing ? existing.comments : scanJs(fs.readFileSync(abs, 'utf8')).comments;
      findCjkCommentErrors(rel, comments, errors);
    }
    for (const abs of listFilesRecursive(dirAbs, ['.css'])) {
      const rel = relPath(abs);
      findCjkCommentErrors(rel, extractCssComments(fs.readFileSync(abs, 'utf8')), errors);
    }
    for (const abs of listFilesRecursive(dirAbs, ['.html'])) {
      const rel = relPath(abs);
      findCjkCommentErrors(rel, extractHtmlComments(fs.readFileSync(abs, 'utf8')), errors);
    }
  }

  recordCheck('E', 'JS static MV3 / DOM / IME / AI / gesture rules', errors.length === 0, errors.join('; '));
}

/* ---------------- CHECK F: Five Nevers Copy Audit ---------------- */
function collectAllStrings(value, pathLabel, out) {
  if (typeof value === 'string') {
    out.push({ pathLabel, text: value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectAllStrings(item, `${pathLabel}[${idx}]`, out));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      collectAllStrings(v, `${pathLabel}.${k}`, out);
    }
  }
}

function findZhFiveNeversViolations(text) {
  const simpleBanned = [
    '你应该',
    '你要自律',
    '你又拖延了',
    '加油冲鸭',
    '没有借口',
    '宝宝',
    '亲亲',
    '抱抱举高高',
    '多动症',
    '抑郁症',
    '焦虑症',
    '双相情感障碍',
    '强迫症',
    '心理疾病',
  ];
  const hits = [];
  for (const phrase of simpleBanned) {
    if (text.includes(phrase)) hits.push(phrase);
  }
  // Allow PRODUCT.md 5.5 comparative phrase ("someone else's wish") while catching cutesy first-person self-reference
  if (/(?<!别)人家/.test(text)) {
    hits.push('cutesy-first-person-pronoun');
  }
  return hits;
}

function findEnFiveNeversViolations(text) {
  const bannedPatterns = [
    ['you should', /\byou should\b/i],
    ['you must', /\byou must\b/i],
    ['be more disciplined', /\bbe more disciplined\b/i],
    ['you procrastinated again', /\byou procrastinated again\b/i],
    ['no excuses', /\bno excuses\b/i],
    ['stop making excuses', /\bstop making excuses\b/i],
    ['sweetie', /\bsweetie\b/i],
    ['honey', /\bhoney\b/i],
    ['bestie', /\bbestie\b/i],
    ['uwu', /\buwu\b/i],
    ['owo', /\bowo\b/i],
    ['sweetheart', /\bsweetheart\b/i],
    ['adhd', /\badhd\b/i],
    ['depression', /\bdepression\b/i],
    ['depressed', /\bdepressed\b/i],
    ['anxiety disorder', /\banxiety disorder\b/i],
    ['bipolar', /\bbipolar\b/i],
    ['ocd', /\bocd\b/i],
    ['ptsd', /\bptsd\b/i],
    ['mental illness', /\bmental illness\b/i],
    ['plan your time better tomorrow', /\bplan your time better tomorrow\b/i],
  ];
  const hits = [];
  for (const [label, re] of bannedPatterns) {
    if (re.test(text)) hits.push(label);
  }
  return hits;
}

function extractPlaceholderSet(text) {
  const set = new Set();
  const re = /\{([a-zA-Z0-9_]+)\}/g;
  let match;
  while ((match = re.exec(String(text))) !== null) {
    set.add(match[1]);
  }
  return [...set].sort();
}

async function checkFiveNeversCopy() {
  const vpDir = path.join(ROOT, 'data/voice-packs');
  const localeDir = path.join(ROOT, 'data/locales');
  const vpFiles = listFilesRecursive(vpDir, ['.js', '.mjs']);
  const localeFiles = listFilesRecursive(localeDir, ['.js', '.mjs']);
  const errors = [];

  if (vpFiles.length === 0) {
    recordCheck('F', 'AGENTS.md 6.2 Five Nevers bilingual copy audit', false, 'no files in data/voice-packs/');
    return;
  }

  for (const abs of [...vpFiles, ...localeFiles]) {
    const rel = relPath(abs);
    const raw = fs.readFileSync(abs, 'utf8');
    const { noComments } = scanJs(raw);
    const isEnOnly = rel.endsWith('.en.js');
    const isZhOnly = rel.endsWith('desk-buddy.js');
    const lines = noComments.split('\n');
    for (let idx = 0; idx < lines.length; idx++) {
      const zhHits = isEnOnly ? [] : findZhFiveNeversViolations(lines[idx]);
      const enHits = isZhOnly ? [] : findEnFiveNeversViolations(lines[idx]);
      const hits = [...zhHits, ...enHits];
      if (hits.length > 0) {
        errors.push(`${rel}:${idx + 1} forbidden Five Nevers copy: ${hits.join(', ')}`);
      }
    }
  }

  try {
    const [zhMod, enMod, uiMod] = await Promise.all([
      import(pathToFileURL(path.join(ROOT, 'data/voice-packs/desk-buddy.js')).href),
      import(pathToFileURL(path.join(ROOT, 'data/voice-packs/desk-buddy.en.js')).href),
      import(pathToFileURL(path.join(ROOT, 'data/locales/ui.js')).href),
    ]);

    const zhPack = zhMod.DESK_BUDDY_PACK;
    const enPack = enMod.DESK_BUDDY_PACK_EN;
    const uiCopy = uiMod.UI_COPY;

    if (!zhPack || !enPack) {
      errors.push('missing DESK_BUDDY_PACK or DESK_BUDDY_PACK_EN export');
    } else {
      if (zhPack.locale !== 'zh') errors.push(`DESK_BUDDY_PACK.locale expected "zh", got ${JSON.stringify(zhPack.locale)}`);
      if (enPack.locale !== 'en') errors.push(`DESK_BUDDY_PACK_EN.locale expected "en", got ${JSON.stringify(enPack.locale)}`);

      const zhStrings = [];
      const enStrings = [];
      collectAllStrings(zhPack, 'DESK_BUDDY_PACK', zhStrings);
      collectAllStrings(enPack, 'DESK_BUDDY_PACK_EN', enStrings);
      for (const { pathLabel, text } of zhStrings) {
        const hits = findZhFiveNeversViolations(text);
        if (hits.length > 0) errors.push(`${pathLabel} forbidden Five Nevers copy: ${hits.join(', ')}`);
      }
      for (const { pathLabel, text } of enStrings) {
        const hits = findEnFiveNeversViolations(text);
        if (hits.length > 0) errors.push(`${pathLabel} forbidden Five Nevers copy: ${hits.join(', ')}`);
      }

      const expectedPrefixByArch = {
        steady_growth: 'db-sg-',
        firefighting_drain: 'db-fd-',
        autopilot_drift: 'db-ad-',
        fear_avoidance: 'db-fa-',
        pure_recharge: 'db-pr-',
        busy_then_hide: 'db-bh-',
        late_comeback: 'db-lc-',
        tug_of_war: 'db-tw-',
      };
      const expectedArchetypes = Object.keys(expectedPrefixByArch);

      for (const arch of expectedArchetypes) {
        const zhCards = zhPack.dailyCards?.[arch] || [];
        const enCards = enPack.dailyCards?.[arch] || [];
        const prefix = expectedPrefixByArch[arch];
        if (zhCards.length !== 3 || enCards.length !== 3) {
          errors.push(`dailyCards.${arch} expected 3 cards per locale, got zh=${zhCards.length}, en=${enCards.length}`);
          continue;
        }
        for (let i = 0; i < 3; i++) {
          const expectedId = `${prefix}0${i + 1}`;
          if (zhCards[i].cardId !== expectedId || enCards[i].cardId !== expectedId) {
            errors.push(`dailyCards.${arch}[${i}] cardId mismatch: zh=${zhCards[i].cardId}, en=${enCards[i].cardId}, expected=${expectedId}`);
          }
          for (const field of ['aphorism', 'subNote', 'reflection', 'microPatch']) {
            const zhPh = extractPlaceholderSet(zhCards[i][field]);
            const enPh = extractPlaceholderSet(enCards[i][field]);
            if (JSON.stringify(zhPh) !== JSON.stringify(enPh)) {
              errors.push(`dailyCards.${arch}[${i}].${field} placeholder mismatch: zh=${zhPh.join(',')} vs en=${enPh.join(',')}`);
            }
          }
        }
      }

      const zhPruneKeys = Object.keys(zhPack.pruningCards || {}).sort();
      const enPruneKeys = Object.keys(enPack.pruningCards || {}).sort();
      if (zhPruneKeys.length !== 4 || JSON.stringify(zhPruneKeys) !== JSON.stringify(enPruneKeys)) {
        errors.push(`pruningCards keys mismatch: zh=${zhPruneKeys.join(',')} vs en=${enPruneKeys.join(',')}`);
      } else {
        for (const k of zhPruneKeys) {
          if (zhPack.pruningCards[k]?.cardId !== enPack.pruningCards[k]?.cardId) {
            errors.push(`pruningCards.${k} cardId mismatch`);
          }
          for (const field of ['aphorism', 'subNote', 'reflectionTemplate', 'shrinkHint', 'rescheduleHint', 'replantHint']) {
            const zhPh = extractPlaceholderSet(zhPack.pruningCards[k][field]);
            const enPh = extractPlaceholderSet(enPack.pruningCards[k][field]);
            if (JSON.stringify(zhPh) !== JSON.stringify(enPh)) {
              errors.push(`pruningCards.${k}.${field} placeholder mismatch: zh=${zhPh.join(',')} vs en=${enPh.join(',')}`);
            }
          }
        }
      }
    }

    if (!uiCopy?.en || !uiCopy?.zh) {
      errors.push('UI_COPY must expose both en and zh dictionaries');
    } else {
      const enKeys = Object.keys(uiCopy.en).sort();
      const zhKeys = Object.keys(uiCopy.zh).sort();
      if (JSON.stringify(enKeys) !== JSON.stringify(zhKeys)) {
        const missingInZh = enKeys.filter((k) => !(k in uiCopy.zh));
        const missingInEn = zhKeys.filter((k) => !(k in uiCopy.en));
        errors.push(`UI_COPY key mismatch: missingInZh=[${missingInZh.join(',')}], missingInEn=[${missingInEn.join(',')}]`);
      }
      for (const k of enKeys) {
        const enHits = findEnFiveNeversViolations(String(uiCopy.en[k] ?? ''));
        if (enHits.length > 0) errors.push(`UI_COPY.en.${k} forbidden Five Nevers copy: ${enHits.join(', ')}`);
      }
      for (const k of zhKeys) {
        const zhHits = findZhFiveNeversViolations(String(uiCopy.zh[k] ?? ''));
        if (zhHits.length > 0) errors.push(`UI_COPY.zh.${k} forbidden Five Nevers copy: ${zhHits.join(', ')}`);
      }
    }
  } catch (err) {
    errors.push(`failed bilingual module import during copy audit: ${err.message}`);
  }

  recordCheck('F', 'AGENTS.md 6.2 Five Nevers bilingual copy audit', errors.length === 0, errors.join('; '));
}

/* ---------------- CHECK G: Unit Tests ---------------- */
function checkTests() {
  const testsDir = path.join(ROOT, 'tests');
  if (!fs.existsSync(testsDir)) {
    recordCheck('G', 'node --test tests/*.test.mjs', false, 'tests/ directory missing');
    return;
  }
  const testFiles = fs
    .readdirSync(testsDir)
    .filter((name) => name.endsWith('.test.mjs'))
    .sort()
    .map((name) => path.join('tests', name));

  if (testFiles.length === 0) {
    recordCheck('G', 'node --test tests/*.test.mjs', false, 'zero *.test.mjs files found');
    return;
  }

  const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...testFiles], {
    cwd: ROOT,
    encoding: 'utf8',
  });

  const stdout = run.stdout || '';
  const stderr = run.stderr || '';
  const totalMatch = stdout.match(/^# tests (\d+)$/m);
  const passMatch = stdout.match(/^# pass (\d+)$/m);
  const failMatch = stdout.match(/^# fail (\d+)$/m);
  const cancelledMatch = stdout.match(/^# cancelled (\d+)$/m);

  const totalTests = totalMatch ? Number(totalMatch[1]) : 0;
  const passCount = passMatch ? Number(passMatch[1]) : 0;
  const failCount = failMatch ? Number(failMatch[1]) : -1;
  const cancelledCount = cancelledMatch ? Number(cancelledMatch[1]) : 0;

  const ok = run.status === 0 && failCount === 0 && cancelledCount === 0 && passCount > 0 && totalTests > 0;
  const summary = `files=${testFiles.length} tests=${totalTests} pass=${passCount} fail=${failCount} cancelled=${cancelledCount} exit=${run.status}`;

  if (!ok) {
    const failedLines = stdout
      .split('\n')
      .filter((l) => l.startsWith('not ok ') || l.includes('Error') || l.includes('AssertionError'))
      .slice(0, 12)
      .join(' | ');
    const errDetail = [summary, failedLines, stderr.trim()].filter(Boolean).join(' :: ');
    recordCheck('G', 'node --test tests/*.test.mjs', false, errDetail);
  } else {
    recordCheck('G', 'node --test tests/*.test.mjs', true, summary);
  }
}

async function main() {
  checkManifest();
  checkIcons();
  checkPopupHtml();
  checkPopupCss();
  await checkJsRules();
  await checkFiveNeversCopy();
  checkTests();

  console.log('=== LifePatch Extension Verification ===');
  let passed = 0;
  let failed = 0;
  for (const r of results) {
    if (r.ok) passed++;
    else failed++;
    const tag = r.ok ? 'PASS' : 'FAIL';
    console.log(`[${tag}] (${r.id}) ${r.label}${r.detail ? ` — ${r.detail}` : ''}`);
  }
  console.log(`Summary: ${passed} passed, ${failed} failed (total ${results.length})`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

await main();
