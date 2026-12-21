/**
 * Local SoundCloud scrape via a real browser.
 * SoundCloud's public pages are JS-rendered; this opens Chromium, scrolls the
 * tracks list, and writes src/data/mixes.json. Mixcloud merge then publishes
 * the archive. No SoundCloud API key.
 */
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertCatalogueOwner,
  readProfile,
  soundcloudHandle,
  soundcloudTracksUrl,
} from "./profile.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/data/mixes.json");
const profile = await readProfile(ROOT);
if (!profile.soundcloud) {
  throw new Error("This profile has no SoundCloud address. Write the JSON catalogue by hand, or add soundcloud to src/data/profile.json.");
}
const PROFILE = soundcloudTracksUrl(profile);
const HANDLE = soundcloudHandle(profile);

try {
  const existing = JSON.parse(await readFile(OUT, "utf8"));
  assertCatalogueOwner(existing, profile);
} catch (error) {
  if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
    // First scrape for this profile can create the catalogue.
  } else {
    throw error;
  }
}

function undouble(n) {
  const s = String(Number(n) || 0);
  if (s.length >= 2 && s.length % 2 === 0) {
    const half = s.length / 2;
    if (s.slice(0, half) === s.slice(half)) return Number(s.slice(0, half));
  }
  return Number(n) || 0;
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto(PROFILE, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForSelector(".lazyLoadingList__list > li", { timeout: 30000 });

await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = 0;
  let stable = 0;
  for (let i = 0; i < 80; i++) {
    window.scrollBy(0, 900);
    await sleep(350);
    const n = document.querySelectorAll(".lazyLoadingList__list > li").length;
    if (n === last) stable += 1;
    else {
      stable = 0;
      last = n;
    }
    if (n >= 128 && stable >= 5) break;
  }
  window.scrollTo(0, document.body.scrollHeight);
  await sleep(800);
});

const tracks = await page.evaluate(({ handle, artistName }) => {
  return Array.from(document.querySelectorAll(".lazyLoadingList__list > li")).map((li) => {
    const titleEl = li.querySelector("a.soundTitle__title, .soundTitle__title");
    const href =
      (titleEl && titleEl.getAttribute("href")) ||
      (li.querySelector("a.sound__coverArt") &&
        li.querySelector("a.sound__coverArt").getAttribute("href")) ||
      "";
    const title = titleEl
      ? (titleEl.getAttribute("title") || titleEl.textContent || "").trim()
      : "";
    const time = li.querySelector("time");
    const artworkSpan = li.querySelector(
      '.sound__artwork span[style*="background-image"], .image span[style*="background-image"]',
    );
    let artwork = "";
    if (artworkSpan) {
      const m = (artworkSpan.getAttribute("style") || "").match(
        /url\(["']?([^"')]+)["']?\)/,
      );
      if (m) artwork = m[1];
    }
    const genreEl = li.querySelector(".soundTitle__tag, .sc-tag");
    const playsEl = li.querySelector(".sc-ministats-plays");
    const userEl = li.querySelector(".soundTitle__usernameText");
    const commentsEl = li.querySelector(".sc-ministats-comments");
    return {
      id: href.replace(new RegExp(`^/${handle}/`), ""),
      title,
      permalink: href,
      url: href ? `https://soundcloud.com${href}` : "",
      artist: userEl ? userEl.textContent.trim() : artistName,
      postedAt: time ? time.getAttribute("datetime") : null,
      artwork,
      genre: genreEl ? genreEl.textContent.trim() : "",
      plays: playsEl
        ? Number(String(playsEl.getAttribute("title") || playsEl.textContent).replace(/[^0-9]/g, "")) || 0
        : 0,
      comments: commentsEl
        ? Number(
            String(commentsEl.getAttribute("title") || commentsEl.textContent).replace(/[^0-9]/g, ""),
          ) || 0
        : 0,
    };
  }).filter((t) => t.title && t.postedAt && t.url);
}, { handle: HANDLE, artistName: profile.name });

await browser.close();

const cleaned = tracks.map((t) => ({
  ...t,
  plays: undouble(t.plays),
  comments: undouble(t.comments),
  sources: [{ platform: "soundcloud", url: t.url }],
}));

const payload = JSON.stringify(
  {
    source: PROFILE,
    scrapedAt: new Date().toISOString(),
    method: "playwright-dom",
    artist: {
      name: profile.name,
      location: profile.location,
      profile: profile.soundcloud,
    },
    tracks: cleaned,
  },
  null,
  2,
);
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, payload);
console.log(`Wrote ${cleaned.length} tracks to ${OUT}`);
const { mergeMixcloud } = await import("./merge-mixcloud.mjs");
await mergeMixcloud();
