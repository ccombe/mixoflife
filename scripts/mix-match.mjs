export function norm(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function soundcloudSource(track) {
  return {
    platform: "soundcloud",
    url: track.url,
  };
}

export function mixcloudSource(item) {
  return {
    platform: "mixcloud",
    url: item.url,
    key: item.key,
  };
}

export function matchMixcloud(item, tracks) {
  const title = norm(item.name);
  const slug = norm(item.slug || item.key);
  let best = null;
  for (const track of tracks) {
    if (String(track.id).startsWith("mc-")) continue;
    const trackTitle = norm(track.title);
    const permalink = norm(track.permalink);
    let score = 0;
    if (title && trackTitle === title) score = 1;
    else if (slug.length >= 6 && permalink.includes(slug)) score = 0.96;
    else if (title.length >= 6 && permalink.includes(title)) score = 0.93;
    if (score > (best?.score ?? 0)) best = { track, score };
  }
  return best && best.score >= 0.93 ? best.track : null;
}
