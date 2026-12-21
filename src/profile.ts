export type Profile = {
  id: string;
  name: string;
  location: string;
  title: string;
  lede: string;
  soundcloud?: string;
  mixcloud?: string;
  youtube?: string;
  website?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Profile needs ${key}`);
  }
  return value;
}

function readOptionalString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Profile ${key} must be a non-empty string`);
  }
  return value;
}

export function parseProfile(value: unknown): Profile {
  if (!isRecord(value)) throw new Error("Profile must be an object");
  const profile: Profile = {
    id: readString(value, "id"),
    name: readString(value, "name"),
    location: readString(value, "location"),
    title: readString(value, "title"),
    lede: readString(value, "lede"),
  };
  const soundcloud = readOptionalString(value, "soundcloud");
  const mixcloud = readOptionalString(value, "mixcloud");
  const youtube = readOptionalString(value, "youtube");
  const website = readOptionalString(value, "website");
  if (soundcloud) profile.soundcloud = soundcloud;
  if (mixcloud) profile.mixcloud = mixcloud;
  if (youtube) profile.youtube = youtube;
  if (website) profile.website = website;
  if (profileAddresses(profile).length === 0) {
    throw new Error("Profile needs a SoundCloud, Mixcloud, YouTube, or website address");
  }
  return profile;
}

export function profileAddresses(profile: Profile): string[] {
  return [profile.soundcloud, profile.mixcloud, profile.youtube, profile.website]
    .filter((url): url is string => Boolean(url))
    .map((url) => url.replace(/\/$/, ""));
}

export function soundcloudTracksUrl(profile: Profile): string {
  if (!profile.soundcloud) throw new Error("This profile has no SoundCloud address");
  return `${profile.soundcloud.replace(/\/$/, "")}/tracks`;
}

export function soundcloudHandle(profile: Profile): string {
  if (!profile.soundcloud) throw new Error("This profile has no SoundCloud address");
  const path = new URL(profile.soundcloud).pathname.replace(/\/$/, "");
  const handle = path.split("/").filter(Boolean).at(-1);
  if (!handle) throw new Error("SoundCloud profile URL needs a handle");
  return handle;
}

export function mixcloudHandle(profile: Profile): string {
  if (!profile.mixcloud) throw new Error("This profile has no Mixcloud address");
  const path = new URL(profile.mixcloud).pathname.replace(/\/$/, "");
  const handle = path.split("/").filter(Boolean).at(-1);
  if (!handle) throw new Error("Mixcloud profile URL needs a handle");
  return handle;
}

export function catalogueMatchesProfile(
  artistProfile: string,
  profile: Profile,
): boolean {
  return profileAddresses(profile).includes(artistProfile.replace(/\/$/, ""));
}
