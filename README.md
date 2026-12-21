# Mix of Life

Interactive timeline of [Jimmy Brûs](https://soundcloud.com/jimmybrus) mixes on SoundCloud and [Mixcloud](https://www.mixcloud.com/jimmybrs/), linked to world events around each release date. The current person, page copy, and source addresses live in `src/data/profile.json`. Their mixes stay in `src/data/mixes.json`. Another person's catalogue can live in `catalogues/<id>/`. Agents rebuilding a catalogue should follow `AGENTS.md`.

## Open it

The catalogue now lives in JSON beside the app, so the built site is a folder rather than one HTML file. Serve that folder:

```bash
npm run build
npm run preview
```

Or open `dist/` with any static server. Artwork and the players still load from the network.

To rebuild after a data or code change:

```bash
npm install
npm run build
```

## Develop

```bash
npm install
npm run scrape     # optional SoundCloud refresh for the current profile; uses a local Chromium window, not the SoundCloud API
npm run mixcloud   # merge Mixcloud cloudcasts for the current profile; same mix on both sites keeps two links
npm run validate   # check the live profile and catalogue
npm run dev
```

Open http://127.0.0.1:5173

## What you get

- Every public track on the SoundCloud profile, plus Mixcloud cloudcasts, with posted date and artwork
- Duplicate uploads of the same mix stay one mark and keep both SoundCloud and Mixcloud links
- A zoomable timeline: years when zoomed out, months as you zoom, days around nearby events
- Network links from each mix to events in the same stretch of time
- Search that jumps to a mix or event even when it is off the current view
- Separate filters for place and kind, so Australia and plagues can be chosen together
- Sky and astronomy marks for eclipses, comets, quasars, black holes, and other discoveries
- Quiet stretches of years, decades, or millennia are compressed, with Earlier and Later skipping to the next mix or event
- Click a mix to play it, or click an event to see which mixes landed nearby

The published archive is plain JSON in `public/data/`. Source catalogues stay in `src/data/`. `npm run archive` compiles events and copies mixes and year stats into `public/data/` without rewriting the source catalogues. At a few hundred events that is smaller and faster than a SQLite or WASM database: the browser keeps the list in memory, and the timeline only draws events that are on screen and, when zoomed far out, the heavier marks.

`npm run scrape` opens the tracks page, scrolls until the list finishes loading, then merges Mixcloud and publishes the archive. `npm run mixcloud` refreshes just the Mixcloud merge and republishes.
