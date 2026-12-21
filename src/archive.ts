import type {
  EventArchive,
  Mix,
  MixArchive,
  MixSource,
  WorldEvent,
  YearArchive,
  YearStat,
} from "./types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string") throw new Error(`Expected string field ${key}`);
  return value;
}

function readNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Expected number field ${key}`);
  }
  return value;
}

function readBoolean(record: Record<string, unknown>, key: string): boolean {
  const value = record[key];
  if (typeof value !== "boolean") throw new Error(`Expected boolean field ${key}`);
  return value;
}

function readOptionalString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new Error(`Expected string field ${key}`);
  return value;
}

function parseSource(value: unknown): MixSource {
  if (!isRecord(value)) throw new Error("Mix source must be an object");
  const platform = readString(value, "platform");
  if (platform.trim() === "") throw new Error("Mix source needs a platform");
  const source: MixSource = { platform, url: readString(value, "url") };
  const key = readOptionalString(value, "key");
  if (key !== undefined) source.key = key;
  return source;
}

function parseMix(value: unknown): Mix {
  if (!isRecord(value)) throw new Error("Mix must be an object");
  if (!Array.isArray(value.sources) || value.sources.length === 0) {
    throw new Error("Mix needs at least one source");
  }
  const mix: Mix = {
    id: readString(value, "id"),
    title: readString(value, "title"),
    permalink: readString(value, "permalink"),
    url: readString(value, "url"),
    artist: readString(value, "artist"),
    postedAt: readString(value, "postedAt"),
    artwork: readString(value, "artwork"),
    genre: readString(value, "genre"),
    plays: readNumber(value, "plays"),
    comments: readNumber(value, "comments"),
    sources: value.sources.map(parseSource),
  };
  if (Array.isArray(value.aliases)) {
    mix.aliases = value.aliases.map((alias, index) => {
      if (typeof alias !== "string") throw new Error(`Mix alias ${index} must be a string`);
      return alias;
    });
  }
  return mix;
}

function parseEvent(value: unknown): WorldEvent {
  if (!isRecord(value)) throw new Error("Event must be an object");
  const event: WorldEvent = {
    id: readString(value, "id"),
    date: readString(value, "date"),
    year: readNumber(value, "year"),
    title: readString(value, "title"),
    region: readString(value, "region"),
    place: readString(value, "place"),
    category: readString(value, "category"),
    weight: readNumber(value, "weight"),
    summary: readString(value, "summary"),
    wiki: readString(value, "wiki"),
  };
  const group = readOptionalString(value, "group");
  if (group !== undefined) event.group = group;
  if (value.speculative !== undefined) event.speculative = readBoolean(value, "speculative");
  return event;
}

function parseYearStat(value: unknown): YearStat {
  if (!isRecord(value)) throw new Error("Year stat must be an object");
  const conflicts = value.conflicts;
  const wars = value.wars;
  if (conflicts !== null && (typeof conflicts !== "number" || !Number.isFinite(conflicts))) {
    throw new Error("Year conflicts must be a number or null");
  }
  if (wars !== null && (typeof wars !== "number" || !Number.isFinite(wars))) {
    throw new Error("Year wars must be a number or null");
  }
  return {
    year: readNumber(value, "year"),
    births: readNumber(value, "births"),
    deaths: readNumber(value, "deaths"),
    birthsProjected: readBoolean(value, "birthsProjected"),
    deathsProjected: readBoolean(value, "deathsProjected"),
    conflicts,
    wars,
  };
}

export function parseMixArchive(value: unknown): MixArchive {
  if (!isRecord(value)) throw new Error("Mix archive must be an object");
  if (!isRecord(value.artist)) throw new Error("Mix archive needs an artist");
  if (!Array.isArray(value.tracks)) throw new Error("Mix archive needs tracks");
  const archive: MixArchive = {
    source: readString(value, "source"),
    scrapedAt: readString(value, "scrapedAt"),
    method: readString(value, "method"),
    artist: {
      name: readString(value.artist, "name"),
      location: readString(value.artist, "location"),
      profile: readString(value.artist, "profile"),
    },
    tracks: value.tracks.map(parseMix),
  };
  const mixcloudMergedAt = readOptionalString(value, "mixcloudMergedAt");
  if (mixcloudMergedAt !== undefined) archive.mixcloudMergedAt = mixcloudMergedAt;
  return archive;
}

export function parseEventArchive(value: unknown): EventArchive {
  if (!isRecord(value)) throw new Error("Event archive must be an object");
  if (!Array.isArray(value.events)) throw new Error("Event archive needs events");
  return {
    note: readString(value, "note"),
    events: value.events.map(parseEvent),
  };
}

export function parseYearArchive(value: unknown): YearArchive {
  if (!isRecord(value)) throw new Error("Year archive must be an object");
  if (!isRecord(value.sources)) throw new Error("Year archive needs sources");
  if (!Array.isArray(value.years)) throw new Error("Year archive needs years");
  return {
    note: readString(value, "note"),
    sources: {
      birthsDeaths: readString(value.sources, "birthsDeaths"),
      conflicts: readString(value.sources, "conflicts"),
    },
    years: value.years.map(parseYearStat),
  };
}
