import assert from "node:assert/strict";
import { test } from "node:test";
import { COSMOS_START, FUTURE_END, buildScale, formatGap, formatWhen, yearFromIso } from "./time.ts";

const MONTH = new Intl.DateTimeFormat("en-AU", { month: "short", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });

test("scale round-trips mix years and compressed deep time", () => {
  const scale = buildScale([2012.2, 2020.5]);
  for (const year of [COSMOS_START, -65000000, 1543, 2008, 2015.4, 2026, 2030, 2200, FUTURE_END]) {
    const back = scale.yearFromAxis(scale.axisFromYear(year));
    assert.ok(Math.abs(back - year) < Math.max(1e-6, Math.abs(year) * 1e-9), `${year} -> ${back}`);
  }
});

test("mix years stay linear and later years stay compressed", () => {
  const scale = buildScale([]);
  assert.ok(Math.abs((scale.axisFromYear(2020) - scale.axisFromYear(2010)) - 10) < 1e-9);
  assert.ok(Math.abs(scale.axisFromYear(2008) - (scale.axisFromYear(2010) - 2)) < 1e-9);
  assert.ok(Math.abs(scale.axisFromYear(2030) - (scale.axisFromYear(2020) + 10)) < 1e-9);
  assert.ok(scale.axisFromYear(2031) - scale.axisFromYear(2030) < 1);
  assert.ok(scale.axisFromYear(COSMOS_START) < scale.axisFromYear(-65_000_000));
  assert.ok(scale.axisFromYear(-65_000_000) < scale.axisFromYear(1543));
  assert.ok(scale.axisFromYear(1543) < scale.axisFromYear(2008));
  assert.ok(scale.axisFromYear(2030) < scale.axisFromYear(FUTURE_END));
  assert.ok(scale.axisFromYear(1543) - scale.axisFromYear(1500) < 20);
  assert.equal(scale.axisFromYear(COSMOS_START), 0);
  assert.equal(scale.axisFromYear(FUTURE_END), scale.quietGaps().at(-1)?.endAxis);
  assert.ok(scale.axisFromYear(FUTURE_END + 10) > scale.axisFromYear(FUTURE_END));
  assert.ok(scale.yearFromAxis(scale.axisFromYear(FUTURE_END) + 1) > FUTURE_END);
});

test("quiet gaps skip the mix-year window", () => {
  const scale = buildScale([2012, 2018]);
  assert.equal(scale.quietGaps().some((gap) => gap.startYear >= 2008 && gap.endYear <= 2030), false);
});

test("quiet gaps appear between distant landmarks outside the mix years", () => {
  const scale = buildScale([-65_000_000, 1543]);
  const gaps = scale.quietGaps();
  assert.ok(gaps.length > 0);
  assert.equal(gaps.some((gap) => gap.endYear - gap.startYear > 1000), true);
  assert.equal(gaps.some((gap) => gap.startYear === COSMOS_START), true);
  assert.equal(gaps.every((gap) => gap.endAxis > gap.startAxis), true);
  const nearby = buildScale([1543, 1544]).quietGaps();
  assert.equal(nearby.some((gap) => gap.startYear === 1543 && gap.endYear === 1544), false);
  const underKeep = buildScale([1894, 1938]).quietGaps();
  assert.equal(underKeep.some((gap) => gap.startYear === 1894 && gap.endYear === 1938), false);
  const overKeep = buildScale([1928, 1959]).quietGaps();
  assert.equal(overKeep.some((gap) => gap.startYear === 1928 && gap.endYear === 1959), true);
  const afterMix = buildScale([]).quietGaps();
  assert.equal(afterMix.some((gap) => gap.startYear === 2030 && gap.endYear === FUTURE_END), true);
});

test("mix camera span stays inside the mix years", () => {
  const scale = buildScale([2012, 2018]);
  const camera = scale.mixCameraSpan();
  assert.ok(camera.endAxis > camera.startAxis);
  assert.ok(Math.abs(scale.yearFromAxis(camera.startAxis) - 2010) < 1e-6);
  assert.ok(Math.abs(scale.yearFromAxis(camera.endAxis) - 2027) < 1e-6);
});

test("yearFromIso lands inside the posted year", () => {
  assert.equal(yearFromIso("2020-01-01T00:00:00.000Z"), 2020);
  const year = yearFromIso("2020-07-01T00:00:00.000Z");
  assert.ok(year > 2020.49 && year < 2020.51);
  assert.equal(Number.isNaN(yearFromIso("not-a-date")), true);
});

test("ticks change labels as the visible span shrinks", () => {
  const scale = buildScale([-500_000_000, 1543, 2012]);
  const deepEvents = [
    { year: -500_000_000, title: "Cambrian" },
    { year: 999, title: "Year 999" },
    { year: 1000, title: "too recent" },
    { year: -2_000_000_000, title: "outside" },
    { year: -400_000_000, title: "edge" },
  ];
  assert.deepEqual(
    scale.ticks(-500_000_000, -400_000_000, 2_000_000, deepEvents).map((tick) => tick.label),
    ["Cambrian", "edge"],
  );
  assert.notDeepEqual(
    scale.ticks(-500_000_000, -400_000_000, 1_000_000, deepEvents).map((tick) => tick.label),
    ["Cambrian", "edge"],
  );

  assert.deepEqual(
    scale.ticks(1000, 1500, 500, []).map((tick) => tick.label),
    ["1000", "1100", "1200", "1300", "1400", "1500"],
  );
  assert.deepEqual(
    scale.ticks(1000, 1400, 400, []).map((tick) => tick.label),
    ["1000", "1050", "1100", "1150", "1200", "1250", "1300", "1350", "1400"],
  );
  assert.deepEqual(
    scale.ticks(1000, 1300, 180, []).map((tick) => tick.label),
    ["1000", "1020", "1040", "1060", "1080", "1100", "1120", "1140", "1160", "1180", "1200", "1220", "1240", "1260", "1280", "1300"],
  );
  assert.deepEqual(
    scale.ticks(2012, 2015, 80, []).map((tick) => tick.label),
    ["2012", "2013", "2014", "2015"],
  );
  assert.deepEqual(
    scale.ticks(2012, 2015, 4, []).map((tick) => tick.label),
    ["2012", "2013", "2014", "2015"],
  );
  assert.deepEqual(
    scale.ticks(2012, 2015, 2.4, []).map((tick) => tick.label).slice(0, 2),
    [MONTH.format(new Date(Date.UTC(2012, 0, 1))), MONTH.format(new Date(Date.UTC(2012, 1, 1)))],
  );

  const months = scale.ticks(2020, 2020.3, 0.4, []);
  assert.deepEqual(
    months.map((tick) => tick.label),
    [
      MONTH.format(new Date(Date.UTC(2020, 0, 1))),
      MONTH.format(new Date(Date.UTC(2020, 1, 1))),
      MONTH.format(new Date(Date.UTC(2020, 2, 1))),
      MONTH.format(new Date(Date.UTC(2020, 3, 1))),
    ],
  );
  const monthEdge = scale.ticks(2020, 2020, 0.28, []);
  assert.equal(monthEdge[0]?.label, DAY.format(new Date(Date.UTC(2020, 0, 1))));

  const days = scale.ticks(2020, 2020.02, 0.05, []);
  assert.equal(days[0]?.label, DAY.format(new Date(Date.UTC(2020, 0, 1))));
  assert.equal(days.at(-1)?.label, DAY.format(new Date(Date.UTC(2020, 0, 8))));
  assert.equal(days.some((tick) => tick.label === DAY.format(new Date(Date.UTC(2019, 11, 31)))), false);
});

test("formatGap names the compressed stretch", () => {
  assert.equal(formatGap(0, 13_800_000_000), "13.8 billion years");
  assert.equal(formatGap(0, 10_000_000_000), "10.0 billion years");
  assert.equal(formatGap(0, 2_500_000_000), "2.50 billion years");
  assert.equal(formatGap(0, 1_000_000_000), "1.00 billion years");
  assert.equal(formatGap(0, 65_000_000), "65 million years");
  assert.equal(formatGap(0, 1_000_000), "1 million years");
  assert.equal(formatGap(0, 12_000), "12 thousand years");
  assert.equal(formatGap(0, 10_000), "10 thousand years");
  assert.equal(formatGap(2010, 2018), "8 years");
  assert.equal(formatGap(2010, 2012), "2 years");
  assert.equal(formatGap(2010, 2011), "1 year");
  assert.equal(formatGap(2010, 2011.5), "1 year");
  assert.equal(formatGap(2020, 2020), "1 day");
  assert.equal(formatGap(2020, 2020.01), "4 days");
});

test("formatWhen names deep time, BCE, mix years, and imagined futures", () => {
  assert.equal(formatWhen(-13_800_000_000), "13.8 billion years ago");
  assert.equal(formatWhen(-10_000_000_000), "10.0 billion years ago");
  assert.equal(formatWhen(-2_500_000_000), "2.50 billion years ago");
  assert.equal(formatWhen(-1_000_000_000), "1.00 billion years ago");
  assert.equal(formatWhen(-65_000_000), "65 million years ago");
  assert.equal(formatWhen(-1_000_000), "1 million years ago");
  assert.equal(formatWhen(-12_000), "12 thousand years ago");
  assert.equal(formatWhen(-10_000), "10 thousand years ago");
  assert.equal(formatWhen(-431), "431 BCE");
  assert.equal(formatWhen(0), "0");
  assert.equal(formatWhen(1543), "1543");
  assert.equal(formatWhen(2030), "2030");
  assert.equal(formatWhen(2031), "Imagined 2031");
  assert.equal(formatWhen(2020.2, "2020-03-20T00:00:00.000Z"), "20 Mar 2020");
  assert.equal(
    formatWhen(1000, "1000-06-01T00:00:00.000Z"),
    new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric" }).format(
      new Date("1000-06-01T00:00:00.000Z"),
    ),
  );
  assert.equal(formatWhen(999, "0999-06-01T00:00:00.000Z"), "999");
  assert.equal(formatWhen(3000, "3000-01-01T00:00:00.000Z"), "Imagined 3000");
  assert.equal(formatWhen(3001, "3001-01-01T00:00:00.000Z"), "Imagined 3001");
  assert.equal(formatWhen(2020, "not-a-date"), "2020");
});
