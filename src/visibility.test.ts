import assert from "node:assert/strict";
import { test } from "node:test";
import { drawableEvents, eventHaystack, eventMatchesQuery, visibleEvents } from "./visibility.ts";
import { yearFromIso } from "./time.ts";
import type { Mix, WorldEvent } from "./types.ts";

const events: WorldEvent[] = [
  {
    id: "au-covid",
    date: "2020-03-20",
    year: 2020.22,
    title: "Australia closes borders",
    region: "Australia",
    place: "au",
    category: "health",
    group: "plague",
    weight: 3,
    summary: "Borders close.",
    wiki: "https://en.wikipedia.org/wiki/COVID-19_pandemic_in_Australia",
  },
  {
    id: "eclipse",
    date: "2012-11-13",
    year: 2012.87,
    title: "Total solar eclipse over Australia",
    region: "Australia",
    place: "au",
    category: "science",
    group: "sky",
    weight: 3,
    summary: "Totality crosses northern Australia.",
    wiki: "https://en.wikipedia.org/wiki/Solar_eclipse_of_November_13,_2012",
  },
  {
    id: "covid",
    date: "2020-03-11",
    year: 2020.19,
    title: "WHO declares COVID-19 a pandemic",
    region: "World",
    place: "un",
    category: "health",
    group: "plague",
    weight: 2,
    summary: "A global pandemic is declared.",
    wiki: "https://en.wikipedia.org/wiki/COVID-19_pandemic",
  },
];

const mixes: Mix[] = [
  {
    id: "mix-1",
    title: "Test mix",
    permalink: "/jimmybrus/test",
    url: "https://soundcloud.com/jimmybrus/test",
    artist: "Jimmy Brûs",
    postedAt: "2020-03-21T00:00:00.000Z",
    artwork: "",
    genre: "Mix",
    plays: 0,
    comments: 0,
    sources: [{ platform: "soundcloud", url: "https://soundcloud.com/jimmybrus/test" }],
  },
];

test("Australia and plague keep only matching events", () => {
  const visibility = visibleEvents({
    events,
    mixes,
    place: "australia",
    kind: "plague",
    query: "",
    selectedId: null,
  });
  assert.deepEqual(visibility.matching.map((event) => event.id), ["au-covid"]);
  assert.deepEqual(visibility.linkable.map((event) => event.id), ["au-covid"]);
});

test("search reveals a filtered-out event as a landmark and skip target", () => {
  const visibility = visibleEvents({
    events,
    mixes,
    place: "australia",
    kind: "plague",
    query: "covid-19 a pandemic",
    selectedId: null,
  });
  assert.equal(visibility.revealed.some((event) => event.id === "covid"), true);
  assert.equal(visibility.skipMarks.some((mark) => mark.id === "covid"), true);
  assert.equal(visibility.landmarkYears.includes(2020.19), true);
});

test("selection reveals a filtered-out event", () => {
  const visibility = visibleEvents({
    events,
    mixes,
    place: "australia",
    kind: "plague",
    query: "",
    selectedId: "covid",
  });
  assert.equal(visibility.revealed.some((event) => event.id === "covid"), true);
  assert.deepEqual(visibility.matching.map((event) => event.id), ["au-covid"]);
});

test("event search ignores an empty query and matches haystack text", () => {
  assert.equal(eventMatchesQuery(events[2], ""), false);
  assert.equal(eventMatchesQuery(events[2], "pandemic"), true);
  assert.equal(eventMatchesQuery(events[2], "plague"), true);
  assert.equal(eventMatchesQuery(events[1], "imagined future"), false);
  assert.equal(eventMatchesQuery({ ...events[2], speculative: true }, "imagined future"), true);
  assert.match(eventHaystack({ ...events[2], speculative: true }), /imagined future/);
  assert.equal(eventHaystack(events[2]).includes("who declares"), true);
  assert.equal(eventMatchesQuery(events[2], "pandemic a global"), true);
  assert.equal(eventMatchesQuery({ ...events[2], group: undefined }, "fallow"), false);
  assert.equal(eventMatchesQuery(events[2], "fallow"), false);
});

test("mix years stay landmarks and skip marks stay in year order", () => {
  const visibility = visibleEvents({
    events,
    mixes,
    place: "all",
    kind: "all",
    query: "",
    selectedId: null,
  });
  assert.equal(visibility.landmarkYears.includes(yearFromIso(mixes[0].postedAt)), true);
  assert.deepEqual(
    visibility.skipMarks.map((mark) => mark.id),
    ["eclipse", "covid", "mix-1", "au-covid"],
  );
});

test("zoomed-out drawable events keep only heavy marks unless selected", () => {
  const visibility = visibleEvents({
    events,
    mixes,
    place: "all",
    kind: "all",
    query: "",
    selectedId: null,
  });
  const drawable = drawableEvents(visibility.revealed, 500, null, "");
  assert.deepEqual(drawable.map((event) => event.id).sort(), ["au-covid", "eclipse"]);
  assert.equal(drawableEvents(visibility.revealed, 399, null, "").some((event) => event.id === "covid"), true);
  assert.equal(drawableEvents(visibility.revealed, 400, null, "").some((event) => event.id === "covid"), true);
  assert.equal(drawableEvents(visibility.revealed, 401, null, "").some((event) => event.id === "covid"), false);
  assert.equal(drawableEvents(visibility.revealed, 500, "covid", "").some((event) => event.id === "covid"), true);
  assert.equal(drawableEvents(visibility.revealed, 500, null, "pandemic").some((event) => event.id === "covid"), true);
  const heavy = { ...events[2], id: "heavy", weight: 3 };
  const heavier = { ...events[2], id: "heavier", weight: 4 };
  assert.equal(drawableEvents([heavy], 500, null, "").map((event) => event.id)[0], "heavy");
  assert.equal(drawableEvents([heavier], 500, null, "").map((event) => event.id)[0], "heavier");
});
