/**
 * Local SoundCloud scrape via a real browser.
 * SoundCloud's public pages are JS-rendered; this opens Chromium, scrolls the
 * tracks list, and writes public/data/mixes.json. No SoundCloud API key.
 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/data/mixes.json");
const PUBLIC_OUT = path.join(ROOT, "public/data/mixes.json");
const PROFILE = "https://soundcloud.com/jimmybrus/tracks";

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

const tracks = await page.evaluate(() => {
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
      id: href.replace(/^\/jimmybrus\//, ""),
      title,
      permalink: href,
      url: href ? `https://soundcloud.com${href}` : "",
      artist: userEl ? userEl.textContent.trim() : "Jimmy Brûs",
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
});

await browser.close();

const cleaned = tracks.map((t) => ({
  ...t,
  plays: undouble(t.plays),
  comments: undouble(t.comments),
}));

const payload = JSON.stringify(
  {
    source: PROFILE,
    scrapedAt: new Date().toISOString(),
    method: "playwright-dom",
    artist: {
      name: "Jimmy Brûs",
      location: "Sydney, Australia",
      profile: "https://soundcloud.com/jimmybrus",
    },
    tracks: cleaned,
  },
  null,
  2,
);
await mkdir(path.dirname(OUT), { recursive: true });
await mkdir(path.dirname(PUBLIC_OUT), { recursive: true });
await writeFile(OUT, payload);
await writeFile(PUBLIC_OUT, payload);
console.log(`Wrote ${cleaned.length} tracks to ${OUT}`);
const { mergeMixcloud } = await import("./merge-mixcloud.mjs");
await mergeMixcloud();
