import assert from "node:assert/strict";
import { test } from "node:test";
import { matchMixcloud } from "./mix-match.mjs";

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
];

test("same title keeps one mix with a Mixcloud source", () => {
  const match = matchMixcloud({ name: "FNKDRPS", slug: "fnkdrps", key: "/jimmybrs/fnkdrps/" }, tracks);
  assert.equal(match?.id, "fnkdrps-4");
});

test("slug inside a SoundCloud permalink still matches", () => {
  const match = matchMixcloud({ name: "Different title", slug: "fnkdrps-4", key: "/jimmybrs/fnkdrps-4/" }, tracks);
  assert.equal(match?.id, "fnkdrps-4");
});

test("short titles do not collide", () => {
  const match = matchMixcloud({ name: "Be", slug: "be", key: "/jimmybrs/be/" }, tracks);
  assert.equal(match, null);
});
