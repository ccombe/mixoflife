import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEventArchive, parseMixArchive, parseYearArchive } from "../src/archive.ts";
import { catalogueMatchesProfile, parseProfile } from "../src/profile.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, "utf8"));
}

const catalogueDir = path.resolve(ROOT, argValue("--dir") ?? "src/data");
const published = process.argv.includes("--published");
const dataDir = published ? path.join(ROOT, "public/data") : catalogueDir;

const profile = parseProfile(await readJson(path.join(dataDir, "profile.json")));
const mixes = parseMixArchive(await readJson(path.join(dataDir, "mixes.json")));
if (!catalogueMatchesProfile(mixes.artist.profile, profile)) {
  throw new Error(
    `Catalogue owner ${mixes.artist.profile} does not match profile ${profile.id}`,
  );
}
if (mixes.tracks.length === 0) throw new Error("Catalogue has no works");

if (published || catalogueDir === path.join(ROOT, "src/data")) {
  parseEventArchive(await readJson(path.join(ROOT, "public/data/events.json")));
  parseYearArchive(await readJson(path.join(ROOT, "public/data/year-stats.json")));
}

console.log(
  `Valid catalogue for ${profile.name}: ${mixes.tracks.length} works from ${mixes.artist.profile}`,
);
