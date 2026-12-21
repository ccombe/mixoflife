import * as d3 from "d3";
import { startCosmos } from "./cosmos.ts";
import { flagMarkup, flagUrl, markColor } from "./flags.ts";
import { linkMixesToEvents } from "./link.ts";
import {
  KIND_OPTIONS,
  PLACE_OPTIONS,
  eventStroke,
  isKindFilter,
  isPlaceFilter,
  type KindFilter,
  type PlaceFilter,
} from "./regions.ts";
import {
  COSMOS_START,
  FUTURE_END,
  buildScale,
  formatGap,
  formatWhen,
  yearFromIso,
  type TimelineScale,
} from "./time.ts";
import { parseEventArchive, parseMixArchive, parseYearArchive } from "./archive.ts";
import { platformLabel, playerMarkup, sourceLabel } from "./player.ts";
import { catalogueMatchesProfile, parseProfile, type Profile } from "./profile.ts";
import type {
  Link,
  Mix,
  WorldEvent,
  YearArchive,
  YearStat,
} from "./types.ts";
import {
  drawableEvents,
  eventMatchesQuery,
  visibleEvents,
  type Visibility,
} from "./visibility.ts";
import {
  eraYears,
  filterTravel,
  markCamera,
  searchTravel,
  skipTravel,
  yearCamera,
  type Travel,
} from "./view.ts";

type MixNode = Mix & { kind: "mix"; x: number; y: number; year: number };
type EventNode = WorldEvent & { kind: "event"; x: number; y: number };
type YearNode = YearStat & { kind: "year"; id: string; x: number; y: number };
type Node = MixNode | EventNode | YearNode;

const cosmosCanvas = document.querySelector<HTMLCanvasElement>("#cosmos")!;
const cosmos = startCosmos(cosmosCanvas);
const stage = d3.select<SVGSVGElement, unknown>("#stage");
const detail = document.querySelector<HTMLElement>("#detail")!;
const hover = document.querySelector<HTMLElement>("#hover")!;
const searchInput = document.querySelector<HTMLInputElement>("#search")!;
const resultsEl = document.querySelector<HTMLElement>("#results")!;
const windowSelect = document.querySelector<HTMLSelectElement>("#window")!;
const placeSelect = document.querySelector<HTMLSelectElement>("#place")!;
const kindSelect = document.querySelector<HTMLSelectElement>("#kind")!;
const yearsEl = document.querySelector<HTMLElement>("#years")!;
const erasEl = document.querySelector<HTMLElement>(".eras")!;
const skipsEl = document.querySelector<HTMLElement>(".skips")!;
const statusEl = document.querySelector<HTMLElement>(".status")!;

let yearsArchive: YearArchive;
let profileName = "this catalogue";
let mixes: Mix[] = [];
let events: WorldEvent[] = [];
let yearStats: YearStat[] = [];
let years: string[] = [];

let windowDays = Number(windowSelect.value);
let placeFilter: PlaceFilter = isPlaceFilter(placeSelect.value) ? placeSelect.value : "all";
let kindFilter: KindFilter = isKindFilter(kindSelect.value) ? kindSelect.value : "all";
let query = "";
let selectedId: string | null = null;
let transform = d3.zoomIdentity;
let scale: TimelineScale = buildScale([]);
let visibility: Visibility = visibleEvents({
  events: [],
  mixes: [],
  place: "all",
  kind: "all",
  query: "",
  selectedId: null,
});
let links: Link[] = [];
let modelDirty = true;

function dataUrl(name: string) {
  return new URL(`./data/${name}`, window.location.href).href;
}

async function loadJson(name: string): Promise<unknown> {
  const response = await fetch(dataUrl(name));
  if (!response.ok) throw new Error(`Could not load ${name}`);
  return response.json();
}

function applyProfile(profile: Profile) {
  document.title = `${profile.title} — ${profile.name}`;
  const heading = document.querySelector("h1");
  if (heading) heading.textContent = profile.title;
  const lede = document.querySelector(".lede");
  if (lede) lede.textContent = profile.lede;
}

function fillSelect(select: HTMLSelectElement, options: { value: string; label: string }[], current: string) {
  select.innerHTML = options
    .map((option) => `<option value="${option.value}"${option.value === current ? " selected" : ""}>${option.label}</option>`)
    .join("");
}

function refreshModel() {
  visibility = visibleEvents({
    events,
    mixes,
    place: placeFilter,
    kind: kindFilter,
    query,
    selectedId,
  });
  scale = buildScale(visibility.landmarkYears);
  links = linkMixesToEvents(mixes, visibility.linkable, windowDays);
  modelDirty = false;
}

function invalidateModel() {
  modelDirty = true;
}

function size() {
  const rect = stage.node()!.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

function scales() {
  const { width } = size();
  const mixSpanPx = Math.max(width * 4.2, mixes.length * 42);
  const mixCamera = scale.mixCameraSpan();
  const mixAxis = mixCamera.endAxis - mixCamera.startAxis;
  const axisMin = scale.axisFromYear(COSMOS_START) - 1.5;
  const axisMax = scale.axisFromYear(FUTURE_END) + 1.5;
  const rangeWidth = mixSpanPx * ((axisMax - axisMin) / mixAxis);
  const x = d3.scaleLinear().domain([axisMin, axisMax]).range([80, rangeWidth]);
  return { x };
}

function layout(x: d3.ScaleLinear<number, number>): Node[] {
  const mixNodes: MixNode[] = mixes.map((mix, i) => {
    const year = yearFromIso(mix.postedAt);
    return {
      ...mix,
      kind: "mix",
      year,
      x: x(scale.axisFromYear(year)),
      y: -36 - (i % 5) * 34,
    };
  });
  const eventNodes: EventNode[] = events.map((event, i) => ({
    ...event,
    kind: "event",
    x: x(scale.axisFromYear(event.year)),
    y: 52 + (i % 4) * 34,
  }));
  const yearNodes: YearNode[] = yearStats.map((stat) => ({
    ...stat,
    kind: "year",
    id: `year-${stat.year}`,
    x: x(scale.axisFromYear(stat.year + 0.5)),
    y: 0,
  }));
  return [...mixNodes, ...eventNodes, ...yearNodes];
}

function visibleYears(zoomedX: d3.ScaleLinear<number, number>, width: number) {
  const startYear = scale.yearFromAxis(zoomedX.invert(0));
  const endYear = scale.yearFromAxis(zoomedX.invert(width));
  return { startYear, endYear, span: Math.max(1 / 365, endYear - startYear) };
}

function mixHaystack(mix: Mix): string {
  return [
    mix.title,
    mix.genre,
    mix.artist,
    mix.postedAt,
    ...(mix.aliases ?? []),
    ...mix.sources.map((source) => `${source.platform} ${source.url}`),
  ]
    .join(" ")
    .toLowerCase();
}

function matches(node: Node): boolean {
  if (!query) return true;
  if (node.kind === "mix") return mixHaystack(node).includes(query);
  if (node.kind === "event") return eventMatchesQuery(node, query);
  return `${node.year} births deaths wars`.includes(query);
}

function searchHits(): Node[] {
  if (!query) return [];
  const { x } = scales();
  return layout(x).filter((node) => node.kind !== "year" && matches(node));
}

function showResults() {
  if (!query) {
    resultsEl.hidden = true;
    resultsEl.innerHTML = "";
    return;
  }
  const hits = searchHits().slice(0, 12);
  resultsEl.hidden = false;
  if (hits.length === 0) {
    resultsEl.innerHTML = `<p>No mix or event matches “${escapeHtml(query)}”.</p>`;
    return;
  }
  resultsEl.innerHTML = hits
    .map((node) => {
      if (node.kind === "year") return "";
      const when =
        node.kind === "mix"
          ? formatWhen(node.year, node.postedAt)
          : formatWhen(node.year, node.date);
      const kind = node.kind === "mix" ? "Mix" : node.speculative ? "Imagined future" : "Event";
      return `<button type="button" data-jump="${node.id}"><span class="kind">${kind} · ${escapeHtml(when)}</span><strong>${escapeHtml(node.title)}</strong></button>`;
    })
    .join("");
  resultsEl.querySelectorAll<HTMLButtonElement>("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      jumpToId(btn.dataset.jump ?? "");
      select(btn.dataset.jump ?? null);
      resultsEl.hidden = true;
    });
  });
}

function showHover(html: string, clientX: number, clientY: number) {
  hover.hidden = false;
  hover.innerHTML = html;
  const pad = 16;
  const width = hover.offsetWidth;
  const height = hover.offsetHeight;
  const left = Math.min(window.innerWidth - width - pad, clientX + 18);
  const top = Math.min(window.innerHeight - height - pad, clientY + 18);
  hover.style.left = `${Math.max(pad, left)}px`;
  hover.style.top = `${Math.max(pad, top)}px`;
}

function hideHover() {
  hover.hidden = true;
  hover.innerHTML = "";
}

function eventMark(place: string, region: string) {
  return flagMarkup(place, region, escapeHtml);
}

function compact(value: number) {
  return new Intl.NumberFormat("en-AU", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function render() {
  if (modelDirty) refreshModel();
  const { width, height } = size();
  const { x } = scales();
  const nodes = layout(x);
  const mixById = new Map(nodes.filter((n) => n.kind === "mix").map((n) => [n.id, n as MixNode]));
  const eventById = new Map(
    nodes.filter((n) => n.kind === "event").map((n) => [n.id, n as EventNode]),
  );
  const yearNodes = nodes.filter((n) => n.kind === "year") as YearNode[];
  const midY = height * 0.46;

  stage.attr("viewBox", `0 0 ${width} ${height}`);
  stage.selectAll("*").remove();

  const root = stage.append("g").attr("class", "viewport");
  const zoomedX = transform.rescaleX(x);
  const { startYear, endYear, span } = visibleYears(zoomedX, width);
  const ticks = scale.ticks(
    startYear,
    endYear,
    span,
    events.map((event) => ({ year: event.year, title: event.title })),
  );
  const drawable = new Set(drawableEvents(visibility.revealed, span, selectedId, query).map((event) => event.id));

  const axis = root.append("g").attr("class", "axis").attr("transform", `translate(0,${midY})`);
  axis
    .append("line")
    .attr("x1", 0)
    .attr("x2", width)
    .attr("stroke", "rgba(236,231,247,0.28)");
  for (const gap of scale.quietGaps()) {
    const x1 = zoomedX(gap.startAxis);
    const x2 = zoomedX(gap.endAxis);
    if (x2 < 0 || x1 > width || x2 - x1 < 28) continue;
    if (span < 8 && gap.endYear - gap.startYear < 20) continue;
    axis
      .append("line")
      .attr("x1", Math.max(0, x1))
      .attr("x2", Math.min(width, x2))
      .attr("y1", 0)
      .attr("y2", 0)
      .attr("stroke", "rgba(143,212,234,0.55)")
      .attr("stroke-dasharray", "2 6");
    if (x2 - x1 > 72) {
      axis
        .append("text")
        .attr("x", (Math.max(0, x1) + Math.min(width, x2)) / 2)
        .attr("y", -10)
        .attr("text-anchor", "middle")
        .attr("fill", "#8fd4ea")
        .attr("font-size", 10)
        .text(formatGap(gap.startYear, gap.endYear));
    }
  }
  for (const tick of ticks) {
    const gx = zoomedX(tick.axis);
    if (gx < -40 || gx > width + 40) continue;
    axis
      .append("line")
      .attr("x1", gx)
      .attr("x2", gx)
      .attr("y1", 0)
      .attr("y2", 6)
      .attr("stroke", "rgba(236,231,247,0.28)");
    axis
      .append("text")
      .attr("x", gx)
      .attr("y", 18)
      .attr("text-anchor", "middle")
      .attr("fill", "#c9c2de")
      .attr("font-size", 11)
      .text(tick.label.length > 22 ? `${tick.label.slice(0, 20)}…` : tick.label);
  }

  const grid = root.append("g").attr("class", "grid");
  for (const tick of ticks) {
    const gx = zoomedX(tick.axis);
    if (gx < 0 || gx > width) continue;
    grid
      .append("line")
      .attr("x1", gx)
      .attr("x2", gx)
      .attr("y1", 12)
      .attr("y2", height - 12)
      .attr("stroke", "rgba(143,212,234,0.08)");
  }

  const linkedMixes = new Set<string>();
  const linkedEvents = new Set<string>();
  if (selectedId) {
    for (const link of links) {
      if (link.mixId === selectedId || link.eventId === selectedId) {
        linkedMixes.add(link.mixId);
        linkedEvents.add(link.eventId);
      }
    }
    linkedMixes.add(selectedId);
    linkedEvents.add(selectedId);
  }

  const linkLayer = root.append("g").attr("class", "links");
  for (const link of links) {
    const mix = mixById.get(link.mixId);
    const event = eventById.get(link.eventId);
    if (!mix || !event || !drawable.has(event.id)) continue;
    const active = !selectedId || link.mixId === selectedId || link.eventId === selectedId;
    const visible = matches(mix) && matches(event);
    const x1 = transform.applyX(mix.x);
    const x2 = transform.applyX(event.x);
    if ((x1 < -40 && x2 < -40) || (x1 > width + 40 && x2 > width + 40)) continue;
    linkLayer
      .append("path")
      .attr("d", `M${x1},${midY + mix.y} C${x1},${midY} ${x2},${midY} ${x2},${midY + event.y}`)
      .attr("fill", "none")
      .attr("stroke", active && visible ? "rgba(143,212,234,0.55)" : "rgba(197,122,212,0.1)")
      .attr("stroke-width", selectedId && active ? 1.6 : 1);
  }

  const eventLayer = root.append("g").attr("class", "events");
  for (const event of eventById.values()) {
    const cx = transform.applyX(event.x);
    if (cx < -40 || cx > width + 40) continue;
    if (!drawable.has(event.id)) continue;
    const dim = (selectedId && !linkedEvents.has(event.id)) || !matches(event);
    const g = eventLayer
      .append("g")
      .attr("transform", `translate(${cx},${midY + event.y})`)
      .attr("opacity", dim ? 0.34 : 1)
      .style("cursor", "pointer")
      .on("click", (ev) => {
        ev.stopPropagation();
        select(event.id);
      })
      .on("pointerenter", (ev) => {
        showHover(
          `${eventMark(event.place, event.region)}<h2>${escapeHtml(event.title)}</h2><p>${escapeHtml(
            formatWhen(event.year, event.date),
          )} · ${escapeHtml(event.region)}</p><p>${escapeHtml(event.summary)}</p>`,
          ev.clientX,
          ev.clientY,
        );
      })
      .on("pointerleave", hideHover);
    const url = flagUrl(event.place);
    g.append("rect")
      .attr("x", -13)
      .attr("y", -9)
      .attr("width", 26)
      .attr("height", 18)
      .attr("rx", 3)
      .attr("fill", "#070612")
      .attr("stroke", eventStroke(event))
      .attr("stroke-width", selectedId === event.id ? 2 : 1);
    if (url) {
      g.append("image")
        .attr("href", url)
        .attr("x", -12)
        .attr("y", -8)
        .attr("width", 24)
        .attr("height", 16)
        .attr("preserveAspectRatio", "xMidYMid slice");
    } else {
      g.append("circle").attr("r", 6).attr("fill", markColor(event.place));
    }
    if (
      span < 90 ||
      event.speculative ||
      (event.year < 1900 && span > 40) ||
      selectedId === event.id ||
      linkedEvents.has(event.id) ||
      (query && matches(event))
    ) {
      g.append("text")
        .attr("y", 24)
        .attr("text-anchor", "middle")
        .attr("fill", "#ece7f7")
        .attr("font-size", 10)
        .text(event.title.length > 26 ? `${event.title.slice(0, 24)}…` : event.title);
    }
  }

  const mixLayer = root.append("g").attr("class", "mixes");
  for (const mix of mixById.values()) {
    const cx = transform.applyX(mix.x);
    if (cx < -40 || cx > width + 40) continue;
    const dim = (selectedId && !linkedMixes.has(mix.id)) || !matches(mix);
    const g = mixLayer
      .append("g")
      .attr("transform", `translate(${cx},${midY + mix.y})`)
      .attr("opacity", dim ? 0.32 : 1)
      .style("cursor", "pointer")
      .on("click", (ev) => {
        ev.stopPropagation();
        select(mix.id);
      })
      .on("pointerenter", (ev) => {
        showHover(
          `${mix.artwork ? `<img class="flag" src="${mix.artwork}" alt="" style="width:3rem;height:3rem;border-radius:8px" />` : ""}<h2>${escapeHtml(
            mix.title,
          )}</h2><p>${escapeHtml(formatWhen(mix.year, mix.postedAt))} · ${escapeHtml(mix.genre || "Mix")}</p>`,
          ev.clientX,
          ev.clientY,
        );
      })
      .on("pointerleave", hideHover);
    const r = selectedId === mix.id ? 16 : 12;
    if (selectedId === mix.id || linkedMixes.has(mix.id)) {
      g.append("circle").attr("r", r + 8).attr("fill", "rgba(143,212,234,0.12)");
    }
    g.append("circle").attr("r", r + 2).attr("fill", "#070612");
    g.append("circle")
      .attr("r", r + 1.5)
      .attr("fill", "none")
      .attr("stroke", selectedId === mix.id ? "#8fd4ea" : "rgba(236,231,247,0.35)")
      .attr("stroke-width", 1);
    if (mix.artwork) {
      const clipId = `clip-${mix.id.replace(/[^a-z0-9_-]/gi, "")}`;
      g.append("clipPath").attr("id", clipId).append("circle").attr("r", r);
      g.append("image")
        .attr("href", mix.artwork)
        .attr("x", -r)
        .attr("y", -r)
        .attr("width", r * 2)
        .attr("height", r * 2)
        .attr("clip-path", `url(#${clipId})`)
        .attr("preserveAspectRatio", "xMidYMid slice");
    } else {
      g.append("circle").attr("r", r).attr("fill", "#24183c");
    }
    if (span < 2.2 || selectedId === mix.id || (query && matches(mix))) {
      g.append("text")
        .attr("y", -r - 8)
        .attr("text-anchor", "middle")
        .attr("fill", "#ece7f7")
        .attr("font-size", 11)
        .text(mix.title.length > 26 ? `${mix.title.slice(0, 24)}…` : mix.title);
    }
  }

  if (span < 40) {
    const yearLayer = root.append("g").attr("class", "year-stats");
    for (const stat of yearNodes) {
      const cx = transform.applyX(stat.x);
      if (cx < -50 || cx > width + 50) continue;
      const g = yearLayer
        .append("g")
        .attr("transform", `translate(${cx},${height - 58})`)
        .style("cursor", "pointer")
        .on("click", (ev) => {
          ev.stopPropagation();
          select(stat.id);
        })
        .on("pointerenter", (ev) => {
          showHover(yearHover(stat), ev.clientX, ev.clientY);
        })
        .on("pointerleave", hideHover);
      g.append("rect")
        .attr("x", -34)
        .attr("y", -22)
        .attr("width", 68)
        .attr("height", 44)
        .attr("rx", 8)
        .attr("fill", "rgba(20,16,40,0.82)")
        .attr("stroke", "rgba(236,231,247,0.16)");
      g.append("text")
        .attr("text-anchor", "middle")
        .attr("y", -6)
        .attr("fill", "#7dcea0")
        .attr("font-size", 10)
        .text(`${compact(stat.births)} born`);
      g.append("text")
        .attr("text-anchor", "middle")
        .attr("y", 8)
        .attr("fill", "#e2b07a")
        .attr("font-size", 10)
        .text(`${compact(stat.deaths)} died`);
      g.append("text")
        .attr("text-anchor", "middle")
        .attr("y", 20)
        .attr("fill", "#e07a8a")
        .attr("font-size", 10)
        .text(stat.wars == null ? "wars n/a" : `${stat.wars} wars`);
    }
  }
}

function yearHover(stat: YearStat) {
  const projected =
    stat.birthsProjected || stat.deathsProjected
      ? "<p>UN figures for this year are medium-variant estimates.</p>"
      : "";
  const wars =
    stat.wars == null
      ? "<p>UCDP war counts currently run through 2025.</p>"
      : `<p>${stat.conflicts} armed conflicts, ${stat.wars} of them wars.</p>`;
  return `<h2>${stat.year}</h2><p>${compact(stat.births)} births · ${compact(stat.deaths)} deaths worldwide</p>${wars}${projected}`;
}

function nearbyLabel(days: number, fallback: boolean) {
  const unit = `${days} day${days === 1 ? "" : "s"}`;
  return fallback ? `${unit} away, outside the link window` : `${unit} away`;
}

function select(id: string | null) {
  selectedId = id;
  invalidateModel();
  hideHover();
  render();
  if (!id) {
    detail.hidden = true;
    detail.innerHTML = "";
    return;
  }
  const mix = mixes.find((m) => m.id === id);
  const event = events.find((e) => e.id === id);
  const stat = yearStats.find((row) => `year-${row.year}` === id);
  detail.hidden = false;
  if (mix) {
    const related = links
      .filter((l) => l.mixId === mix.id)
      .map((l) => ({ event: events.find((e) => e.id === l.eventId)!, days: l.days, fallback: l.fallback }));
    const sources = mix.sources;
    const players = sources.map((source) => playerMarkup(mix.title, source)).join("");
    const linksOut = sources
      .map((source) => {
        return `<p><a href="${source.url}" target="_blank" rel="noreferrer">${sourceLabel(source.platform)}</a></p>`;
      })
      .join("");
    detail.innerHTML = `
      <button class="close" type="button" aria-label="Close">Close</button>
      ${mix.artwork ? `<img class="cover" src="${mix.artwork}" alt="" />` : ""}
      <h2>${escapeHtml(mix.title)}</h2>
      <p class="meta">${escapeHtml(mix.artist)} · ${formatWhen(yearFromIso(mix.postedAt), mix.postedAt)} · ${escapeHtml(mix.genre || "Mix")}${
        sources.length > 1
          ? ` · on ${sources.map((source) => platformLabel(source.platform)).join(" and ")}`
          : sources[0] && sources[0].platform !== "soundcloud"
            ? ` · ${platformLabel(sources[0].platform)}`
            : ""
      }</p>
      ${players}
      ${linksOut}
      <h3>Around this week</h3>
      <ul>
        ${related
          .map(
            (row) =>
              `<li>${eventMark(row.event.place, row.event.region)} <button type="button" data-jump="${row.event.id}">${escapeHtml(row.event.title)}</button> · ${nearbyLabel(row.days, row.fallback)}</li>`,
          )
          .join("")}
      </ul>
    `;
  } else if (event) {
    const related = links
      .filter((l) => l.eventId === event.id)
      .map((l) => ({ mix: mixes.find((m) => m.id === l.mixId)!, days: l.days, fallback: l.fallback }));
    detail.innerHTML = `
      <button class="close" type="button" aria-label="Close">Close</button>
      ${eventMark(event.place, event.region)}
      <h2>${escapeHtml(event.title)}</h2>
      <p class="meta">${formatWhen(event.year, event.date)} · ${escapeHtml(event.region)}${
        event.speculative ? " · imagined future" : ""
      }</p>
      <p>${escapeHtml(event.summary)}</p>
      <p><a href="${event.wiki}" target="_blank" rel="noreferrer">Read on Wikipedia</a></p>
      <h3>Mixes nearby</h3>
      <ul>
        ${
          related.length
            ? related
                .map(
                  (row) =>
                    `<li><button type="button" data-jump="${row.mix.id}">${escapeHtml(row.mix.title)}</button> · ${nearbyLabel(row.days, row.fallback)}</li>`,
                )
                .join("")
            : "<li>No mix landed inside the current window. Widen the link window to see more.</li>"
        }
      </ul>
    `;
  } else if (stat) {
    const mixesThatYear = mixes.filter((mix) => mix.postedAt.startsWith(String(stat.year)));
    detail.innerHTML = `
      <button class="close" type="button" aria-label="Close">Close</button>
      <h2>${stat.year} in the world</h2>
      <p class="meta">Yearly totals around mixes by ${escapeHtml(profileName)}</p>
      <dl class="stats">
        <div><dt>Births</dt><dd>${stat.births.toLocaleString("en-AU")}</dd></div>
        <div><dt>Deaths</dt><dd>${stat.deaths.toLocaleString("en-AU")}</dd></div>
        <div><dt>Armed conflicts</dt><dd>${stat.conflicts ?? "Not yet published"}</dd></div>
        <div><dt>Wars</dt><dd>${stat.wars ?? "Not yet published"}</dd></div>
        <div><dt>Mixes this year</dt><dd>${mixesThatYear.length}</dd></div>
      </dl>
      <p class="meta">Births and deaths: UN World Population Prospects 2024. Conflicts: UCDP/PRIO.</p>
      <p><a href="${yearsArchive.sources.birthsDeaths}" target="_blank" rel="noreferrer">Births and deaths source</a></p>
      <p><a href="${yearsArchive.sources.conflicts}" target="_blank" rel="noreferrer">Conflict source</a></p>
    `;
  }
  detail.querySelector(".close")?.addEventListener("click", () => select(null));
  detail.querySelectorAll<HTMLButtonElement>("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => select(btn.dataset.jump ?? null));
  });
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function jumpToAxis(axis: number, k = 1, keepSelection = false) {
  if (!keepSelection) {
    selectedId = null;
    invalidateModel();
    detail.hidden = true;
    detail.innerHTML = "";
  }
  hideHover();
  if (modelDirty) refreshModel();
  const { x } = scales();
  const { width } = size();
  const next = d3.zoomIdentity.translate(width / 2 - x(axis) * k, 0).scale(k);
  transform = next;
  stage.call(zoom.transform, next);
  render();
}

function fitYears(startYear: number, endYear: number, pad = 90) {
  if (modelDirty) refreshModel();
  const { x } = scales();
  const { width } = size();
  const start = scale.axisFromYear(Math.min(startYear, endYear));
  const end = scale.axisFromYear(Math.max(startYear, endYear));
  const span = Math.max(0.02, x(end) - x(start));
  const k = Math.min(36, Math.max(0.02, (width - pad) / span));
  jumpToAxis((start + end) / 2, k);
}

function jumpToId(id: string, keepSelection = true) {
  if (modelDirty) refreshModel();
  const mix = mixes.find((item) => item.id === id);
  if (mix) {
    jumpToAxis(scale.axisFromYear(yearFromIso(mix.postedAt)), 2.4, keepSelection);
    return;
  }
  const event = events.find((item) => item.id === id);
  if (event) {
    const camera = markCamera(event.year, event.year < 1000);
    jumpToAxis(scale.axisFromYear(camera.axis), camera.k, keepSelection);
  }
}

function applyTravel(travel: Travel | null) {
  if (!travel) return;
  if (travel.kind === "mark") {
    jumpToId(travel.id, travel.keepSelection);
    return;
  }
  fitYears(travel.start, travel.end, travel.pad);
}

function jumpToYear(year: string) {
  yearsEl.querySelectorAll("button").forEach((btn) => {
    btn.setAttribute("aria-current", btn.dataset.year === year ? "true" : "false");
  });
  erasEl.querySelectorAll("button").forEach((btn) => btn.removeAttribute("aria-current"));
  const camera = yearCamera(Number(year));
  if (modelDirty) refreshModel();
  jumpToAxis(scale.axisFromYear(camera.axis), camera.k);
}

function jumpToEra(era: string) {
  erasEl.querySelectorAll("button").forEach((btn) => {
    btn.setAttribute("aria-current", btn.dataset.era === era ? "true" : "false");
  });
  yearsEl.querySelectorAll("button").forEach((btn) => btn.removeAttribute("aria-current"));
  const mixYears = mixes.map((mix) => yearFromIso(mix.postedAt));
  const focus = eraYears(era, events, mixYears);
  fitYears(focus.start, focus.end, focus.pad);
  erasEl.querySelectorAll("button").forEach((btn) => {
    btn.setAttribute("aria-current", btn.dataset.era === era ? "true" : "false");
  });
}

const zoom = d3
  .zoom<SVGSVGElement, unknown>()
  .scaleExtent([0.02, 48])
  .translateExtent([
    [-8000, -2000],
    [120000, 2000],
  ])
  .on("zoom", (event) => {
    transform = d3.zoomIdentity.translate(event.transform.x, 0).scale(event.transform.k);
    hideHover();
    render();
  });

stage.call(zoom);
stage.on("click", () => select(null));

searchInput.addEventListener("input", () => {
  query = searchInput.value.trim().toLowerCase();
  showResults();
  if (query) {
    yearsEl.querySelectorAll("button").forEach((btn) => btn.removeAttribute("aria-current"));
    erasEl.querySelectorAll("button").forEach((btn) => btn.removeAttribute("aria-current"));
    invalidateModel();
    applyTravel(searchTravel(searchHits().map((node) => ({ id: node.id, year: node.year }))));
  } else {
    invalidateModel();
  }
  render();
});

searchInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  const first = searchHits()[0];
  if (!first) return;
  jumpToId(first.id);
  select(first.id);
  resultsEl.hidden = true;
});

searchInput.addEventListener("focus", () => {
  if (query) showResults();
});

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  if (target.closest(".search")) return;
  resultsEl.hidden = true;
});

windowSelect.addEventListener("change", () => {
  windowDays = Number(windowSelect.value);
  invalidateModel();
  render();
  if (selectedId) select(selectedId);
});

function applyEventFilters() {
  placeFilter = isPlaceFilter(placeSelect.value) ? placeSelect.value : "all";
  kindFilter = isKindFilter(kindSelect.value) ? kindSelect.value : "all";
  yearsEl.querySelectorAll("button").forEach((btn) => btn.removeAttribute("aria-current"));
  invalidateModel();
  refreshModel();
  if (!visibility.matching.length) {
    statusEl.hidden = false;
    statusEl.textContent = "No events match this place and kind.";
    render();
    return;
  }
  statusEl.hidden = true;
  statusEl.textContent = "";
  const travel = filterTravel(visibility.matching, placeFilter !== "all" || kindFilter !== "all");
  if (travel) applyTravel(travel);
  else render();
}

function viewCenterYear() {
  const { width } = size();
  const { x } = scales();
  return scale.yearFromAxis(transform.rescaleX(x).invert(width / 2));
}

function skipToMark(direction: number) {
  if (modelDirty) refreshModel();
  applyTravel(skipTravel(visibility.skipMarks, viewCenterYear(), direction));
}

placeSelect.addEventListener("change", applyEventFilters);
kindSelect.addEventListener("change", applyEventFilters);

skipsEl.addEventListener("click", (event) => {
  const btn = (event.target as HTMLElement).closest("button");
  if (btn?.dataset.skip) skipToMark(Number(btn.dataset.skip));
});

yearsEl.addEventListener("click", (event) => {
  const btn = (event.target as HTMLElement).closest("button");
  if (btn?.dataset.year) jumpToYear(btn.dataset.year);
});

erasEl.addEventListener("click", (event) => {
  const btn = (event.target as HTMLElement).closest("button");
  if (btn?.dataset.era) jumpToEra(btn.dataset.era);
});

window.addEventListener("resize", () => {
  cosmos.resize();
  render();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") select(null);
  if (event.key === "PageDown") skipToMark(1);
  if (event.key === "PageUp") skipToMark(-1);
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    const dir = event.key === "ArrowRight" ? 1 : -1;
    const current = mixes.findIndex((m) => m.id === selectedId);
    const next = mixes[Math.max(0, Math.min(mixes.length - 1, (current < 0 ? 0 : current) + dir))];
    if (next) select(next.id);
  }
});

async function boot() {
  fillSelect(placeSelect, PLACE_OPTIONS, placeFilter);
  fillSelect(kindSelect, KIND_OPTIONS, kindFilter);
  const profile = parseProfile(await loadJson("profile.json"));
  applyProfile(profile);
  profileName = profile.name;
  const mixesArchive = parseMixArchive(await loadJson("mixes.json"));
  if (!catalogueMatchesProfile(mixesArchive.artist.profile, profile)) {
    throw new Error(
      `This page is for ${profile.name}, but the mix catalogue belongs to ${mixesArchive.artist.name}.`,
    );
  }
  const eventsArchive = parseEventArchive(await loadJson("events.json"));
  yearsArchive = parseYearArchive(await loadJson("year-stats.json"));
  mixes = mixesArchive.tracks.slice().sort((a, b) => Date.parse(a.postedAt) - Date.parse(b.postedAt));
  events = eventsArchive.events.slice().sort((a, b) => a.year - b.year);
  yearStats = yearsArchive.years;
  years = Array.from(new Set(mixes.map((m) => m.postedAt.slice(0, 4))));
  yearsEl.innerHTML = years
    .map((year) => `<button type="button" data-year="${year}">${year}</button>`)
    .join("");
  invalidateModel();
  refreshModel();
  render();
  jumpToYear(years[years.length - 1] ?? "2026");
}

boot().catch((error: unknown) => {
  detail.hidden = false;
  detail.innerHTML = `<h2>Could not load the archive</h2><p class="meta">${escapeHtml(
    error instanceof Error ? error.message : "Unknown error",
  )}</p>`;
});
