import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  catalogueMatchesProfile,
  mixcloudHandle,
  parseProfile,
  soundcloudHandle,
  soundcloudTracksUrl,
} from "./profile.ts";

test("Jimmy's profile keeps the current SoundCloud and Mixcloud addresses", async () => {
  const profile = parseProfile(JSON.parse(await readFile(new URL("./data/profile.json", import.meta.url), "utf8")));
  assert.equal(profile.name, "Jimmy Brûs");
  assert.equal(soundcloudHandle(profile), "jimmybrus");
  assert.equal(mixcloudHandle(profile), "jimmybrs");
  assert.equal(soundcloudTracksUrl(profile), "https://soundcloud.com/jimmybrus/tracks");
  assert.equal(catalogueMatchesProfile("https://soundcloud.com/jimmybrus", profile), true);
  assert.equal(catalogueMatchesProfile("https://soundcloud.com/someone-else", profile), false);
});

test("a YouTube-only profile can own a hand-written catalogue", () => {
  const profile = parseProfile({
    id: "example-dj",
    name: "Example DJ",
    location: "Melbourne, Australia",
    title: "Mix of Life",
    lede: "Example DJ sets.",
    youtube: "https://www.youtube.com/@exampledj",
  });
  assert.equal(catalogueMatchesProfile("https://www.youtube.com/@exampledj", profile), true);
  assert.equal(catalogueMatchesProfile("https://soundcloud.com/jimmybrus", profile), false);
});

test("the published mix catalogue still belongs to Jimmy's profile", async () => {
  const profile = parseProfile(JSON.parse(await readFile(new URL("./data/profile.json", import.meta.url), "utf8")));
  const mixes = JSON.parse(await readFile(new URL("../public/data/mixes.json", import.meta.url), "utf8"));
  assert.equal(catalogueMatchesProfile(mixes.artist.profile, profile), true);
  assert.equal(mixes.tracks.length, 137);
});
