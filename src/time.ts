const MIX_START = 2008;
const MIX_END = 2030;
const CAMERA_MIX_START = 2010;
const CAMERA_MIX_END = 2027;
const PAST_K = 7.4;
const FUTURE_K = 5.6;
const MIX_SPAN = MIX_END - MIX_START;
const KEEP = 1.55;
const SQUEEZE = 0.85;

export const COSMOS_START = -13_800_000_000;
export const FUTURE_END = 2300;

export type QuietGap = {
  startYear: number;
  endYear: number;
  startAxis: number;
  endAxis: number;
};

export type AxisTick = { axis: number; label: string };

export type TimelineScale = {
  axisFromYear(year: number): number;
  yearFromAxis(axis: number): number;
  mixCameraSpan(): { startAxis: number; endAxis: number };
  quietGaps(): QuietGap[];
  ticks(startYear: number, endYear: number, span: number, deepEvents: { year: number; title: string }[]): AxisTick[];
};

type Piece = { year: number; raw: number; axis: number };

export function yearFromIso(iso: string): number {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return Number.NaN;
  const date = new Date(time);
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + (time - start) / (end - start);
}

function warpAxisFromYear(year: number): number {
  if (year >= MIX_START && year <= MIX_END) return year - MIX_START;
  if (year < MIX_START) {
    return -Math.log10(1 + (MIX_START - year)) * PAST_K;
  }
  return MIX_SPAN + Math.log10(1 + (year - MIX_END)) * FUTURE_K;
}

function warpYearFromAxis(axis: number): number {
  if (axis >= 0 && axis <= MIX_SPAN) return MIX_START + axis;
  if (axis < 0) return MIX_START - (10 ** (-axis / PAST_K) - 1);
  return MIX_END + (10 ** ((axis - MIX_SPAN) / FUTURE_K) - 1);
}

function uniqueYears(years: number[]): number[] {
  return [...new Set(years.filter((year) => Number.isFinite(year)))].sort((a, b) => a - b);
}

function locate(
  pieces: Piece[],
  value: number,
  key: "raw" | "axis",
): { left: Piece; right: Piece } | null {
  if (pieces.length < 2) return null;
  if (value <= pieces[0][key]) return { left: pieces[0], right: pieces[0] };
  const last = pieces[pieces.length - 1];
  if (value >= last[key]) return { left: last, right: last };
  let lo = 0;
  let hi = pieces.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pieces[mid][key] <= value) lo = mid;
    else hi = mid;
  }
  return { left: pieces[lo], right: pieces[hi] };
}

function interpolate(left: number, right: number, value: number): number {
  const span = right - left;
  return span === 0 ? 0 : (value - left) / span;
}

export function buildScale(landmarkYears: number[]): TimelineScale {
  const years = uniqueYears([COSMOS_START, MIX_START, MIX_END, FUTURE_END, ...landmarkYears]);
  const pieces: Piece[] = [];
  let axis = 0;
  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    const raw = warpAxisFromYear(year);
    if (i === 0) {
      pieces.push({ year, raw, axis: 0 });
      continue;
    }
    const prev = pieces[i - 1];
    const rawLen = Math.max(1e-9, raw - prev.raw);
    const inMixYears = prev.year >= MIX_START && year <= MIX_END;
    const mapped =
      inMixYears || rawLen <= KEEP ? rawLen : KEEP + Math.log10(1 + (rawLen - KEEP)) * SQUEEZE;
    axis += mapped;
    pieces.push({ year, raw, axis });
  }

  const axisFromYear = (year: number): number => {
    const raw = warpAxisFromYear(year);
    const hit = locate(pieces, raw, "raw");
    if (!hit) return raw;
    if (hit.left === hit.right) return hit.left.axis + (raw - hit.left.raw);
    const t = interpolate(hit.left.raw, hit.right.raw, raw);
    return hit.left.axis + t * (hit.right.axis - hit.left.axis);
  };

  const yearFromAxis = (axisValue: number): number => {
    const hit = locate(pieces, axisValue, "axis");
    if (!hit) return warpYearFromAxis(axisValue);
    if (hit.left === hit.right) return warpYearFromAxis(hit.left.raw + (axisValue - hit.left.axis));
    const t = interpolate(hit.left.axis, hit.right.axis, axisValue);
    return warpYearFromAxis(hit.left.raw + t * (hit.right.raw - hit.left.raw));
  };

  return {
    axisFromYear,
    yearFromAxis,
    mixCameraSpan() {
      return {
        startAxis: axisFromYear(CAMERA_MIX_START),
        endAxis: axisFromYear(CAMERA_MIX_END),
      };
    },
    quietGaps() {
      const gaps: QuietGap[] = [];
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
    },
    ticks(startYear, endYear, span, deepEvents) {
      const ticks: AxisTick[] = [];
      if (span > 1_000_000) {
        for (const event of deepEvents) {
          if (event.year >= 1000 || event.year < startYear || event.year > endYear) continue;
          ticks.push({ axis: axisFromYear(event.year), label: event.title });
        }
        return ticks;
      }
      if (span > 80) {
        const step = span > 400 ? 100 : span > 180 ? 50 : 20;
        const first = Math.ceil(startYear / step) * step;
        for (let year = first; year <= endYear; year += step) {
          ticks.push({ axis: axisFromYear(year), label: String(year) });
        }
        return ticks;
      }
      if (span > 2.4) {
        const first = Math.ceil(startYear);
        for (let year = first; year <= endYear; year += 1) {
          ticks.push({ axis: axisFromYear(year), label: String(year) });
        }
        return ticks;
      }
      if (span > 0.28) {
        const start = new Date(Date.UTC(Math.floor(startYear), 0, 1));
        const end = new Date(Date.UTC(Math.ceil(endYear), 11, 31));
        const month = new Date(start);
        while (month <= end) {
          const year = yearFromIso(month.toISOString());
          if (year >= startYear && year <= endYear) {
            ticks.push({
              axis: axisFromYear(year),
              label: new Intl.DateTimeFormat("en-AU", { month: "short", year: "numeric", timeZone: "UTC" }).format(month),
            });
          }
          month.setUTCMonth(month.getUTCMonth() + 1);
        }
        return ticks;
      }
      const start = new Date(Date.UTC(Math.floor(startYear), 0, 1));
      start.setUTCDate(start.getUTCDate() + Math.floor((startYear % 1) * 365));
      const days = Math.ceil(span * 366) + 2;
      for (let i = 0; i < days; i++) {
        const day = new Date(start.getTime() + i * 86_400_000);
        const year = yearFromIso(day.toISOString());
        if (year < startYear || year > endYear) continue;
        ticks.push({
          axis: axisFromYear(year),
          label: new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "UTC" }).format(day),
        });
      }
      return ticks;
    },
  };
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
  const nowYear = new Date().getUTCFullYear();
  const ago = nowYear - year;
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
  if (year > MIX_END) return `Imagined ${Math.round(year)}`;
  if (ago > 0 && year < 1000) return `${Math.round(year)}`;
  return String(Math.round(year));
}
