import { matchesFilters, type KindFilter, type PlaceFilter } from "./regions.ts";
import type { Mix, WorldEvent } from "./types.ts";
import { yearFromIso } from "./time.ts";

export type VisibilityQuery = {
  events: WorldEvent[];
  mixes: Mix[];
  place: PlaceFilter;
  kind: KindFilter;
  query: string;
  selectedId: string | null;
};

export type Visibility = {
  matching: WorldEvent[];
  revealed: WorldEvent[];
  linkable: WorldEvent[];
  landmarkYears: number[];
  skipMarks: { year: number; id: string }[];
};

export function eventHaystack(event: WorldEvent): string {
  return [
    event.title,
    event.summary,
    event.region,
    event.category,
    event.wiki,
    event.date,
    String(event.year),
    event.group ?? "",
    event.speculative ? "imagined future" : "",
  ]
    .join(" ")
    .toLowerCase();
}

export function eventMatchesQuery(event: WorldEvent, query: string): boolean {
  if (!query) return false;
  return eventHaystack(event).includes(query);
}

function revealedEvent(event: WorldEvent, query: VisibilityQuery): boolean {
  if (query.selectedId === event.id) return true;
  if (eventMatchesQuery(event, query.query)) return true;
  return matchesFilters(event, query.place, query.kind);
}

export function visibleEvents(input: VisibilityQuery): Visibility {
  const matching = input.events.filter((event) => matchesFilters(event, input.place, input.kind));
  const revealed = input.events.filter((event) => revealedEvent(event, input));
  const landmarkYears = [
    ...input.mixes.map((mix) => yearFromIso(mix.postedAt)),
    ...revealed.map((event) => event.year),
  ];
  const skipMarks = [
    ...input.mixes.map((mix) => ({ year: yearFromIso(mix.postedAt), id: mix.id })),
    ...revealed.map((event) => ({ year: event.year, id: event.id })),
  ].sort((a, b) => a.year - b.year);
  return {
    matching,
    revealed,
    linkable: revealed,
    landmarkYears,
    skipMarks,
  };
}

export function drawableEvents(
  revealed: WorldEvent[],
  span: number,
  selectedId: string | null,
  query: string,
): WorldEvent[] {
  return revealed.filter((event) => {
    if (span > 400 && event.weight < 3 && selectedId !== event.id && !eventMatchesQuery(event, query)) {
      return false;
    }
    return true;
  });
}
