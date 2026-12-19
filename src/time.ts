const YEAR_MS = 365.2425 * 86_400_000;
const MIX_START = 2008;
const MIX_END = 2030;
const PAST_K = 7.4;
const FUTURE_K = 5.6;
const MIX_SPAN = MIX_END - MIX_START;

export function yearFromIso(iso: string): number {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return Number.NaN;
  const date = new Date(time);
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + (time - start) / (end - start);
}

export function axisFromYear(year: number): number {
  if (year >= MIX_START && year <= MIX_END) return year - MIX_START;
  if (year < MIX_START) {
    return -Math.log10(1 + (MIX_START - year)) * PAST_K;
  }
  return MIX_SPAN + Math.log10(1 + (year - MIX_END)) * FUTURE_K;
}

export function yearFromAxis(axis: number): number {
  if (axis >= 0 && axis <= MIX_SPAN) return MIX_START + axis;
  if (axis < 0) return MIX_START - (10 ** (-axis / PAST_K) - 1);
  return MIX_END + (10 ** ((axis - MIX_SPAN) / FUTURE_K) - 1);
}

const KEEP = 1.55;
const SQUEEZE = 0.85;

type Piece = { year: number; raw: number; axis: number };

let pieces: Piece[] = [];

function warpAxisFromYear(year: number): number {
  return axisFromYear(year);
}

function uniqueYears(years: number[]): number[] {
  return [...new Set(years.filter((year) => Number.isFinite(year)))].sort((a, b) => a - b);
}

export function rebuildScale(landmarkYears: number[]): void {
  const years = uniqueYears([-13_800_000_000, MIX_START, MIX_END, 2300, ...landmarkYears]);
  const next: Piece[] = [];
  let axis = 0;
  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    const raw = warpAxisFromYear(year);
    if (i === 0) {
      next.push({ year, raw, axis: 0 });
      continue;
    }
    const prev = next[i - 1];
    const rawLen = Math.max(1e-9, raw - prev.raw);
    const inMixYears = prev.year >= MIX_START && year <= MIX_END;
    const mapped =
      inMixYears || rawLen <= KEEP ? rawLen : KEEP + Math.log10(1 + (rawLen - KEEP)) * SQUEEZE;
    axis += mapped;
    next.push({ year, raw, axis });
  }
  pieces = next;
}

function locateRaw(raw: number): { left: Piece; right: Piece } | null {
  if (pieces.length < 2) return null;
  if (raw <= pieces[0].raw) return { left: pieces[0], right: pieces[0] };
  const last = pieces[pieces.length - 1];
  if (raw >= last.raw) return { left: last, right: last };
  let lo = 0;
  let hi = pieces.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pieces[mid].raw <= raw) lo = mid;
    else hi = mid;
  }
  return { left: pieces[lo], right: pieces[hi] };
}

function locateAxis(axis: number): { left: Piece; right: Piece } | null {
  if (pieces.length < 2) return null;
  if (axis <= pieces[0].axis) return { left: pieces[0], right: pieces[0] };
  const last = pieces[pieces.length - 1];
  if (axis >= last.axis) return { left: last, right: last };
  let lo = 0;
  let hi = pieces.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pieces[mid].axis <= axis) lo = mid;
    else hi = mid;
  }
  return { left: pieces[lo], right: pieces[hi] };
}

export function scaleAxisFromYear(year: number): number {
  const raw = warpAxisFromYear(year);
  const hit = locateRaw(raw);
  if (!hit) return raw;
  if (hit.left === hit.right) {
    return hit.left.axis + (raw - hit.left.raw);
  }
  const span = hit.right.raw - hit.left.raw;
  const t = span === 0 ? 0 : (raw - hit.left.raw) / span;
  return hit.left.axis + t * (hit.right.axis - hit.left.axis);
}

export function scaleYearFromAxis(axis: number): number {
  const hit = locateAxis(axis);
  if (!hit) return yearFromAxis(axis);
  if (hit.left === hit.right) {
    return yearFromAxis(hit.left.raw + (axis - hit.left.axis));
  }
  const span = hit.right.axis - hit.left.axis;
  const t = span === 0 ? 0 : (axis - hit.left.axis) / span;
  return yearFromAxis(hit.left.raw + t * (hit.right.raw - hit.left.raw));
}

export function quietGaps(): { startYear: number; endYear: number; startAxis: number; endAxis: number }[] {
  const gaps: { startYear: number; endYear: number; startAxis: number; endAxis: number }[] = [];
  for (let i = 1; i < pieces.length; i++) {
    const prev = pieces[i - 1];
    const next = pieces[i];
    if (prev.year >= MIX_START && next.year <= MIX_END) continue;
    if (next.raw - prev.raw <= KEEP) continue;
    gaps.push({
      startYear: prev.year,
      endYear: next.year,
      startAxis: prev.axis,
      endAxis: next.axis,
    });
  }
  return gaps;
}

export function formatGap(startYear: number, endYear: number): string {
  const years = Math.abs(endYear - startYear);
  if (years >= 1_000_000_000) {
    const billions = years / 1_000_000_000;
    return `${billions >= 10 ? billions.toFixed(1) : billions.toFixed(2)} billion years`;
  }
  if (years >= 1_000_000) return `${Math.round(years / 1_000_000)} million years`;
  if (years >= 10_000) return `${Math.round(years / 1000)} thousand years`;
  if (years >= 2) return `${Math.round(years)} years`;
  if (years >= 1) return "1 year";
  const days = Math.max(1, Math.round(years * 365));
  return days === 1 ? "1 day" : `${days} days`;
}

export function formatWhen(year: number, iso?: string): string {
  if (iso && Number.isFinite(Date.parse(iso)) && year >= 1000 && year < 3000) {
    return new Intl.DateTimeFormat("en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  }
  const ago = 2026.97 - year;
  if (year <= -1_000_000_000) {
    const billions = Math.abs(year) / 1_000_000_000;
    return `${billions >= 10 ? billions.toFixed(1) : billions.toFixed(2)} billion years ago`;
  }
  if (year <= -1_000_000) {
    return `${Math.round(Math.abs(year) / 1_000_000)} million years ago`;
  }
  if (year <= -10_000) {
    return `${Math.round(Math.abs(year) / 1000)} thousand years ago`;
  }
  if (year < 0) return `${Math.abs(Math.round(year))} BCE`;
  if (year > 2030) return `Imagined ${Math.round(year)}`;
  if (ago > 0 && year < 1000) return `${Math.round(year)}`;
  return String(Math.round(year));
}

export function isoFromYear(year: number): string | null {
  if (year < 1000 || year > 3000) return null;
  const whole = Math.floor(year);
  const start = Date.UTC(whole, 0, 1);
  const end = Date.UTC(whole + 1, 0, 1);
  return new Date(start + (year - whole) * (end - start)).toISOString();
}

export { MIX_END, MIX_START, YEAR_MS };
