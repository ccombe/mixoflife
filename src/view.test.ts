import assert from "node:assert/strict";
import { test } from "node:test";
import { COSMOS_START, FUTURE_END } from "./time.ts";
import {
  CAMERA_MIX_END,
  CAMERA_MIX_START,
  eraYears,
  filterFocusYears,
  filterTravel,
  markCamera,
  searchFocusYears,
  searchTravel,
  skipTarget,
  skipTravel,
  yearCamera,
} from "./view.ts";
import type { WorldEvent } from "./types.ts";

function event(id: string, year: number): WorldEvent {
  return {
    id,
    date: "",
    year,
    title: id,
    region: "World",
    place: "un",
    category: "politics",
    weight: 2,
    summary: "",
    wiki: "",
  };
}

test("skip moves to the next later mark", () => {
  const marks = [
    { year: 2020, id: "a" },
    { year: 2021, id: "b" },
  ];
  assert.equal(skipTarget(marks, 2020.2, 1)?.id, "b");
  assert.equal(skipTarget(marks, 2020.2, -1)?.id, "a");
  assert.equal(skipTarget([], 2020, 1), null);
  assert.deepEqual(skipTravel(marks, 2020.2, 1), { kind: "mark", id: "b", keepSelection: true });
  assert.equal(skipTravel(marks, 2022, 1), null);
});

test("filter focus prefers matching events in the mix years", () => {
  const events = [event("old", 1918), event("au", 2020.2)];
  assert.deepEqual(filterFocusYears(events), { start: 2020.2, end: 2020.2 });
  assert.deepEqual(filterTravel(events, true), { kind: "span", start: 2020.2, end: 2020.2, pad: 120 });
  assert.equal(filterTravel(events, false), null);
  assert.equal(filterFocusYears([]), null);
});

test("one search hit jumps to that mark", () => {
  assert.deepEqual(searchTravel([{ id: "covid", year: 2020.19 }]), {
    kind: "mark",
    id: "covid",
    keepSelection: true,
  });
  assert.equal(searchTravel([]), null);
});

test("several search hits centre the view on the hit years", () => {
  assert.deepEqual(searchTravel([
    { id: "a", year: 2012 },
    { id: "b", year: 2020 },
  ]), { kind: "span", start: 2011.85, end: 2020.15, pad: 120 });
});

test("era jumps cover cosmos, mix years, and the imagined future", () => {
  const events = [event("bang", -13_800_000_000), event("later", 2200)];
  assert.deepEqual(eraYears("cosmos", events, [2012, 2020]), {
    start: -13_800_000_000,
    end: 2200,
    pad: 120,
  });
  assert.deepEqual(eraYears("future", events, [2012, 2020]), { start: 2031, end: 2300, pad: 110 });
  assert.deepEqual(eraYears("mixes", events, [2012.2, 2020.8]), {
    start: 2011.8,
    end: 2021.2,
    pad: 110,
  });
});

test("year and mark cameras keep their zoom", () => {
  assert.deepEqual(yearCamera(2020), { axis: 2020.45, k: 1 });
  assert.deepEqual(markCamera(1543, false), { axis: 1543, k: 2.2 });
  assert.deepEqual(markCamera(-65000000, true), { axis: -65000000, k: 0.4 });
});

test("skip ignores a mark on the current year and treats a zero direction as earlier", () => {
  const marks = [
    { year: 2020, id: "here" },
    { year: 2020 + 1 / 400, id: "edge" },
    { year: 2021, id: "later" },
  ];
  assert.equal(skipTarget(marks, 2020, 1)?.id, "later");
  assert.equal(skipTarget([{ year: 2020, id: "here" }], 2020, 1), null);
  assert.equal(skipTarget(marks, 2021, 0)?.id, "edge");
  assert.equal(skipTarget(marks, 2021, -1)?.id, "edge");
  assert.equal(skipTarget([{ year: 2020 - 1 / 400, id: "edge" }], 2020, -1), null);
});

test("empty search years have no focus span", () => {
  assert.equal(searchFocusYears([]), null);
});

test("filter focus includes the mix-year camera edges and falls back outside them", () => {
  assert.deepEqual(filterFocusYears([event("start", CAMERA_MIX_START), event("end", CAMERA_MIX_END)]), {
    start: CAMERA_MIX_START,
    end: CAMERA_MIX_END,
  });
  assert.deepEqual(filterFocusYears([event("old", 1918), event("later", 2040)]), {
    start: 1918,
    end: 2040,
  });
  assert.equal(filterTravel([], true), null);
});

test("empty cosmos jumps use the timeline ends", () => {
  assert.deepEqual(eraYears("cosmos", [], []), {
    start: COSMOS_START,
    end: FUTURE_END,
    pad: 120,
  });
  assert.deepEqual(eraYears("mixes", [], []), {
    start: CAMERA_MIX_START - 0.2,
    end: CAMERA_MIX_END + 0.2,
    pad: 110,
  });
});
