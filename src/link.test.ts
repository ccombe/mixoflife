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

test("fallback link is marked when nothing sits inside the window", () => {
  const links = linkMixesToEvents([mix], [far], 21);
  assert.equal(links[0]?.fallback, true);
  assert.equal(links[0]?.eventId, "far");
});
