import * as d3 from "d3";
import eventArchive from "./data/events.json";
import mixArchive from "./data/mixes.json";
import { linkMixesToEvents } from "./link";
import type { EventArchive, Mix, MixArchive, WorldEvent } from "./types";

const CATEGORY_COLOR: Record<string, string> = {
  politics: "#d7b07a",
  conflict: "#c45c4a",
  disaster: "#d08a4c",
  climate: "#7eae7a",
  health: "#7aa8b0",
  science: "#9aa4d0",
  culture: "#c9a0b8",
};

type MixNode = Mix & { kind: "mix"; x: number; y: number };
type EventNode = WorldEvent & { kind: "event"; x: number; y: number };
type Node = MixNode | EventNode;

const stage = d3.select<SVGSVGElement, unknown>("#stage");
const detail = document.querySelector<HTMLElement>("#detail")!;
const searchInput = document.querySelector<HTMLInputElement>("#search")!;
const windowSelect = document.querySelector<HTMLSelectElement>("#window")!;
const yearsEl = document.querySelector<HTMLElement>("#years")!;

const mixesArchive = mixArchive as MixArchive;
const eventsArchive = eventArchive as EventArchive;

const mixes = mixesArchive.tracks
  .slice()
  .sort((a, b) => Date.parse(a.postedAt) - Date.parse(b.postedAt));
const events = eventsArchive.events
  .slice()
  .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

const start = d3.min(mixes, (m) => new Date(m.postedAt)) ?? new Date("2011-01-01");
const end = d3.max(mixes, (m) => new Date(m.postedAt)) ?? new Date();
const paddedStart = d3.timeMonth.offset(start, -1);
const paddedEnd = d3.timeMonth.offset(end, 2);

let windowDays = Number(windowSelect.value);
let query = "";
let selectedId: string | null = null;
let transform = d3.zoomIdentity;

const years = Array.from(new Set(mixes.map((m) => m.postedAt.slice(0, 4))));
yearsEl.innerHTML = years
  .map((year) => `<button type="button" data-year="${year}">${year}</button>`)
  .join("");

function size() {
  const rect = stage.node()!.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

function scales() {
  const { width } = size();
  const x = d3
    .scaleTime()
    .domain([paddedStart, paddedEnd])
    .range([80, Math.max(width * 4.2, mixes.length * 42)]);
  return { x };
}

function layout(x: d3.ScaleTime<number, number>): Node[] {
  const mixNodes: MixNode[] = mixes.map((mix, i) => ({
    ...mix,
    kind: "mix",
    x: x(new Date(mix.postedAt)),
    y: -36 - (i % 5) * 34,
  }));
  const eventNodes: EventNode[] = events.map((event, i) => ({
    ...event,
    kind: "event",
    x: x(new Date(event.date)),
    y: 46 + (i % 4) * 28,
  }));
  return [...mixNodes, ...eventNodes];
}

function visibleSpanDays(scale: d3.ScaleTime<number, number>, width: number): number {
  const startDate = scale.invert(0);
  const endDate = scale.invert(width);
  return Math.max(1, (endDate.getTime() - startDate.getTime()) / 86_400_000);
}

function tickPlan(scale: d3.ScaleTime<number, number>, width: number) {
  const spanDays = visibleSpanDays(scale, width);
  const pxPerDay = width / spanDays;
  if (pxPerDay < 1.15) {
    return {
      interval: d3.timeYear.every(1)!,
      format: (d: Date) => d3.timeFormat("%Y")(d),
    };
  }
  if (pxPerDay < 7) {
    return {
      interval: d3.timeMonth.every(pxPerDay < 2.4 ? 3 : 1)!,
      format: (d: Date) => d3.timeFormat("%b %Y")(d),
    };
  }
  if (pxPerDay < 22) {
    return {
      interval: d3.timeDay.every(pxPerDay < 12 ? 7 : 2)!,
      format: (d: Date) => d3.timeFormat("%-d %b")(d),
    };
  }
  return {
    interval: d3.timeDay.every(1)!,
    format: (d: Date) => d3.timeFormat("%-d %b")(d),
  };
}

function axisFor(scale: d3.ScaleTime<number, number>, width: number) {
  const plan = tickPlan(scale, width);
  return d3
    .axisBottom(scale)
    .ticks(plan.interval)
    .tickFormat((d) => plan.format(d as Date));
}

function matches(node: Node): boolean {
  if (!query) return true;
  const hay = `${"title" in node ? node.title : ""} ${"genre" in node ? node.genre : ""} ${
    "summary" in node ? node.summary : ""
  } ${"region" in node ? node.region : ""}`.toLowerCase();
  return hay.includes(query);
}

function render() {
  const { width, height } = size();
  const { x } = scales();
  const nodes = layout(x);
  const mixById = new Map(nodes.filter((n) => n.kind === "mix").map((n) => [n.id, n as MixNode]));
  const eventById = new Map(
    nodes.filter((n) => n.kind === "event").map((n) => [n.id, n as EventNode]),
  );
  const links = linkMixesToEvents(mixes, events, windowDays);
  const midY = height * 0.48;

  stage.attr("viewBox", `0 0 ${width} ${height}`);
  stage.selectAll("*").remove();

  const root = stage.append("g").attr("class", "viewport");
  const zoomedX = transform.rescaleX(x);

  const axis = axisFor(zoomedX, width);
  const plan = tickPlan(zoomedX, width);
  const spanDays = visibleSpanDays(zoomedX, width);

  root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${midY})`)
    .call(axis)
    .call((g) => g.select(".domain").attr("stroke", "rgba(231,239,232,0.35)"))
    .call((g) => g.selectAll("text").attr("fill", "#c9d8cf").attr("font-size", 11))
    .call((g) => g.selectAll("line").attr("stroke", "rgba(231,239,232,0.2)"));

  const grid = root.append("g").attr("class", "grid");
  const visibleStart = zoomedX.invert(0);
  const visibleEnd = zoomedX.invert(width);
  for (const tick of plan.interval.range(visibleStart, visibleEnd)) {
    const gx = zoomedX(tick);
    if (gx < 0 || gx > width) continue;
    grid
      .append("line")
      .attr("x1", gx)
      .attr("x2", gx)
      .attr("y1", 12)
      .attr("y2", height - 12)
      .attr("stroke", "rgba(231,239,232,0.06)");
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
    if (!mix || !event) continue;
    const active =
      !selectedId || link.mixId === selectedId || link.eventId === selectedId;
    const visible = matches(mix) && matches(event);
    const x1 = transform.applyX(mix.x);
    const x2 = transform.applyX(event.x);
    if ((x1 < -40 && x2 < -40) || (x1 > width + 40 && x2 > width + 40)) continue;
    linkLayer
      .append("path")
      .attr(
        "d",
        `M${x1},${midY + mix.y} C${x1},${midY} ${x2},${midY} ${x2},${midY + event.y}`,
      )
      .attr("fill", "none")
      .attr("stroke", active && visible ? "rgba(201,132,74,0.55)" : "rgba(201,132,74,0.08)")
      .attr("stroke-width", selectedId && active ? 1.6 : 1);
  }

  const eventLayer = root.append("g").attr("class", "events");
  for (const event of eventById.values()) {
    const cx = transform.applyX(event.x);
    if (cx < -30 || cx > width + 30) continue;
    const dim = (selectedId && !linkedEvents.has(event.id)) || !matches(event);
    const g = eventLayer
      .append("g")
      .attr("transform", `translate(${cx},${midY + event.y})`)
      .attr("opacity", dim ? 0.34 : 1)
      .style("cursor", "pointer")
      .on("click", (ev) => {
        ev.stopPropagation();
        select(event.id);
      });
    g.append("circle")
      .attr("r", 5 + event.weight)
      .attr("fill", CATEGORY_COLOR[event.category] ?? "#d7b07a");
    if (transform.k > 0.95 || selectedId === event.id || linkedEvents.has(event.id)) {
      g.append("text")
        .attr("y", 18)
        .attr("text-anchor", "middle")
        .attr("fill", "#e7efe8")
        .attr("font-size", 10)
        .text(
          spanDays < 140
            ? `${d3.timeFormat("%-d %b")(new Date(event.date))} · ${
                event.title.length > 22 ? `${event.title.slice(0, 20)}…` : event.title
              }`
            : event.title.length > 28
              ? `${event.title.slice(0, 26)}…`
              : event.title,
        );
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
      });
    const r = selectedId === mix.id ? 16 : 12;
    g.append("circle").attr("r", r + 2).attr("fill", "#14211f");
    if (mix.artwork) {
      const clipId = `clip-${mix.id.replace(/[^a-z0-9_-]/gi, "")}`;
      g.append("clipPath")
        .attr("id", clipId)
        .append("circle")
        .attr("r", r);
      g.append("image")
        .attr("href", mix.artwork)
        .attr("x", -r)
        .attr("y", -r)
        .attr("width", r * 2)
        .attr("height", r * 2)
        .attr("clip-path", `url(#${clipId})`)
        .attr("preserveAspectRatio", "xMidYMid slice");
    } else {
      g.append("circle").attr("r", r).attr("fill", "#2f5a54");
    }
    if (transform.k > 0.95 || selectedId === mix.id) {
      g.append("text")
        .attr("y", -r - 8)
        .attr("text-anchor", "middle")
        .attr("fill", "#e7efe8")
        .attr("font-size", 11)
        .text(
          spanDays < 140
            ? `${d3.timeFormat("%-d %b")(new Date(mix.postedAt))} · ${
                mix.title.length > 20 ? `${mix.title.slice(0, 18)}…` : mix.title
              }`
            : mix.title.length > 26
              ? `${mix.title.slice(0, 24)}…`
              : mix.title,
        );
    }
  }
}

function select(id: string | null) {
  selectedId = id;
  render();
  if (!id) {
    detail.hidden = true;
    detail.innerHTML = "";
    return;
  }
  const mix = mixes.find((m) => m.id === id);
  const event = events.find((e) => e.id === id);
  const links = linkMixesToEvents(mixes, events, windowDays);
  detail.hidden = false;
  if (mix) {
    const related = links
      .filter((l) => l.mixId === mix.id)
      .map((l) => ({ event: events.find((e) => e.id === l.eventId)!, days: l.days }));
    detail.innerHTML = `
      <button class="close" type="button" aria-label="Close">Close</button>
      ${mix.artwork ? `<img class="cover" src="${mix.artwork}" alt="" />` : ""}
      <h2>${escapeHtml(mix.title)}</h2>
      <p class="meta">${escapeHtml(mix.artist)} · ${formatDate(mix.postedAt)} · ${escapeHtml(mix.genre || "Mix")}</p>
      <iframe title="Play ${escapeHtml(mix.title)}" src="https://w.soundcloud.com/player/?url=${encodeURIComponent(mix.url)}&color=%23c9844a&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false"></iframe>
      <p><a href="${mix.url}" target="_blank" rel="noreferrer">Open on SoundCloud</a></p>
      <h3>Around this week</h3>
      <ul>
        ${related
          .map(
            (row) =>
              `<li><button type="button" data-jump="${row.event.id}">${escapeHtml(row.event.title)}</button> · ${row.days} day${row.days === 1 ? "" : "s"} away</li>`,
          )
          .join("")}
      </ul>
    `;
  } else if (event) {
    const related = links
      .filter((l) => l.eventId === event.id)
      .map((l) => ({ mix: mixes.find((m) => m.id === l.mixId)!, days: l.days }));
    detail.innerHTML = `
      <button class="close" type="button" aria-label="Close">Close</button>
      <h2>${escapeHtml(event.title)}</h2>
      <p class="meta">${formatDate(event.date)} · ${escapeHtml(event.region)}</p>
      <p>${escapeHtml(event.summary)}</p>
      <h3>Mixes nearby</h3>
      <ul>
        ${
          related.length
            ? related
                .map(
                  (row) =>
                    `<li><button type="button" data-jump="${row.mix.id}">${escapeHtml(row.mix.title)}</button> · ${row.days} day${row.days === 1 ? "" : "s"} later or earlier</li>`,
                )
                .join("")
            : "<li>No mix landed inside the current window. Widen the link window to see more.</li>"
        }
      </ul>
    `;
  }
  detail.querySelector(".close")?.addEventListener("click", () => select(null));
  detail.querySelectorAll<HTMLButtonElement>("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => select(btn.dataset.jump ?? null));
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function jumpToYear(year: string) {
  selectedId = null;
  detail.hidden = true;
  detail.innerHTML = "";
  const { x } = scales();
  const target = x(new Date(`${year}-06-15`));
  const { width } = size();
  const next = d3.zoomIdentity.translate(width / 2 - target, 0);
  transform = next;
  stage.call(zoom.transform, next);
  yearsEl.querySelectorAll("button").forEach((btn) => {
    btn.setAttribute("aria-current", btn.dataset.year === year ? "true" : "false");
  });
  render();
}

const zoom = d3
  .zoom<SVGSVGElement, unknown>()
  .scaleExtent([0.55, 28])
  .translateExtent([
    [-200, -2000],
    [20000, 2000],
  ])
  .on("zoom", (event) => {
    transform = d3.zoomIdentity.translate(event.transform.x, 0).scale(event.transform.k);
    render();
  });

stage.call(zoom);
stage.on("click", () => select(null));

searchInput.addEventListener("input", () => {
  query = searchInput.value.trim().toLowerCase();
  render();
});

windowSelect.addEventListener("change", () => {
  windowDays = Number(windowSelect.value);
  render();
  if (selectedId) select(selectedId);
});

yearsEl.addEventListener("click", (event) => {
  const btn = (event.target as HTMLElement).closest("button");
  if (btn?.dataset.year) jumpToYear(btn.dataset.year);
});

window.addEventListener("resize", () => render());

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") select(null);
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    const dir = event.key === "ArrowRight" ? 1 : -1;
    const current = mixes.findIndex((m) => m.id === selectedId);
    const next = mixes[Math.max(0, Math.min(mixes.length - 1, (current < 0 ? 0 : current) + dir))];
    if (next) select(next.id);
  }
});

render();
jumpToYear(years[years.length - 1] ?? "2026");
