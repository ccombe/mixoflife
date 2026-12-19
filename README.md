# Mix of Life

Interactive timeline of [Jimmy Brûs](https://soundcloud.com/jimmybrus) mixes, linked to world events around each release date.

## Open it

The built app is a single static file. No server needed:

```bash
open dist/index.html
```

Or double-click `dist/index.html`. Artwork and the SoundCloud player still load from the network.

To rebuild after a data or code change:

```bash
npm install
npm run build
```

## Develop

```bash
npm install
npm run scrape   # optional refresh; uses a local Chromium window, not the SoundCloud API
npm run dev
```

Open http://127.0.0.1:5173

## What you get

- Every public track on the SoundCloud profile, with posted date and artwork
- A zoomable timeline: years when zoomed out, months as you zoom, days around nearby events
- Network links from each mix to events in the same stretch of time
- Click a mix to play it, or click an event to see which mixes landed nearby

`npm run scrape` opens the tracks page, scrolls until the list finishes loading, and rewrites `src/data/mixes.json`.
