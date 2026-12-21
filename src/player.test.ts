import assert from "node:assert/strict";
import { test } from "node:test";
import { platformLabel, playerMarkup, sourceLabel, youtubeId } from "./player.ts";

test("YouTube watch, short, and embed URLs yield the video id", () => {
  assert.equal(youtubeId("https://www.youtube.com/watch?v=dQw4w9wgGcQ"), "dQw4w9wgGcQ");
  assert.equal(youtubeId("https://youtu.be/dQw4w9wgGcQ"), "dQw4w9wgGcQ");
  assert.equal(youtubeId("https://www.youtube.com/embed/dQw4w9wgGcQ"), "dQw4w9wgGcQ");
  assert.equal(youtubeId("https://www.youtube.com/shorts/dQw4w9wgGcQ"), "dQw4w9wgGcQ");
  assert.equal(youtubeId("https://example.test/watch?v=nope"), undefined);
});

test("known platforms get a player, and other sites stay as an open link", () => {
  assert.match(
    playerMarkup("Night Drive", { platform: "youtube", url: "https://youtu.be/dQw4w9wgGcQ" }),
    /youtube.com\/embed\/dQw4w9wgGcQ/,
  );
  assert.equal(playerMarkup("Essay", { platform: "blog", url: "https://example.test/essay" }), "");
  assert.equal(sourceLabel("youtube"), "Open on YouTube");
  assert.equal(sourceLabel("blog"), "Open on blog");
  assert.equal(platformLabel("soundcloud"), "SoundCloud");
  assert.equal(platformLabel("mixcloud"), "Mixcloud");
  assert.equal(platformLabel("blog"), "blog");
});
