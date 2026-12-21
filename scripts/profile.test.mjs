import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCatalogueOwner } from "./profile.mjs";

const jimmy = {
  name: "Jimmy Brûs",
  soundcloud: "https://soundcloud.com/jimmybrus",
};

test("a scrape for another person cannot overwrite Jimmy's catalogue", () => {
  assert.throws(
    () =>
      assertCatalogueOwner(
        { artist: { name: "Jimmy Brûs", profile: "https://soundcloud.com/jimmybrus" } },
        { name: "Someone Else", soundcloud: "https://soundcloud.com/someone-else" },
      ),
    /Refusing to overwrite/,
  );
});

test("Jimmy's own scrape may refresh his catalogue", () => {
  assert.doesNotThrow(() =>
    assertCatalogueOwner(
      { artist: { name: "Jimmy Brûs", profile: "https://soundcloud.com/jimmybrus" } },
      jimmy,
    ),
  );
});

test("a YouTube catalogue is owned by the matching YouTube profile", () => {
  assert.doesNotThrow(() =>
    assertCatalogueOwner(
      { artist: { name: "Example DJ", profile: "https://www.youtube.com/@exampledj" } },
      { name: "Example DJ", youtube: "https://www.youtube.com/@exampledj" },
    ),
  );
});
