type Service = "YouTube" | "Vimeo" | "Spotify" | "SoundCloud";

type Box =
  | "video"
  | "shorts"
  | "spotify-compact"
  | "spotify-full"
  | "soundcloud-track"
  | "soundcloud-set";

interface Player {
  service: Service;
  src: string;
  box: Box;
  title: string;
  cover?: string;
}

export const PLAYER_PROBLEM =
  "Use a share link from YouTube, Vimeo, Spotify or SoundCloud.";
export const VIMEO_ID_PATTERN = /^[1-9]\d{0,11}$/u;

function player(service: Service, src: URL, box: Box): Player {
  return { service, src: src.href, box, title: `${service} player` };
}

function startAt(url: URL) {
  const hash = new URLSearchParams(url.hash.slice(1));
  const time =
    url.searchParams.get("start") ??
    url.searchParams.get("t") ??
    hash.get("t") ??
    "";
  if (/^\d+$/.test(time)) {
    return Number(time);
  }
  const parts = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(time);
  const [, h = "0", m = "0", s = "0"] = parts ?? [];
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

function youtube(url: URL) {
  const path = url.pathname.replace(/\/$/, "");
  const short = url.hostname === "youtu.be";
  const re = /^\/(shorts|live)\/([\w-]+)$/;
  const [, kind, video] = re.exec(path) ?? [];
  let id = video;
  if (short) {
    id = path.slice(1);
  } else if (path === "/watch") {
    id = url.searchParams.get("v") ?? undefined;
  }
  if (id === undefined || !/^[\w-]{11}$/.test(id)) {
    return undefined;
  }
  const src = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
  src.search = "autoplay=1&playsinline=1";
  const n = startAt(url); // sec
  if (Number.isSafeInteger(n) && n > 0) {
    src.searchParams.set("start", String(n));
  }
  const box = kind === "shorts" ? "shorts" : "video";
  return {
    ...player("YouTube", src, box),
    cover: `/cover/youtube-${id}.jpg`,
  };
}

function vimeo(url: URL) {
  const embed = url.hostname === "player.vimeo.com";
  const path = embed
    ? /^\/video\/([1-9]\d*)\/?$/
    : /^\/([1-9]\d*)(?:\/([a-f\d]{10}))?\/?$/i;
  const [, id, part] = path.exec(url.pathname) ?? [];
  const hash = part ?? url.searchParams.get("h");
  if (
    id === undefined ||
    !VIMEO_ID_PATTERN.test(id) ||
    (hash !== null && !/^[a-f\d]{10}$/i.test(hash))
  ) {
    return undefined;
  }
  const src = new URL(`https://player.vimeo.com/video/${id}`);
  if (hash !== null) {
    src.searchParams.set("h", hash);
  }
  src.searchParams.set("dnt", "1");
  src.searchParams.set("autoplay", "1");
  return {
    ...player("Vimeo", src, "video"),
    cover: `/cover/vimeo-${id}${hash === null ? "" : `-${hash}`}.jpg`,
  };
}

function spotify(url: URL) {
  const path = url.pathname.replace(/^\/intl-[a-z]{2}\//i, "/");
  const re = /^\/([a-z]+)\/([a-z\d]{22})\/?$/i;
  const [, kind, id] = re.exec(path) ?? [];
  const kinds = [
    "track",
    "album",
    "playlist",
    "episode",
    "show",
    "artist",
  ];
  if (kind === undefined || id === undefined || !kinds.includes(kind)) {
    return undefined;
  }
  const src = new URL(`https://open.spotify.com/embed/${kind}/${id}`);
  const box =
    kind === "track" || kind === "episode"
      ? "spotify-compact"
      : "spotify-full";
  return player("Spotify", src, box);
}

function soundcloud(url: URL) {
  const path = /^\/([\w-]+)\/(sets\/)?([\w-]+)\/?$/;
  const [, user, set, slug] = path.exec(url.pathname) ?? [];
  if (user === undefined || slug === undefined) {
    return undefined;
  }
  const tabs = [
    "albums",
    "likes",
    "popular-tracks",
    "reposts",
    "sets",
    "tracks",
  ];
  if (
    url.searchParams.has("secret_token") ||
    (set === undefined && tabs.includes(slug))
  ) {
    return undefined;
  }
  const src = new URL("https://w.soundcloud.com/player/");
  const share = `https://soundcloud.com/${user}/${set ?? ""}${slug}`;
  src.searchParams.set("url", share);
  src.searchParams.set("auto_play", "true");
  const box = set === undefined ? "soundcloud-track" : "soundcloud-set";
  return player("SoundCloud", src, box);
}

const readers = new Map([
  ["youtube.com", youtube],
  ["www.youtube.com", youtube],
  ["m.youtube.com", youtube],
  ["music.youtube.com", youtube],
  ["youtu.be", youtube],
  ["vimeo.com", vimeo],
  ["www.vimeo.com", vimeo],
  ["player.vimeo.com", vimeo],
  ["open.spotify.com", spotify],
  ["soundcloud.com", soundcloud],
  ["www.soundcloud.com", soundcloud],
]);

/**
 * Read a share address without contacting its service.
 *
 * @param address - Value to check for an HTTPS share address.
 * @returns Player settings, or undefined for an unsupported value.
 */
export function readPlayer(address: unknown): Player | undefined {
  if (typeof address !== "string") {
    return undefined;
  }
  const raw = address.trim();
  const https = /^https:\/\/[a-z\d.-]+(?::443)?(\/[^?#]*)?(?:[?#]|$)/i;
  const match = https.exec(raw);
  if (match === null || /\s|\\/.test(raw) || !URL.canParse(raw)) {
    return undefined;
  }
  const url = new URL(raw);
  if (url.pathname !== (match[1] ?? "/")) {
    return undefined;
  }
  return readers.get(url.hostname)?.(url);
}

/**
 * Describe what a player shares with its service.
 *
 * @param posts - Checked posts on this site.
 * @returns A privacy notice, or undefined for a site without players.
 */
export function playerPrivacy(
  posts: ReadonlyArray<{ player?: string | undefined }>,
) {
  if (posts.some(({ player }) => player !== undefined)) {
    return (
      "When you tap Play, your browser loads video or sound from " +
      "that service. It receives your IP address and may set cookies."
    );
  }
  return undefined;
}
