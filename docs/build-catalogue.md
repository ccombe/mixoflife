# Build a catalogue

Use this when the live catalogue needs a refresh, another artist needs a catalogue, or the works have to be pulled from the public web or written as JSON.

The live site reads one catalogue: `src/data/profile.json` and `src/data/mixes.json`. World events and year totals stay shared.

## 1. Name the person and the destination

Ask whose works these are, and whether this copy should keep Jimmy Brûs as the live catalogue.

- Refreshing Jimmy: write the live files in `src/data/`.
- Adding someone else: write `catalogues/<id>/profile.json` and `catalogues/<id>/mixes.json`. Copy those files onto the live paths only when the human asked this copy to become that person's site.

Done when the person, the destination folder, and the keep-or-replace choice are written down.

## 2. Collect public addresses

Collect every public address the human has: SoundCloud, Mixcloud, YouTube, a website or blog, or a JSON catalogue they already trust.

Write `profile.json` with `id`, `name`, `location`, `title`, `lede`, and at least one of `soundcloud`, `mixcloud`, `youtube`, or `website`. Match `docs/catalogue.schema.json`.

Done when `profile.json` parses and the chosen address is the one the human named.

## 3. Build the works list

Use the first path that can finish the catalogue:

1. SoundCloud address present: `npm run scrape`. That command refreshes SoundCloud, then merges Mixcloud when the profile has a Mixcloud address.
2. Mixcloud address present and SoundCloud already collected: `npm run mixcloud`.
3. YouTube, a blog, another site, or a failed scrape: write `mixes.json` by hand from the public pages. Copy `docs/examples/youtube-catalogue/`.
4. A JSON catalogue the human supplied: copy it into the destination after it matches the schema.

Each work needs `id`, `title`, `url`, `artist`, `postedAt`, and at least one source with `platform` and `url`. Keep `permalink`, `artwork`, `genre`, `plays`, and `comments`; empty strings and zeroes are valid. Dates come from the public page. `artist.profile` must be one of the profile addresses.

A complete hand-written JSON catalogue is a finished build.

Done when every public work the human asked for is in `mixes.json` with a real date and source URL.

## 4. Validate and publish

Run `npm run validate` for the live catalogue. For a side catalogue, run:

```bash
node --experimental-strip-types scripts/validate-catalogue.ts --dir catalogues/<id>
```

Then run `npm test`. If this catalogue is the live one, run `npm run archive` and open the timeline.

Done when validation reports the person's name and work count, tests pass, and Jimmy's 137 mixes are still in `src/data/mixes.json` unless the human asked to replace this copy.
