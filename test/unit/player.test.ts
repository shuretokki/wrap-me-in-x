import { expect, test } from "bun:test";
import {
  PLAYER_PROBLEM,
  playerPrivacy,
  readPlayer,
} from "#lib/content/player.ts";
import { workSchema } from "#lib/content/schema.ts";

const YOUTUBE_ID = "Example_-01";
const SPOTIFY_ID = "0123456789abcdefghijkl";
const YOUTUBE_URL = `https://www.youtube.com/watch?v=${YOUTUBE_ID}`;

test("reads shared YouTube addresses and start times", () => {
  const urls: Array<[string, string, string | null]> = [
    [`${YOUTUBE_URL}&t=70`, "video", "70"],
    [`https://youtu.be/${YOUTUBE_ID}?t=1m10s`, "video", "70"],
    [`https://youtube.com/shorts/${YOUTUBE_ID}`, "shorts", null],
    [
      `https://m.youtube.com/live/${YOUTUBE_ID}?start=20`,
      "video",
      "20",
    ],
    [
      `https://music.youtube.com/watch?v=${YOUTUBE_ID}#t=2s`,
      "video",
      "2",
    ],
  ];
  for (const [url, box, start] of urls) {
    const embed = readPlayer(url);
    expect(embed?.service).toBe("YouTube");
    expect<string | undefined>(embed?.box).toBe(box);
    expect(embed?.cover).toBe(`/cover/youtube-${YOUTUBE_ID}.jpg`);
    const src = new URL(embed?.src ?? "");
    expect(src.origin).toBe("https://www.youtube-nocookie.com");
    expect(src.pathname).toBe(`/embed/${YOUTUBE_ID}`);
    expect(src.searchParams.get("start")).toBe(start);
    expect(src.searchParams.get("autoplay")).toBe("1");
  }
});

test("keeps Vimeo privacy hashes and sets do not track", () => {
  const hash = "ab882a04fd";
  for (const url of [
    `https://vimeo.com/123456/${hash}`,
    `https://player.vimeo.com/video/123456?h=${hash}&dnt=0`,
  ]) {
    const embed = readPlayer(url);
    expect(embed?.box).toBe("video");
    expect(embed?.title).toBe("Vimeo player");
    expect(embed?.cover).toBe(`/cover/vimeo-123456-${hash}.jpg`);
    const src = new URL(embed?.src ?? "");
    expect(src.origin).toBe("https://player.vimeo.com");
    expect(src.pathname).toBe("/video/123456");
    expect(src.searchParams.get("h")).toBe(hash);
    expect(src.searchParams.get("dnt")).toBe("1");
    expect(src.searchParams.get("autoplay")).toBe("1");
  }
  expect(readPlayer("https://vimeo.com/123456")?.src).toBe(
    "https://player.vimeo.com/video/123456?dnt=1&autoplay=1",
  );
  expect(readPlayer("https://vimeo.com/123456")?.cover).toBe(
    "/cover/vimeo-123456.jpg",
  );
});

test("sizes Spotify players and drops locale and share options", () => {
  const kinds = [
    "track",
    "episode",
    "album",
    "playlist",
    "show",
    "artist",
  ];
  for (const kind of kinds) {
    const embed = readPlayer(
      `https://open.spotify.com/intl-id/${kind}/${SPOTIFY_ID}?si=tag`,
    );
    const box =
      kind === "track" || kind === "episode"
        ? "spotify-compact"
        : "spotify-full";
    expect(embed?.box).toBe(box);
    expect(embed?.src).toBe(
      `https://open.spotify.com/embed/${kind}/${SPOTIFY_ID}`,
    );
    expect(embed?.cover).toBeUndefined();
  }
});

test("uses checked tracks and sets in SoundCloud", () => {
  for (const path of ["robin/flight", "robin/sets/flying"]) {
    const url = `https://soundcloud.com/${path}`;
    const embed = readPlayer(`${url}?utm_source=share`);
    const src = new URL(embed?.src ?? "");
    expect(src.origin).toBe("https://w.soundcloud.com");
    expect(src.pathname).toBe("/player/");
    expect(src.searchParams.get("url")).toBe(url);
    expect(src.searchParams.get("auto_play")).toBe("true");
    const box = path.includes("/sets/")
      ? "soundcloud-set"
      : "soundcloud-track";
    expect(embed?.box).toBe(box);
    expect(embed?.cover).toBeUndefined();
  }
});

test("rejects hostile addresses and private links", () => {
  const urls = [
    ...["javascript", "data", "vbscript"].map(
      (scheme) => `${scheme}:alert(1)`,
    ),
    "http://vimeo.com/123456",
    `https://example.com/watch?v=${YOUTUBE_ID}`,
    `https://youtube.com.evil.example/watch?v=${YOUTUBE_ID}`,
    `https://evil.example@youtube.com/watch?v=${YOUTUBE_ID}`,
    `https://www.yоutube.com/watch?v=${YOUTUBE_ID}`,
    "https://vimeo.com:444/123456",
    "https://youtu.be/Example_-0",
    "https://youtube.com/watch?v=Example%2F01",
    "https://vimeo.com/odd-id",
    "https://vimeo.com/123456/odd-hash",
    "https://player.vimeo.com/video/123456?h=%26dnt%3D0",
    "https://open.spotify.com/track/short",
    `https://open.spotify.com/user/${SPOTIFY_ID}`,
    "https://on.soundcloud.com/short-link",
    "https://soundcloud.com/robin/sets",
    "https://soundcloud.com/robin/flight/s-secret",
    "https://soundcloud.com/robin/flight?secret_token=s-secret",
    "https://soundcloud.com/robin/../flight/song",
  ];
  for (const url of urls) {
    expect(readPlayer(url)).toBeUndefined();
  }
});

test("checks an optional player on a post", () => {
  const title = "A video";
  expect(workSchema.parse({ title }).player).toBeUndefined();
  const good = workSchema.parse({ title, player: YOUTUBE_URL });
  expect(good.player).toBe(YOUTUBE_URL);
  const bad = workSchema.safeParse({
    title,
    player: "https://example.com",
  });
  expect(bad.error?.issues).toMatchObject([
    { path: ["player"], message: PLAYER_PROBLEM },
  ]);
});

test("rejects a player stored as a non-string value", () => {
  for (const val of [42, [YOUTUBE_URL], { url: YOUTUBE_URL }]) {
    expect(readPlayer(val)).toBeUndefined();
    const bad = workSchema.safeParse({ title: "Video", player: val });
    expect(bad.error?.issues).toMatchObject([
      { path: ["player"], message: PLAYER_PROBLEM },
    ]);
  }
});

test("discloses IP sharing and cookies only with a player", () => {
  const post = workSchema.parse({ title: "Picture" });
  const video = workSchema.parse({
    title: "Video",
    player: YOUTUBE_URL,
  });
  expect(playerPrivacy([post])).toBeUndefined();
  expect(playerPrivacy([post, video])).toBe(
    "When you tap Play, your browser loads video or sound from " +
      "that service. It receives your IP address and may set cookies.",
  );
});
