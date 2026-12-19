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

export type PlaceOption = { value: PlaceFilter; label: string };
export type KindOption = { value: KindFilter; label: string };

const EUROPE = new Set([
  "gb", "fr", "de", "it", "es", "no", "ch", "ua", "eu", "va", "nl", "pl", "pt", "gr", "ie",
  "se", "dk", "at", "be", "cz", "hu", "ro", "ru",
]);
const ASIA = new Set([
  "cn", "hk", "jp", "kr", "ph", "my", "bd", "np", "mm", "tw", "af", "pk", "in", "id", "vn", "th",
]);
const MIDDLE_EAST = new Set(["eg", "ps", "iq", "ir", "sa", "lb", "sy", "ye", "qa", "ae", "tr", "il"]);
const AFRICA = new Set(["za", "sd", "cd", "ug", "ma", "ke", "et", "ng", "gh", "gw"]);
const AMERICAS = new Set(["us", "br", "cu", "ve", "mx", "pe", "cl", "ar", "ca", "ht", "jm"]);
const OCEANIA = new Set(["au", "nz", "pg", "fj"]);

export const PLACE_OPTIONS: PlaceOption[] = [
  { value: "all", label: "All places" },
  { value: "australia", label: "Australia" },
  { value: "united-states", label: "United States" },
  { value: "europe", label: "Europe" },
  { value: "asia", label: "Asia" },
  { value: "middle-east", label: "Middle East" },
  { value: "africa", label: "Africa" },
  { value: "americas", label: "Americas" },
  { value: "oceania", label: "Oceania" },
];

export const KIND_OPTIONS: KindOption[] = [
  { value: "all", label: "All kinds" },
  { value: "world", label: "World events" },
  { value: "sky", label: "Sky and astronomy" },
  { value: "invention", label: "Inventions" },
  { value: "nation", label: "Nations and colonies" },
  { value: "plague", label: "Plagues and epidemics" },
  { value: "prehistory", label: "Deep time and prehistory" },
  { value: "future", label: "Imagined future" },
];

const CATEGORY_COLOR: Record<string, string> = {
  politics: "#e2b07a",
  conflict: "#e07a8a",
  disaster: "#e09a62",
  climate: "#7dcea0",
  health: "#8fd4ea",
  science: "#b7a6f0",
  culture: "#d59ae0",
  future: "#d59ae0",
};

type FilterEvent = { place: string; group?: string; speculative?: boolean };

function matchesPlace(event: FilterEvent, filter: PlaceFilter): boolean {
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

function matchesKind(event: FilterEvent, filter: KindFilter): boolean {
  if (filter === "all") return true;
  if (filter === "future") return event.group === "future" || Boolean(event.speculative);
  return event.group === filter;
}

export function matchesFilters(event: FilterEvent, place: PlaceFilter, kind: KindFilter): boolean {
  return matchesPlace(event, place) && matchesKind(event, kind);
}

export function eventStroke(event: { category: string; group?: string }): string {
  if (event.group === "sky") return "#8fd4ea";
  return CATEGORY_COLOR[event.category] ?? "#e2b07a";
}

export function isPlaceFilter(value: string): value is PlaceFilter {
  return PLACE_OPTIONS.some((option) => option.value === value);
}

export function isKindFilter(value: string): value is KindFilter {
  return KIND_OPTIONS.some((option) => option.value === value);
}
