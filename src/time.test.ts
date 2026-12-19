import assert from "node:assert/strict";
import { test } from "node:test";
import { buildScale, yearFromIso } from "./time.ts";

test("scale round-trips mix years and compressed deep time", () => {
  const scale = buildScale([2012.2, 2020.5]);
  for (const year of [-13_800_000_000, -65000000, 1543, 2015.4, 2026, 2200]) {
    const back = scale.yearFromAxis(scale.axisFromYear(year));
    assert.ok(Math.abs(back - year) < Math.max(1e-6, Math.abs(year) * 1e-9), `${year} -> ${back}`);
  }
});

test("quiet gaps skip the mix-year window", () => {
  const scale = buildScale([2012, 2018]);
  assert.equal(scale.quietGaps().some((gap) => gap.startYear >= 2008 && gap.endYear <= 2030), false);
});

test("mix camera span stays inside the mix years", () => {
  const scale = buildScale([2012, 2018]);
  const camera = scale.mixCameraSpan();
  assert.ok(camera.endAxis > camera.startAxis);
  assert.ok(Math.abs(scale.yearFromAxis(camera.startAxis) - 2010) < 1e-6);
  assert.ok(Math.abs(scale.yearFromAxis(camera.endAxis) - 2027) < 1e-6);
});

test("yearFromIso lands inside the posted year", () => {
  const year = yearFromIso("2020-07-01T00:00:00.000Z");
  assert.ok(year > 2020.49 && year < 2020.51);
});
