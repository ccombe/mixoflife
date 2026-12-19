import { COSMOS_START, FUTURE_END } from "./time.ts";
import type { WorldEvent } from "./types.ts";

export const CAMERA_MIX_START = 2010;
export const CAMERA_MIX_END = 2027;

export type Camera = { axis: number; k: number };

export type Travel =
  | { kind: "mark"; id: string; keepSelection: boolean }
  | { kind: "span"; start: number; end: number; pad: number };

export function skipTarget(
  marks: { year: number; id: string }[],
  centerYear: number,
  direction: number,
): { year: number; id: string } | null {
  if (!marks.length) return null;
  if (direction > 0) return marks.find((mark) => mark.year > centerYear + 1 / 400) ?? null;
  return [...marks].reverse().find((mark) => mark.year < centerYear - 1 / 400) ?? null;
}

export function filterFocusYears(matching: WorldEvent[]): { start: number; end: number } | null {
  if (!matching.length) return null;
  const mixYears = matching.filter((event) => event.year >= CAMERA_MIX_START && event.year <= CAMERA_MIX_END);
  const focus = mixYears.length ? mixYears : matching;
  return {
    start: Math.min(...focus.map((event) => event.year)),
    end: Math.max(...focus.map((event) => event.year)),
  };
}

export function searchFocusYears(years: number[]): { start: number; end: number } | null {
  if (!years.length) return null;
  return { start: Math.min(...years) - 0.15, end: Math.max(...years) + 0.15 };
}

export function searchTravel(hits: { id: string; year: number }[]): Travel | null {
  if (!hits.length) return null;
  if (hits.length === 1) return { kind: "mark", id: hits[0].id, keepSelection: true };
  const focus = searchFocusYears(hits.map((hit) => hit.year));
  if (!focus) return null;
  return { kind: "span", start: focus.start, end: focus.end, pad: 120 };
}

export function filterTravel(
  matching: WorldEvent[],
  filtered: boolean,
): Travel | null {
  if (!filtered) return null;
  const focus = filterFocusYears(matching);
  if (!focus) return null;
  return { kind: "span", start: focus.start, end: focus.end, pad: 120 };
}

export function skipTravel(
  marks: { year: number; id: string }[],
  centerYear: number,
  direction: number,
): Travel | null {
  const next = skipTarget(marks, centerYear, direction);
  if (!next) return null;
  return { kind: "mark", id: next.id, keepSelection: true };
}

export function eraYears(
  era: string,
  events: WorldEvent[],
  mixYears: number[],
): { start: number; end: number; pad: number } {
  if (era === "cosmos") {
    return {
      start: events[0]?.year ?? COSMOS_START,
      end: events[events.length - 1]?.year ?? FUTURE_END,
      pad: 120,
    };
  }
  if (era === "future") return { start: 2031, end: FUTURE_END, pad: 110 };
  const first = mixYears[0] ?? CAMERA_MIX_START;
  const last = mixYears[mixYears.length - 1] ?? CAMERA_MIX_END;
  return { start: Math.floor(first) - 0.2, end: Math.ceil(last) + 0.2, pad: 110 };
}

export function yearCamera(year: number): Camera {
  return { axis: year + 0.45, k: 1 };
}

export function markCamera(year: number, deep: boolean): Camera {
  return { axis: year, k: deep ? 0.4 : 2.2 };
}
