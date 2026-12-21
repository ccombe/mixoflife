# Mix of Life

Interactive timeline of [Jimmy Brûs](https://soundcloud.com/jimmybrus) mixes on SoundCloud and [Mixcloud](https://www.mixcloud.com/jimmybrs/), linked to world events around each release date. The current person, page copy, and source addresses live in `src/data/profile.json`. Their mixes stay in `src/data/mixes.json`. Another person's catalogue can live in `catalogues/<id>/`. Agents rebuilding a catalogue should follow `AGENTS.md`.

## Open it

You need Node 22.6 or newer (the scripts use `--experimental-strip-types`), Python 3 for the archive builder, and `npm install` once.

The catalogue lives in JSON beside the app, so the built site is a folder rather than one HTML file. Serve that folder:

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

## Add or refresh mixes

`src/data/mixes.json` is the catalogue the site builds from. Two commands refresh it from the networks, and you can also edit it by hand:

```bash
npm run scrape      # SoundCloud refresh for the profile, then Mixcloud merge, then republish
npm run mixcloud    # Mixcloud merge only
```

Both commands read the addresses in `src/data/profile.json` and refuse to overwrite a catalogue whose `artist.profile` belongs to someone else. `npm run scrape` opens a local Chromium window, so run `npx playwright install chromium` once if it is missing. Both commands republish `public/data/`.

To add or edit a mix by hand, change `src/data/mixes.json`. Each track needs `id`, `title`, `url`, `artist`, `postedAt`, and at least one entry in `sources` with `platform` and `url`; `permalink`, `artwork`, `genre`, `plays`, and `comments` may be empty or zero. Then republish and check:

```bash
npm run archive     # rebuild events and copy mixes, profile, and year stats into public/data/
npm run validate    # check required fields and owner match, live and published
npm run build
```

## Add or edit events and year stats

World events live in `src/data/events.json`, and yearly births, deaths, conflicts, and wars in `src/data/year-stats.json`. Edit them there, then run `npm run archive` to rebuild `public/data/events.json` and copy the rest. An event needs `id`, `title`, `year` (negative for BCE), `region`, `place`, `category`, `weight`, `summary`, and `wiki`; `date` is the day when it has one, `group` is optional, and `speculative` marks an imagined future event. `scripts/build-archive.py` adds its own deep-time and sky events from `EXTRA`, and an `id` already in `events.json` wins.

## Add another person

The live files stay Jimmy Brûs in `src/data/`. Put another person's `profile.json` and `mixes.json` in `catalogues/<id>/`, keeping each person's files together. The full checklist, including hand-written catalogues and YouTube sources, is in `docs/build-catalogue.md`; the JSON contract is `docs/catalogue.schema.json`; `docs/examples/youtube-catalogue/` is a complete worked example. Check a side catalogue with:

```bash
node --experimental-strip-types scripts/validate-catalogue.ts --dir catalogues/<id>
```

Only copy those files into `src/data/` when you mean to replace the live site.

## Check your work

```bash
npm test            # module tests
npm run typecheck   # TypeScript only, without a build
npm run validate    # catalogue contract, live and published
npm run build       # archive, typecheck, and bundle into dist/
```

## Develop

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173. Source modules and their tests live in `src/`; catalogue scraping, archiving, and validation live in `scripts/`.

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

The published archive is plain JSON in `public/data/`. Source catalogues stay in `src/data/`. `npm run archive` compiles events and copies mixes, profile, and year stats into `public/data/` without rewriting the source catalogues. At a few hundred events that is smaller and faster than a SQLite or WASM database: the browser keeps the list in memory, and the timeline only draws events that are on screen and, when zoomed far out, the heavier marks.

`npm run scrape` opens the tracks page, scrolls until the list finishes loading, then merges Mixcloud and publishes the archive. `npm run mixcloud` refreshes just the Mixcloud merge and republishes.
