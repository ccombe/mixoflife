import assert from "node:assert/strict";
import { test } from "node:test";
import {
  KIND_OPTIONS,
  PLACE_OPTIONS,
  eventStroke,
  isKindFilter,
  isPlaceFilter,
  matchesFilters,
  type KindFilter,
  type PlaceFilter,
} from "./regions.ts";

const EUROPE = [
  "gb", "fr", "de", "it", "es", "no", "ch", "ua", "eu", "va", "nl", "pl", "pt", "gr", "ie",
  "se", "dk", "at", "be", "cz", "hu", "ro", "ru",
];
const ASIA = [
  "cn", "hk", "jp", "kr", "ph", "my", "bd", "np", "mm", "tw", "af", "pk", "in", "id", "vn", "th",
];
const MIDDLE_EAST = ["eg", "ps", "iq", "ir", "sa", "lb", "sy", "ye", "qa", "ae", "tr", "il"];
const AFRICA = ["za", "sd", "cd", "ug", "ma", "ke", "et", "ng", "gh", "gw"];
const AMERICAS = ["us", "br", "cu", "ve", "mx", "pe", "cl", "ar", "ca", "ht", "jm"];
const OCEANIA = ["au", "nz", "pg", "fj"];

function keepAll(places: string[], filter: PlaceFilter) {
  for (const place of places) {
    assert.equal(matchesFilters({ place, group: "world" }, filter, "all"), true, `${filter}:${place}`);
  }
}

test("Guinea-Bissau belongs to the Africa place filter", () => {
  assert.equal(matchesFilters({ place: "gw", group: "world" }, "africa", "all"), true);
});

test("each place filter keeps its own countries and drops the others", () => {
  const cases: { filter: PlaceFilter; keep: string; drop: string }[] = [
    { filter: "australia", keep: "au", drop: "us" },
    { filter: "united-states", keep: "us", drop: "au" },
    { filter: "europe", keep: "fr", drop: "cn" },
    { filter: "asia", keep: "jp", drop: "fr" },
    { filter: "middle-east", keep: "eg", drop: "za" },
    { filter: "africa", keep: "gw", drop: "eg" },
    { filter: "americas", keep: "br", drop: "gb" },
    { filter: "oceania", keep: "nz", drop: "za" },
  ];
  for (const row of cases) {
    assert.equal(matchesFilters({ place: row.keep, group: "world" }, row.filter, "all"), true, row.filter);
    assert.equal(matchesFilters({ place: row.drop, group: "world" }, row.filter, "all"), false, row.filter);
  }
  assert.equal(matchesFilters({ place: "au", group: "world" }, "oceania", "all"), true);
  assert.equal(matchesFilters({ place: "cosmos", group: "sky" }, "australia", "all"), false);
  assert.equal(matchesFilters({ place: "au", group: "world" }, "all", "all"), true);
});

test("place filters keep every catalogue country", () => {
  keepAll(EUROPE, "europe");
  keepAll(ASIA, "asia");
  keepAll(MIDDLE_EAST, "middle-east");
  keepAll(AFRICA, "africa");
  keepAll(AMERICAS, "americas");
  keepAll(OCEANIA, "oceania");
  assert.equal(matchesFilters({ place: "au", group: "world" }, "australia", "all"), true);
  assert.equal(matchesFilters({ place: "nz", group: "world" }, "australia", "all"), false);
  assert.equal(matchesFilters({ place: "us", group: "world" }, "united-states", "all"), true);
  assert.equal(matchesFilters({ place: "ca", group: "world" }, "united-states", "all"), false);
});

test("kind filters use the catalogue group and treat speculative events as future", () => {
  const kinds: KindFilter[] = ["world", "sky", "invention", "nation", "plague", "prehistory"];
  for (const kind of kinds) {
    assert.equal(matchesFilters({ place: "un", group: kind }, "all", kind), true, kind);
    assert.equal(matchesFilters({ place: "un", group: "world" }, "all", kind), kind === "world", kind);
  }
  assert.equal(matchesFilters({ place: "un", group: "sky" }, "all", "sky"), true);
  assert.equal(matchesFilters({ place: "future", group: "world", speculative: true }, "all", "future"), true);
  assert.equal(matchesFilters({ place: "un", group: "future" }, "all", "future"), true);
  assert.equal(matchesFilters({ place: "un", group: "world" }, "all", "future"), false);
  assert.equal(matchesFilters({ place: "au", group: "plague" }, "australia", "sky"), false);
  assert.equal(matchesFilters({ place: "un", group: "world" }, "all", "all"), true);
});

test("filter option lists and type guards match the catalogue", () => {
  assert.deepEqual(PLACE_OPTIONS, [
    { value: "all", label: "All places" },
    { value: "australia", label: "Australia" },
    { value: "united-states", label: "United States" },
    { value: "europe", label: "Europe" },
    { value: "asia", label: "Asia" },
    { value: "middle-east", label: "Middle East" },
    { value: "africa", label: "Africa" },
    { value: "americas", label: "Americas" },
    { value: "oceania", label: "Oceania" },
  ]);
  assert.deepEqual(KIND_OPTIONS, [
    { value: "all", label: "All kinds" },
    { value: "world", label: "World events" },
    { value: "sky", label: "Sky and astronomy" },
    { value: "invention", label: "Inventions" },
    { value: "nation", label: "Nations and colonies" },
    { value: "plague", label: "Plagues and epidemics" },
    { value: "prehistory", label: "Deep time and prehistory" },
    { value: "future", label: "Imagined future" },
  ]);
  for (const option of PLACE_OPTIONS) assert.equal(isPlaceFilter(option.value), true);
  for (const option of KIND_OPTIONS) assert.equal(isKindFilter(option.value), true);
  assert.equal(isPlaceFilter("narnia"), false);
  assert.equal(isKindFilter("weather"), false);
});

test("sky events use the sky stroke even when category is science", () => {
  assert.equal(eventStroke({ category: "science", group: "sky" }), "#8fd4ea");
});

test("non-sky events keep the category stroke", () => {
  assert.equal(eventStroke({ category: "politics", group: "world" }), "#e2b07a");
  assert.equal(eventStroke({ category: "conflict", group: "world" }), "#e07a8a");
  assert.equal(eventStroke({ category: "disaster", group: "world" }), "#e09a62");
  assert.equal(eventStroke({ category: "climate", group: "world" }), "#7dcea0");
  assert.equal(eventStroke({ category: "health", group: "world" }), "#8fd4ea");
  assert.equal(eventStroke({ category: "science", group: "world" }), "#b7a6f0");
  assert.equal(eventStroke({ category: "culture", group: "world" }), "#d59ae0");
  assert.equal(eventStroke({ category: "future", group: "future" }), "#d59ae0");
  assert.equal(eventStroke({ category: "unknown" }), "#e2b07a");
});
