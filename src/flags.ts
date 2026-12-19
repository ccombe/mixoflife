const modules = import.meta.glob("./flags/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const urls = new Map<string, string>();
for (const [path, url] of Object.entries(modules)) {
  const code = path.split("/").pop()?.replace(".svg", "");
  if (code) urls.set(code, url);
}

const MARK: Record<string, string> = {
  science: "#b7a6f0",
  space: "#8fd4ea",
  cosmos: "#e2b07a",
  future: "#d59ae0",
};

export function flagUrl(place: string): string | null {
  return urls.get(place) ?? null;
}

export function markColor(place: string): string {
  return MARK[place] ?? "#8fd4ea";
}

export function placeLabel(place: string, region: string): string {
  if (place === "un") return region || "World";
  if (place === "space") return "Space";
  if (place === "cosmos") return "Cosmos";
  if (place === "future") return "Imagined future";
  return region;
}

export function flagMarkup(place: string, region: string, escapeHtml: (value: string) => string): string {
  const url = flagUrl(place);
  if (url) {
    return `<img class="flag" src="${url}" alt="${escapeHtml(placeLabel(place, region))}" />`;
  }
  return `<span class="flag" style="display:inline-block;background:${markColor(place)}"></span>`;
}
