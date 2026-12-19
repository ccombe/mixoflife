import assert from "node:assert/strict";
import { test } from "node:test";
import { eventStroke, matchesFilters } from "./regions.ts";

test("Guinea-Bissau belongs to the Africa place filter", () => {
  assert.equal(matchesFilters({ place: "gw", group: "world" }, "africa", "all"), true);
});

test("sky events use the sky stroke even when category is science", () => {
  assert.equal(eventStroke({ category: "science", group: "sky" }), "#8fd4ea");
});
