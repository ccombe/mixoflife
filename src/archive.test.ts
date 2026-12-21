import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { parseEventArchive, parseMixArchive, parseYearArchive } from "./archive.ts";

test("the published Jimmy catalogue still parses as mixes, events, and year totals", async () => {
  const mixes = parseMixArchive(JSON.parse(await readFile(new URL("../public/data/mixes.json", import.meta.url), "utf8")));
  const events = parseEventArchive(JSON.parse(await readFile(new URL("../public/data/events.json", import.meta.url), "utf8")));
  const years = parseYearArchive(JSON.parse(await readFile(new URL("../public/data/year-stats.json", import.meta.url), "utf8")));
  assert.equal(mixes.artist.name, "Jimmy Brûs");
  assert.equal(mixes.artist.profile, "https://soundcloud.com/jimmybrus");
  assert.equal(mixes.tracks.length, 137);
  assert.ok(mixes.tracks.every((mix) => mix.sources.length > 0));
  assert.ok(events.events.length > 0);
  assert.ok(years.years.length > 0);
});

test("a YouTube work with a second blog source still parses", () => {
  const archive = parseMixArchive({
    source: "https://example.test",
    scrapedAt: "2020-01-01T00:00:00.000Z",
    method: "hand-written-json",
    artist: { name: "A", location: "B", profile: "https://example.test" },
    tracks: [
      {
        id: "one",
        title: "One",
        permalink: "/one",
        url: "https://www.youtube.com/watch?v=dQw4w9wgGcQ",
        artist: "A",
        postedAt: "2020-01-01T00:00:00.000Z",
        artwork: "",
        genre: "",
        plays: 0,
        comments: 0,
        sources: [
          { platform: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9wgGcQ" },
          { platform: "blog", url: "https://example.test/one" },
        ],
      },
    ],
  });
  assert.equal(archive.tracks[0]?.sources[0]?.platform, "youtube");
});

test("a mix archive without sources is rejected", () => {
  assert.throws(
    () =>
      parseMixArchive({
        source: "https://example.test",
        scrapedAt: "2020-01-01T00:00:00.000Z",
        method: "fixture",
        artist: { name: "A", location: "B", profile: "https://example.test" },
        tracks: [
          {
            id: "one",
            title: "One",
            permalink: "/one",
            url: "https://example.test/one",
            artist: "A",
            postedAt: "2020-01-01T00:00:00.000Z",
            artwork: "",
            genre: "",
            plays: 0,
            comments: 0,
            sources: [],
          },
        ],
      }),
    /at least one source/,
  );
});
