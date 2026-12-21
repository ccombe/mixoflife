export function youtubeId(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id || undefined;
    }
    if (parsed.hostname.endsWith("youtube.com")) {
      const fromQuery = parsed.searchParams.get("v");
      if (fromQuery) return fromQuery;
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts") return parts[1];
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function platformLabel(platform: string): string {
  if (platform === "soundcloud") return "SoundCloud";
  if (platform === "mixcloud") return "Mixcloud";
  if (platform === "youtube") return "YouTube";
  return platform;
}

export function sourceLabel(platform: string): string {
  return `Open on ${platformLabel(platform)}`;
}

export function playerMarkup(
  title: string,
  source: { platform: string; url: string; key?: string },
): string {
  const safeTitle = title.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  if (source.platform === "mixcloud") {
    const feed = encodeURIComponent(source.key || source.url.replace("https://www.mixcloud.com", ""));
    return `<iframe class="mixcloud" title="Play ${safeTitle} on Mixcloud" src="https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&mini=1&feed=${feed}"></iframe>`;
  }
  if (source.platform === "youtube") {
    const id = youtubeId(source.url);
    if (!id) return "";
    return `<iframe class="youtube" title="Play ${safeTitle} on YouTube" src="https://www.youtube.com/embed/${encodeURIComponent(id)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  }
  if (source.platform === "soundcloud") {
    return `<iframe title="Play ${safeTitle} on SoundCloud" src="https://w.soundcloud.com/player/?url=${encodeURIComponent(source.url)}&color=%238fd4ea&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false"></iframe>`;
  }
  return "";
}
