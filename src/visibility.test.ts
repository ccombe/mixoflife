import assert from "node:assert/strict";
import { test } from "node:test";
import { drawableEvents, visibleEvents } from "./visibility.ts";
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
});
