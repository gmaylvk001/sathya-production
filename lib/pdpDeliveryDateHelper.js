import { getIstDateParts } from "./cart/deliveryEstimate.js";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const DEFAULT_FALLBACK = "Delivery in 2 Days";

function formatUtcWeekday(utcDate) {
  return WEEKDAY_NAMES[utcDate.getUTCDay()];
}

function addIstDaysAndFormat(days, now, fallback) {
  if (!Number.isFinite(days) || days <= 0) {
    return fallback;
  }
  const roundedDays = Math.round(days);
  if (roundedDays <= 0 || roundedDays > 90) {
    return fallback;
  }

  const baseDate = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const { year, month, day } = getIstDateParts(baseDate);
  const targetUtc = new Date(Date.UTC(year, month, day + roundedDays));
  const dayName = formatUtcWeekday(targetUtc);
  return dayName ? `Get it by ${dayName}` : fallback;
}

function formatDateInput(dateObj, fallback) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) {
    return fallback;
  }
  const { year, month, day } = getIstDateParts(dateObj);
  const targetUtc = new Date(Date.UTC(year, month, day));
  const dayName = formatUtcWeekday(targetUtc);
  return dayName ? `Get it by ${dayName}` : fallback;
}

/**
 * Formats PDP REGULAR DELIVERY ETA as "Get it by <DayName>" (e.g., "Get it by Thursday").
 * Supports:
 *  - Number of days (e.g. 3)
 *  - Date object or ISO date string (e.g. "2026-12-03" or "2026-12-03T10:00:00Z")
 *  - SLA text strings (e.g. "Delivery in 3 Days", "Delivery in One Day")
 * Safely falls back if value is null, undefined, non-positive, or unparseable.
 */
export function formatGetItByText(value, options = {}) {
  const fallback =
    typeof options.fallback === "string" && options.fallback.trim()
      ? options.fallback
      : DEFAULT_FALLBACK;
  const now = options.now instanceof Date && !Number.isNaN(options.now.getTime())
    ? options.now
    : new Date();

  if (value === null || value === undefined || typeof value === "boolean") {
    return fallback;
  }

  if (value instanceof Date) {
    return formatDateInput(value, fallback);
  }

  if (typeof value === "number") {
    return addIstDaysAndFormat(value, now, fallback);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return fallback;

    // 1. Numeric string (e.g. "3", "-1")
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return addIstDaysAndFormat(Number(trimmed), now, fallback);
    }

    // 2. Natural SLA phrasing (e.g. "Delivery in One Day", "Delivery in 3 Days")
    if (/\bdelivery\s+in\s+one\s+day\b/i.test(trimmed) || /^one\s+day$/i.test(trimmed) || /\btomorrow\b/i.test(trimmed)) {
      return addIstDaysAndFormat(1, now, fallback);
    }

    const daysMatch = trimmed.match(/(-?\d+)\s*days?\b/i);
    if (daysMatch) {
      return addIstDaysAndFormat(Number(daysMatch[1]), now, fallback);
    }

    // 3. Date-only ISO string YYYY-MM-DD (parse exact calendar date without UTC shift)
    const isoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDateOnly) {
      const y = Number(isoDateOnly[1]);
      const m = Number(isoDateOnly[2]);
      const d = Number(isoDateOnly[3]);
      const utcCheck = new Date(Date.UTC(y, m - 1, d));
      if (
        utcCheck.getUTCFullYear() === y &&
        utcCheck.getUTCMonth() === m - 1 &&
        utcCheck.getUTCDate() === d
      ) {
        const dayName = formatUtcWeekday(utcCheck);
        return dayName ? `Get it by ${dayName}` : fallback;
      }
      return fallback;
    }

    // 4. Full ISO timestamp or explicit date string with separators
    if (/[-/:T]/.test(trimmed)) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        return formatDateInput(parsed, fallback);
      }
    }

    return fallback;
  }

  return fallback;
}
