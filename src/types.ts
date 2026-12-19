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
};

export type MixArchive = {
  source: string;
  scrapedAt: string;
  method: string;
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
  title: string;
  region: string;
  category: string;
  weight: number;
  summary: string;
};

export type EventArchive = {
  note: string;
  events: WorldEvent[];
};

export type Link = {
  mixId: string;
  eventId: string;
  days: number;
};
