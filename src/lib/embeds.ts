// Turns a pasted share link into the address of that service's own player. Only the parts that are
// checked here go into the address, so a pasted link can never load anything else.

export type Embed = { service: string; src: string; height: number };

const ID = /^[A-Za-z0-9_-]{5,64}$/;

function parse(link: string) {
  try {
    const url = new URL(link.trim());
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function musicEmbed(link: string): Embed | null {
  const url = parse(link);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "open.spotify.com") {
    if (parts[0]?.startsWith("intl-")) parts.shift();
    const [kind, id] = parts;
    if (!["playlist", "album", "track", "artist", "show", "episode"].includes(kind) || !ID.test(id ?? "")) return null;
    return { service: "Spotify", src: `https://open.spotify.com/embed/${kind}/${id}`, height: 352 };
  }
  if (["youtube.com", "music.youtube.com", "m.youtube.com", "youtu.be"].includes(host)) {
    const list = url.searchParams.get("list") ?? "";
    const video = host === "youtu.be" ? (parts[0] ?? "") : (url.searchParams.get("v") ?? (["live", "shorts", "embed"].includes(parts[0]) ? parts[1] : "") ?? "");
    const base = "https://www.youtube-nocookie.com/embed";
    if (ID.test(video)) return { service: "YouTube", src: `${base}/${video}${ID.test(list) ? `?list=${list}` : ""}`, height: 315 };
    if (ID.test(list)) return { service: "YouTube", src: `${base}/videoseries?list=${list}`, height: 315 };
    return null;
  }
  if (host === "music.apple.com") {
    if (!/^\/[a-z]{2}\/(playlist|album|song)\/[^?#]+$/.test(url.pathname)) return null;
    const song = url.searchParams.get("i") ?? "";
    return { service: "Apple Music", src: `https://embed.music.apple.com${url.pathname}${/^\d+$/.test(song) ? `?i=${song}` : ""}`, height: 450 };
  }
  if (host === "soundcloud.com") {
    if (parts.length < 1) return null;
    return { service: "SoundCloud", src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://soundcloud.com${url.pathname}`)}`, height: 320 };
  }
  return null;
}

/** The player for a YouTube video or playlist link, or null. */
export function youtubeEmbed(link: string) {
  const found = musicEmbed(link);
  return found?.service === "YouTube" ? found.src : null;
}

/** A Spotify Jam invite, shown as a QR code so people can add songs from their own phones. */
export function jamLink(link: string) {
  const url = parse(link);
  if (!url) return null;
  const ok = url.hostname === "spotify.link" || (url.hostname === "open.spotify.com" && url.pathname.includes("/socialsession/"));
  return ok ? url.href : null;
}

/** A Google Slides deck, from its share or "publish to web" link. */
export function slidesEmbed(link: string) {
  const url = parse(link);
  if (!url || url.hostname !== "docs.google.com") return null;
  const published = url.pathname.match(/^\/presentation\/d\/e\/([A-Za-z0-9_-]+)\//);
  if (published) return `https://docs.google.com/presentation/d/e/${published[1]}/embed`;
  const shared = url.pathname.match(/^\/presentation\/d\/([A-Za-z0-9_-]+)/);
  return shared ? `https://docs.google.com/presentation/d/${shared[1]}/embed` : null;
}
