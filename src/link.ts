import type { Link, Mix, WorldEvent } from "./types.ts";

const DAY = 86_400_000;

function daysBetween(a: string, b: string): number {
  return Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / DAY);
}

export function linkMixesToEvents(
  mixes: Mix[],
  events: WorldEvent[],
  windowDays: number,
): Link[] {
  const links: Link[] = [];
  const dated = events.filter((event) => Number.isFinite(Date.parse(event.date)) && !event.speculative);
  for (const mix of mixes) {
    const nearby = dated
      .map((event) => ({ event, days: daysBetween(mix.postedAt, event.date) }))
      .filter((row) => row.days <= windowDays)
      .sort((a, b) => a.days - b.days || b.event.weight - a.event.weight);

    const chosen = nearby.slice(0, 4).map((row) => ({ ...row, fallback: false }));
    if (chosen.length === 0) {
      const nearest = dated
        .map((event) => ({ event, days: daysBetween(mix.postedAt, event.date) }))
        .sort((a, b) => a.days - b.days)[0];
      if (nearest) chosen.push({ ...nearest, fallback: true });
    }
    for (const row of chosen) {
      links.push({ mixId: mix.id, eventId: row.event.id, days: row.days, fallback: row.fallback });
    }
  }
  return links;
}
