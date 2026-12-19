import assert from "node:assert/strict";
import { test } from "node:test";
import { filterFocusYears, filterTravel, searchTravel, skipTarget, skipTravel } from "./view.ts";
import type { WorldEvent } from "./types.ts";

test("skip moves to the next later mark", () => {
  const marks = [
    { year: 2020, id: "a" },
    { year: 2021, id: "b" },
  ];
  assert.equal(skipTarget(marks, 2020.2, 1)?.id, "b");
  assert.equal(skipTarget(marks, 2020.2, -1)?.id, "a");
  assert.deepEqual(skipTravel(marks, 2020.2, 1), { kind: "mark", id: "b", keepSelection: true });
});

test("filter focus prefers matching events in the mix years", () => {
  const events = [
    { year: 1918, id: "old" },
    { year: 2020.2, id: "au" },
  ] as WorldEvent[];
  assert.deepEqual(filterFocusYears(events), { start: 2020.2, end: 2020.2 });
  assert.deepEqual(filterTravel(events, true), { kind: "span", start: 2020.2, end: 2020.2, pad: 120 });
});

test("one search hit jumps to that mark", () => {
  assert.deepEqual(searchTravel([{ id: "covid", year: 2020.19 }]), {
    kind: "mark",
    id: "covid",
    keepSelection: true,
  });
});

test("several search hits centre the view on the hit years", () => {
  assert.deepEqual(searchTravel([
    { id: "a", year: 2012 },
    { id: "b", year: 2020 },
  ]), { kind: "span", start: 2011.85, end: 2020.15, pad: 120 });
});
