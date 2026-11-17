/**
 * Local calendar, time-slot, cooldown, and duration formatting engine.
 * Zero DOM dependencies; safe in Node.js, Service Worker, and Popup.
 */

import { t } from '../data/locales/ui.js';
import { detectBrowserLocale, normalizeLocale } from './i18n.js';

const PLAIN_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CLOCK_TIME_RE = /^(\d{1,2}):(\d{2})$/;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * Convert an optional timestamp/Date/Temporal value to epoch milliseconds.
 * @param {Date|number|string|{epochMilliseconds:number}|null|undefined} now
 * @returns {number}
 */
export function toEpochMs(now = null) {
  if (now == null) return Date.now();
  if (typeof now === 'number') return now;
  if (now instanceof Date) return now.getTime();
  if (typeof now === 'object' && typeof now.epochMilliseconds === 'number') {
    return now.epochMilliseconds;
  }
  return Date.parse(String(now));
}

function toLocalDate(now = null) {
  if (now == null) return new Date();
  if (now instanceof Date) return new Date(now.getTime());
  return new Date(toEpochMs(now));
}

function toZonedDateTime(now = null) {
  if (now != null && typeof now === 'object' && typeof now.toPlainDate === 'function' && 'timeZoneId' in now) {
    return now;
  }
  const tz = Temporal.Now.timeZoneId();
  if (now == null) return Temporal.Now.zonedDateTimeISO(tz);
  return Temporal.Instant.fromEpochMilliseconds(toEpochMs(now)).toZonedDateTimeISO(tz);
}

function parsePlainDateParts(dateStr) {
  const match = PLAIN_DATE_RE.exec(String(dateStr));
  if (!match) {
    throw new RangeError(`Invalid plain date string: ${dateStr}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

/**
 * Get local calendar date in YYYY-MM-DD without UTC midnight drift.
 * @param {Date|number|string|{epochMilliseconds:number}|null} [now=null]
 * @returns {string}
 */
export function getLocalToday(now = null) {
  if (typeof Temporal !== 'undefined') {
    if (now == null) return Temporal.Now.plainDateISO().toString();
    return toZonedDateTime(now).toPlainDate().toString();
  }
  const d = toLocalDate(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Map local clock time to one of the 5 Product Spec time slots.
 * Ranges (PRODUCT.md §5.2):
 * - morning:   05:00–11:29
 * - midday:    11:30–13:59
 * - afternoon: 14:00–17:29
 * - evening:   17:30–21:29
 * - lateNight: 21:30–04:59
 * @param {Date|number|string|{epochMilliseconds:number}|null} [now=null]
 * @returns {'morning'|'midday'|'afternoon'|'evening'|'lateNight'}
 */
export function getCurrentTimeSlot(now = null) {
  let hour;
  let minute;
  if (typeof Temporal !== 'undefined') {
    const zdt = toZonedDateTime(now);
    hour = zdt.hour;
    minute = zdt.minute;
  } else {
    const d = toLocalDate(now);
    hour = d.getHours();
    minute = d.getMinutes();
  }
  const totalMinutes = hour * 60 + minute;
  if (totalMinutes >= 300 && totalMinutes < 690) return 'morning';
  if (totalMinutes >= 690 && totalMinutes < 840) return 'midday';
  if (totalMinutes >= 840 && totalMinutes < 1050) return 'afternoon';
  if (totalMinutes >= 1050 && totalMinutes < 1290) return 'evening';
  return 'lateNight';
}

/**
 * Compute epoch milliseconds for the next local 00:00:00.
 * @param {Date|number|string|{epochMilliseconds:number}|null} [now=null]
 * @returns {number}
 */
export function computeNextMidnightEpochMs(now = null) {
  if (typeof Temporal !== 'undefined') {
    const zdt = toZonedDateTime(now);
    return zdt.toPlainDate().add({ days: 1 }).toZonedDateTime(zdt.timeZoneId).epochMilliseconds;
  }
  const d = toLocalDate(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
}

/**
 * Compute epoch milliseconds for the next daily first-nudge alarm.
 * Returns null when firstNudgeTime is empty/falsy or malformed.
 * @param {string|null|undefined} [firstNudgeTime='09:30']
 * @param {Date|number|string|{epochMilliseconds:number}|null} [now=null]
 * @returns {number|null}
 */
export function computeNextNudgeEpochMs(firstNudgeTime = '09:30', now = null) {
  if (!firstNudgeTime || typeof firstNudgeTime !== 'string') return null;
  const trimmed = firstNudgeTime.trim();
  if (!trimmed) return null;
  const match = CLOCK_TIME_RE.exec(trimmed);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;

  if (typeof Temporal !== 'undefined') {
    const zdt = toZonedDateTime(now);
    const today = zdt.toPlainDate();
    const clock = Temporal.PlainTime.from({ hour, minute });
    let target = today.toPlainDateTime(clock).toZonedDateTime(zdt.timeZoneId);
    if (Temporal.ZonedDateTime.compare(target, zdt) <= 0) {
      target = today.add({ days: 1 }).toPlainDateTime(clock).toZonedDateTime(zdt.timeZoneId);
    }
    return target.epochMilliseconds;
  }

  const d = toLocalDate(now);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0);
  if (next.getTime() <= d.getTime()) {
    // Rebuild from calendar fields: setDate() would carry over an hour shifted by a DST gap.
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, hour, minute, 0, 0).getTime();
  }
  return next.getTime();
}

/**
 * Compute next check-in ready epoch ms with clamped [120, 180] min cooldown and optional +-15m jitter.
 * @param {Object} [options]
 * @param {number} [options.nowMs=Date.now()]
 * @param {number} [options.cooldownMinutes=150]
 * @param {boolean} [options.enableJitter=true]
 * @param {() => number} [options.randomFn=Math.random]
 * @returns {number}
 */
export function computeCooldownReadyEpochMs({
  nowMs = Date.now(),
  cooldownMinutes = 150,
  enableJitter = true,
  randomFn = Math.random,
} = {}) {
  const numeric = Number(cooldownMinutes);
  const rawMinutes = Number.isFinite(numeric) ? numeric : 150;
  const baseMinutes = Math.min(180, Math.max(120, rawMinutes));
  const jitterMinutes = enableJitter ? (randomFn() * 2 - 1) * 15 : 0;
  return Math.round(nowMs + (baseMinutes + jitterMinutes) * MS_PER_MINUTE);
}

/**
 * Format remaining cooldown duration in localized long format ('en' or 'zh').
 * Returns the localized ready-now label when expired, and the sub-minute label under 1 min.
 * @param {number} nextReadyEpochMs
 * @param {number} [nowMs=Date.now()]
 * @param {string} [locale=detectBrowserLocale()]
 * @returns {string}
 */
export function formatCooldownRemaining(
  nextReadyEpochMs,
  nowMs = Date.now(),
  locale = detectBrowserLocale()
) {
  const lang = locale === 'auto' || locale == null ? detectBrowserLocale() : normalizeLocale(locale);
  if (!Number.isFinite(nextReadyEpochMs) || nextReadyEpochMs <= nowMs) {
    return t(lang, 'cooldownReadyNow');
  }
  const remainingMs = nextReadyEpochMs - nowMs;
  if (remainingMs < MS_PER_MINUTE) {
    return t(lang, 'cooldownUnderOneMinute');
  }
  const intlLocale = lang === 'zh' ? 'zh-CN' : 'en';
  if (typeof Temporal !== 'undefined' && typeof Intl?.DurationFormat === 'function') {
    const tz = Temporal.Now.timeZoneId();
    const now = Temporal.Instant.fromEpochMilliseconds(nowMs).toZonedDateTimeISO(tz);
    const target = Temporal.Instant.fromEpochMilliseconds(nextReadyEpochMs).toZonedDateTimeISO(tz);
    const diff = now.until(target, { largestUnit: 'hour', smallestUnit: 'minute', roundingMode: 'ceil' });
    if (diff.sign <= 0) return t(lang, 'cooldownReadyNow');
    const parts = {};
    if (diff.hours > 0) parts.hours = diff.hours;
    if (diff.minutes > 0) parts.minutes = diff.minutes;
    if (!parts.hours && !parts.minutes) return t(lang, 'cooldownUnderOneMinute');
    return new Intl.DurationFormat(intlLocale, { style: 'long' }).format(parts);
  }
  const mins = Math.ceil(remainingMs / MS_PER_MINUTE);
  const hours = Math.floor(mins / 60);
  const minutes = mins % 60;
  if (typeof Intl?.DurationFormat === 'function') {
    const parts = {};
    if (hours > 0) parts.hours = hours;
    if (minutes > 0) parts.minutes = minutes;
    return new Intl.DurationFormat(intlLocale, { style: 'long' }).format(parts);
  }
  if (hours > 0 && minutes > 0) return t(lang, 'cooldownHoursMinutesShort', { hours, minutes });
  if (hours > 0) return t(lang, 'cooldownHoursShort', { hours });
  return t(lang, 'cooldownMinutesShort', { minutes });
}

/**
 * Compute calendar day difference (endDateStr - startDateStr).
 * @param {string} startDateStr YYYY-MM-DD
 * @param {string} endDateStr YYYY-MM-DD
 * @returns {number}
 */
export function daysBetweenPlainDates(startDateStr, endDateStr) {
  if (typeof Temporal !== 'undefined') {
    const start = Temporal.PlainDate.from(startDateStr);
    const end = Temporal.PlainDate.from(endDateStr);
    return start.until(end, { largestUnit: 'day' }).days;
  }
  const s = parsePlainDateParts(startDateStr);
  const e = parsePlainDateParts(endDateStr);
  const startUtc = Date.UTC(s.year, s.month - 1, s.day);
  const endUtc = Date.UTC(e.year, e.month - 1, e.day);
  return Math.round((endUtc - startUtc) / MS_PER_DAY);
}

/**
 * Add signed calendar days to a YYYY-MM-DD plain date string.
 * @param {string} dateStr
 * @param {number} deltaDays
 * @returns {string}
 */
export function addDaysToPlainDate(dateStr, deltaDays) {
  if (typeof Temporal !== 'undefined') {
    return Temporal.PlainDate.from(dateStr).add({ days: deltaDays }).toString();
  }
  const { year, month, day } = parsePlainDateParts(dateStr);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
