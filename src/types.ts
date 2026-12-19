export type MixSource = {
  platform: "soundcloud" | "mixcloud";
  url: string;
  key?: string;
};

export type Mix = {
  id: string;
  title: string;
  permalink: string;
  url: string;
  artist: string;
  postedAt: string;
  artwork: string;
  genre: string;
  plays: number;
  comments: number;
  aliases?: string[];
  mixcloudUrl?: string;
  mixcloudKey?: string;
  sources?: MixSource[];
};

export type MixArchive = {
  source: string;
  scrapedAt: string;
  method: string;
  sources?: {
    soundcloud?: string;
    mixcloud?: string;
  };
  mixcloudMergedAt?: string;
  artist: {
    name: string;
    location: string;
    profile: string;
  };
  tracks: Mix[];
};

export type WorldEvent = {
  id: string;
  date: string;
  year: number;
  title: string;
  region: string;
  place: string;
  category: string;
  weight: number;
  summary: string;
  wiki: string;
  group?: string;
  speculative?: boolean;
};

export type EventArchive = {
  note: string;
  events: WorldEvent[];
};

export type YearStat = {
  year: number;
  births: number;
  deaths: number;
  birthsProjected: boolean;
  deathsProjected: boolean;
  conflicts: number | null;
  wars: number | null;
};

export type YearArchive = {
  note: string;
  sources: {
    birthsDeaths: string;
    conflicts: string;
  };
  years: YearStat[];
};

export type Link = {
  mixId: string;
  eventId: string;
  days: number;
};
