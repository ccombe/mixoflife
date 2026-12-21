import assert from "node:assert/strict";
import { test } from "node:test";
import { matchMixcloud, mixcloudSource, norm, soundcloudSource } from "./mix-match.mjs";

const tracks = [
  {
    id: "fnkdrps-4",
    title: "FNKDRPS",
    permalink: "/jimmybrus/fnkdrps-4",
    url: "https://soundcloud.com/jimmybrus/fnkdrps-4",
  },
  {
    id: "beyond",
    title: "Beyond",
    permalink: "/jimmybrus/beyond",
    url: "https://soundcloud.com/jimmybrus/beyond",
  },
  {
    id: "mc-already",
    title: "Pieces Mix",
    permalink: "/jimmybrs/pieces-mix/",
    url: "https://www.mixcloud.com/jimmybrs/pieces-mix/",
  },
];

test("same title keeps one mix with a Mixcloud source", () => {
  const match = matchMixcloud({ name: "FNKDRPS", slug: "fnkdrps", key: "/jimmybrs/fnkdrps/" }, tracks);
  assert.equal(match?.id, "fnkdrps-4");
});

test("slug inside a SoundCloud permalink still matches", () => {
  const match = matchMixcloud({ name: "Different title", slug: "fnkdrps-4", key: "/jimmybrs/fnkdrps-4/" }, tracks);
  assert.equal(match?.id, "fnkdrps-4");
});

test("a long title inside a permalink matches when the slug is short", () => {
  const match = matchMixcloud({ name: "Beyond", slug: "xy", key: "/jimmybrs/xy/" }, tracks);
  assert.equal(match?.id, "beyond");
});

test("short titles do not collide", () => {
  const match = matchMixcloud({ name: "Be", slug: "be", key: "/jimmybrs/be/" }, tracks);
  assert.equal(match, null);
});

test("six-character slugs and titles can still match a permalink", () => {
  const sixSlug = matchMixcloud(
    { name: "Other mix", slug: "fnkdrp", key: "/jimmybrs/fnkdrp/" },
    tracks,
  );
  assert.equal(sixSlug?.id, "fnkdrps-4");
  const sixTitle = matchMixcloud(
    { name: "Beyond", slug: "xy", key: "/jimmybrs/xy/" },
    [{ id: "beyond-long", title: "Unrelated", permalink: "/jimmybrus/beyond-night", url: "https://soundcloud.com/jimmybrus/beyond-night" }],
  );
  assert.equal(sixTitle?.id, "beyond-long");
});

test("punctuation is ignored and a missing title does not match everything", () => {
  const punctuated = matchMixcloud(
    { name: "FNK DRPS", slug: "nope", key: "/jimmybrs/nope/" },
    tracks,
  );
  assert.equal(punctuated?.id, "fnkdrps-4");
  assert.equal(matchMixcloud({ name: "", slug: "", key: "" }, tracks), null);
});

test("an exact title wins over a later permalink match", () => {
  const match = matchMixcloud(
    { name: "Beyond", slug: "fnkdrps-4", key: "/jimmybrs/fnkdrps-4/" },
    tracks,
  );
  assert.equal(match?.id, "beyond");
});

test("a title longer than six characters can match inside a permalink", () => {
  const match = matchMixcloud(
    { name: "Night Drive", slug: "xy", key: "/jimmybrs/xy/" },
    [{
      id: "night",
      title: "Unrelated",
      permalink: "/jimmybrus/night-drive-live",
      url: "https://soundcloud.com/jimmybrus/night-drive-live",
    }],
  );
  assert.equal(match?.id, "night");
});

test("the first equal-scoring permalink match is kept", () => {
  const twins = [
    {
      id: "first",
      title: "Alpha",
      permalink: "/jimmybrus/shared-slug-one",
      url: "https://soundcloud.com/jimmybrus/shared-slug-one",
    },
    {
      id: "second",
      title: "Beta",
      permalink: "/jimmybrus/shared-slug-two",
      url: "https://soundcloud.com/jimmybrus/shared-slug-two",
    },
  ];
  const match = matchMixcloud(
    { name: "Other", slug: "shared-slug", key: "/jimmybrs/shared-slug/" },
    twins,
  );
  assert.equal(match?.id, "first");
});

test("Mixcloud-only ids are not rematched onto themselves", () => {
  const match = matchMixcloud({ name: "Pieces Mix", slug: "pieces-mix", key: "/jimmybrs/pieces-mix/" }, tracks);
  assert.equal(match, null);
});

test("accented titles still match after normalisation", () => {
  const match = matchMixcloud(
    { name: "Beyónd", slug: "beyond", key: "/jimmybrs/beyond/" },
    tracks,
  );
  assert.equal(match?.id, "beyond");
});

test("normalisation drops missing values, accents, and punctuation", () => {
  assert.equal(norm(null), "");
  assert.equal(norm("Beyónd!"), "beyond");
  assert.equal(norm("FNK DRPS"), "fnkdrps");
});

test("source helpers keep platform identity", () => {
  assert.deepEqual(soundcloudSource(tracks[0]), {
    platform: "soundcloud",
    url: "https://soundcloud.com/jimmybrus/fnkdrps-4",
  });
  assert.deepEqual(mixcloudSource({ url: "https://www.mixcloud.com/jimmybrs/fnkdrps/", key: "/jimmybrs/fnkdrps/" }), {
    platform: "mixcloud",
    url: "https://www.mixcloud.com/jimmybrs/fnkdrps/",
    key: "/jimmybrs/fnkdrps/",
  });
});
