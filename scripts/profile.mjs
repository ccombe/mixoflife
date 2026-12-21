import { readFile } from "node:fs/promises";
import path from "node:path";

export async function readProfile(root) {
  return JSON.parse(await readFile(path.join(root, "src/data/profile.json"), "utf8"));
}

export function profileAddresses(profile) {
  return [profile.soundcloud, profile.mixcloud, profile.youtube, profile.website]
    .filter(Boolean)
    .map((url) => String(url).replace(/\/$/, ""));
}

export function soundcloudTracksUrl(profile) {
  if (!profile.soundcloud) throw new Error("This profile has no SoundCloud address");
  return `${String(profile.soundcloud).replace(/\/$/, "")}/tracks`;
}

export function soundcloudHandle(profile) {
  if (!profile.soundcloud) throw new Error("This profile has no SoundCloud address");
  const handle = new URL(profile.soundcloud).pathname.split("/").filter(Boolean).at(-1);
  if (!handle) throw new Error("SoundCloud profile URL needs a handle");
  return handle;
}

export function mixcloudHandle(profile) {
  if (!profile.mixcloud) throw new Error("This profile has no Mixcloud address");
  const handle = new URL(profile.mixcloud).pathname.split("/").filter(Boolean).at(-1);
  if (!handle) throw new Error("Mixcloud profile URL needs a handle");
  return handle;
}

export function assertCatalogueOwner(archive, profile) {
  const current = String(archive?.artist?.profile || "").replace(/\/$/, "");
  const expected = profileAddresses(profile);
  if (current && expected.length > 0 && !expected.includes(current)) {
    throw new Error(
      `Refusing to overwrite ${archive.artist.name}'s catalogue with ${profile.name}. Keep each person's mixes in their own archive.`,
    );
  }
}
