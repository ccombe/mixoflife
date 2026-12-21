/**
 * Pull Mixcloud cloudcasts and merge them into src/data/mixes.json.
 * Same mix on SoundCloud and Mixcloud stays one timeline mark with two links.
 * The archive compiler then publishes public/data.
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { matchMixcloud, mixcloudSource, soundcloudSource } from "./mix-match.mjs";
import { assertCatalogueOwner, mixcloudHandle, readProfile } from "./profile.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/data/mixes.json");
const profile = await readProfile(ROOT);
if (!profile.mixcloud) {
  throw new Error("This profile has no Mixcloud address. Skip Mixcloud merge, or add mixcloud to src/data/profile.json.");
}
const PROFILE = `${String(profile.mixcloud).replace(/\/$/, "")}/`;
const API = `https://api.mixcloud.com/${mixcloudHandle(profile)}/cloudcasts/?limit=100`;

function publishArchive() {
  return new Promise((resolve, reject) => {
    const child = spawn("python3", ["scripts/build-archive.py"], {
      cwd: ROOT,
      stdio: "inherit",
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`archive publish failed with code ${code}`));
    });
  });
}

async function fetchCloudcasts() {
  const items = [];
  let url = API;
  while (url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Mixcloud fetch failed: ${response.status} ${url}`);
    }
    const payload = await response.json();
    items.push(...(payload.data || []));
    url = payload.paging?.next || null;
  }
  return items;
}

export async function mergeMixcloud() {
  const archive = JSON.parse(await readFile(OUT, "utf8"));
  assertCatalogueOwner(archive, profile);
  const cloudcasts = await fetchCloudcasts();
  const soundcloud = archive.tracks
    .filter((track) => !String(track.id).startsWith("mc-"))
    .map((track) => {
      const { aliases, mixcloudUrl, mixcloudKey, sources, ...rest } = track;
      return {
        ...rest,
        sources: [soundcloudSource(track)],
      };
    });

  const used = new Set();
  const merged = [];
  const extras = [];

  for (const item of cloudcasts) {
    const match = matchMixcloud(item, soundcloud);
    if (match && !used.has(match.id)) {
      used.add(match.id);
      const aliases = match.title === item.name ? [] : [item.name];
      merged.push({
        ...match,
        aliases: aliases.length ? aliases : undefined,
        sources: [soundcloudSource(match), mixcloudSource(item)],
      });
      continue;
    }
    extras.push({
      id: `mc-${item.slug}`,
      title: item.name,
      permalink: item.key,
      url: item.url,
      artist: item.user?.name || archive.artist?.name || profile.name,
      postedAt: item.created_time.replace(/Z$/, ".000Z").replace(/\+00:00$/, ".000Z"),
      artwork:
        item.pictures?.["320wx320h"] ||
        item.pictures?.extra_large ||
        item.pictures?.large ||
        "",
      genre: item.tags?.[0]?.name || "Mix",
      plays: Number(item.play_count) || 0,
      comments: Number(item.comment_count) || 0,
      sources: [mixcloudSource(item)],
    });
  }

  const unmatchedSoundcloud = soundcloud.filter((track) => !used.has(track.id));
  const tracks = [...unmatchedSoundcloud, ...merged, ...extras].sort(
    (a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt),
  );

  const payload = {
    ...archive,
    sources: {
      soundcloud: archive.sources?.soundcloud || archive.source,
      mixcloud: PROFILE,
    },
    mixcloudMergedAt: new Date().toISOString(),
    duplicates: merged.map((track) => ({
      id: track.id,
      title: track.title,
      soundcloud: track.url,
      mixcloud: track.sources.find((source) => source.platform === "mixcloud")?.url,
      mixcloudTitle: track.aliases?.[0] || track.title,
    })),
    tracks,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  const text = `${JSON.stringify(payload, null, 2)}\n`;
  await writeFile(OUT, text);
  console.log(
    `Merged ${cloudcasts.length} Mixcloud shows: ${merged.length} duplicates kept with two links, ${extras.length} Mixcloud-only mixes added, ${tracks.length} timeline marks.`,
  );
  await publishArchive();
  return payload;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await mergeMixcloud();
}
