const EUROPE = new Set([
  "gb", "fr", "de", "it", "es", "no", "ch", "ua", "eu", "va", "nl", "pl", "pt", "gr", "ie",
  "se", "dk", "at", "be", "cz", "hu", "ro", "ru",
]);
const ASIA = new Set([
  "cn", "hk", "jp", "kr", "ph", "my", "bd", "np", "mm", "tw", "af", "pk", "in", "id", "vn", "th",
]);
const MIDDLE_EAST = new Set(["eg", "ps", "iq", "ir", "sa", "lb", "sy", "ye", "qa", "ae", "tr", "il"]);
const AFRICA = new Set(["za", "sd", "cd", "ug", "ma", "ke", "et", "ng", "gh"]);
const AMERICAS = new Set(["us", "br", "cu", "ve", "mx", "pe", "cl", "ar", "ca", "ht", "jm"]);
const OCEANIA = new Set(["au", "nz", "pg", "fj"]);

export type PlaceFilter =
  | "all"
  | "australia"
  | "united-states"
  | "europe"
  | "asia"
  | "middle-east"
  | "africa"
  | "americas"
  | "oceania";

export type KindFilter =
  | "all"
  | "world"
  | "sky"
  | "invention"
  | "nation"
  | "plague"
  | "prehistory"
  | "future";

type FilterEvent = { place: string; category: string; group?: string; year: number; speculative?: boolean };

export function matchesPlace(event: FilterEvent, filter: PlaceFilter): boolean {
  if (filter === "all") return true;
  if (filter === "australia") return event.place === "au";
  if (filter === "united-states") return event.place === "us";
  if (filter === "europe") return EUROPE.has(event.place);
  if (filter === "asia") return ASIA.has(event.place);
  if (filter === "middle-east") return MIDDLE_EAST.has(event.place);
  if (filter === "africa") return AFRICA.has(event.place);
  if (filter === "americas") return AMERICAS.has(event.place);
  if (filter === "oceania") return OCEANIA.has(event.place);
  return true;
}

export function matchesKind(event: FilterEvent, filter: KindFilter): boolean {
  if (filter === "all") return true;
  if (filter === "world") return event.group === "world";
  if (filter === "sky") return event.group === "sky";
  if (filter === "invention") return event.group === "invention";
  if (filter === "nation") return event.group === "nation";
  if (filter === "plague") return event.group === "plague";
  if (filter === "prehistory") return event.group === "prehistory";
  if (filter === "future") return event.group === "future" || Boolean(event.speculative);
  return true;
}

export function matchesFilters(event: FilterEvent, place: PlaceFilter, kind: KindFilter): boolean {
  return matchesPlace(event, place) && matchesKind(event, kind);
}
