import assert from "node:assert/strict";
import { test } from "node:test";
import { linkMixesToEvents } from "./link.ts";
import type { Mix, WorldEvent } from "./types.ts";

const mix: Mix = {
  id: "mix-1",
  title: "Test mix",
  permalink: "/jimmybrus/test",
  url: "https://soundcloud.com/jimmybrus/test",
  artist: "Jimmy Brûs",
  postedAt: "2020-01-01T00:00:00.000Z",
  artwork: "",
  genre: "Mix",
  plays: 0,
  comments: 0,
  sources: [{ platform: "soundcloud", url: "https://soundcloud.com/jimmybrus/test" }],
};

const near: WorldEvent = {
  id: "near",
  date: "2020-01-10",
  year: 2020.02,
  title: "Near event",
  region: "World",
  place: "un",
  category: "politics",
  group: "world",
  weight: 2,
  summary: "Close.",
  wiki: "https://en.wikipedia.org/wiki/2020",
};

const far: WorldEvent = {
  ...near,
  id: "far",
  date: "2020-04-01",
  year: 2020.25,
  title: "Far event",
};

test("links stay inside the window when a nearby event exists", () => {
  const links = linkMixesToEvents([mix], [near, far], 21);
  assert.deepEqual(links, [{ mixId: "mix-1", eventId: "near", days: 9, fallback: false }]);
});

test("an event on the window edge still links", () => {
  const edge = { ...near, id: "edge", date: "2020-01-22" };
  const links = linkMixesToEvents([mix], [edge], 21);
  assert.deepEqual(links, [{ mixId: "mix-1", eventId: "edge", days: 21, fallback: false }]);
});

test("fallback link is marked when nothing sits inside the window", () => {
  const links = linkMixesToEvents([mix], [far], 21);
  assert.equal(links[0]?.fallback, true);
  assert.equal(links[0]?.eventId, "far");
});

test("speculative events are not linked, and a mix keeps at most four nearby events", () => {
  const nearby = [1, 2, 3, 4, 5].map((day) => ({
    ...near,
    id: `d${day}`,
    date: `2020-01-0${day + 1}`,
    title: `Day ${day}`,
    weight: day,
  }));
  const imagined = { ...near, id: "future", speculative: true, date: "2020-01-03" };
  const links = linkMixesToEvents([mix], [...nearby, imagined], 21);
  assert.deepEqual(
    links.map((link) => link.eventId),
    ["d1", "d2", "d3", "d4"],
  );
});

test("same-day links prefer the heavier event", () => {
  const light = { ...near, id: "light", date: "2020-01-04", weight: 1 };
  const heavy = { ...near, id: "heavy", date: "2020-01-04", weight: 5 };
  const links = linkMixesToEvents([mix], [light, heavy], 21);
  assert.deepEqual(
    links.map((link) => link.eventId),
    ["heavy", "light"],
  );
});

test("fallback link chooses the nearest dated event", () => {
  const farther = { ...far, id: "farther", date: "2020-06-01" };
  const links = linkMixesToEvents([mix], [farther, far], 21);
  assert.deepEqual(links, [{ mixId: "mix-1", eventId: "far", days: 91, fallback: true }]);
});

test("undated and speculative events produce no links", () => {
  const undated = { ...near, id: "undated", date: "not-a-date" };
  const imagined = { ...near, id: "future", speculative: true };
  assert.deepEqual(linkMixesToEvents([mix], [undated, imagined], 21), []);
});
