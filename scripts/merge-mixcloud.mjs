/**
 * Pull Mixcloud cloudcasts and merge them into src/data/mixes.json.
 * Same mix on SoundCloud and Mixcloud stays one timeline mark with two links.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/data/mixes.json");
const PUBLIC_OUT = path.join(ROOT, "public/data/mixes.json");
const PROFILE = "https://www.mixcloud.com/jimmybrs/";
const API = "https://api.mixcloud.com/jimmybrs/cloudcasts/?limit=100";

function norm(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function soundcloudSource(track) {
  return {
    platform: "soundcloud",
    url: track.url,
  };
}

function mixcloudSource(item) {
  return {
    platform: "mixcloud",
    url: item.url,
    key: item.key,
  };
}

function matchMixcloud(item, tracks) {
  const title = norm(item.name);
  const slug = norm(item.slug || item.key);
  let best = null;
  for (const track of tracks) {
    if (track.id.startsWith("mc-")) continue;
    const trackTitle = norm(track.title);
    const permalink = norm(track.permalink);
    let score = 0;
    if (title && trackTitle === title) score = 1;
    else if (slug.length >= 6 && permalink.includes(slug)) score = 0.96;
    else if (title.length >= 6 && permalink.includes(title)) score = 0.93;
    if (score > (best?.score ?? 0)) best = { track, score };
  }
  return best && best.score >= 0.93 ? best.track : null;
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
  const cloudcasts = await fetchCloudcasts();
  const soundcloud = archive.tracks
    .filter((track) => !String(track.id).startsWith("mc-"))
    .map((track) => {
      const { aliases, mixcloudUrl, mixcloudKey, ...rest } = track;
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
        mixcloudUrl: item.url,
        mixcloudKey: item.key,
        sources: [soundcloudSource(match), mixcloudSource(item)],
      });
      continue;
    }
    extras.push({
      id: `mc-${item.slug}`,
      title: item.name,
      permalink: item.key,
      url: item.url,
      artist: item.user?.name || archive.artist?.name || "Jimmy Brûs",
      postedAt: item.created_time.replace(/Z$/, ".000Z").replace(/\+00:00$/, ".000Z"),
      artwork:
        item.pictures?.["320wx320h"] ||
        item.pictures?.extra_large ||
        item.pictures?.large ||
        "",
      genre: item.tags?.[0]?.name || "Mix",
      plays: Number(item.play_count) || 0,
      comments: Number(item.comment_count) || 0,
      mixcloudUrl: item.url,
      mixcloudKey: item.key,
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
      mixcloud: track.mixcloudUrl,
      mixcloudTitle: track.aliases?.[0] || track.title,
    })),
    tracks,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  await mkdir(path.dirname(PUBLIC_OUT), { recursive: true });
  const text = `${JSON.stringify(payload, null, 2)}\n`;
  await writeFile(OUT, text);
  await writeFile(PUBLIC_OUT, text);
  console.log(
    `Merged ${cloudcasts.length} Mixcloud shows: ${merged.length} duplicates kept with two links, ${extras.length} Mixcloud-only mixes added, ${tracks.length} timeline marks.`,
  );
  return payload;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await mergeMixcloud();
}
