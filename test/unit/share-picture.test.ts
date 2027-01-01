import { expect, test } from "bun:test";
import profileFile from "#content/profile.json";
import { readPlayer } from "#lib/content/player.ts";
import { profileSchema } from "#lib/content/schema.ts";
import {
  profileShare,
  shareSources,
  threadShare,
} from "#lib/content/share-picture.ts";

const profile = profileSchema.parse(profileFile);
const postDefaults = {
  id: "print",
  pictures: [],
  links: [],
  credits: [],
};
const postPicture = {
  src: "/media/print.webp",
  width: 480,
  height: 320,
  alt: "A blue print",
};
const stepPicture = { ...postPicture, src: "/media/ink.webp" };
const sharePicture = {
  src: "/media/share.jpg",
  width: 1200,
  height: 630,
};

test("uses a prepared banner for sharing a profile", () => {
  expect(profileShare(profile)).toBeUndefined();
  expect(profileShare(profile, {})).toBeUndefined();
  expect(
    profileShare(profile, { [profile.banner.src]: sharePicture }),
  ).toEqual({
    ...sharePicture,
    alt: `Banner of ${profile.name}`,
  });
});

test("shares a thread's own picture before its step pictures", () => {
  const post = {
    ...postDefaults,
    pictures: [postPicture, stepPicture],
    steps: [{ pictures: [stepPicture] }],
  };
  expect(threadShare(post, profile.avatar)).toEqual(postPicture);
  expect(
    threadShare(post, profile.avatar, {
      [postPicture.src]: sharePicture,
    }),
  ).toEqual({
    ...sharePicture,
    alt: postPicture.alt,
  });
});

test("shares a picture from a later step after a text step", () => {
  const post = {
    ...postDefaults,
    title: "Print",
    steps: [
      { text: "Mix ink", pictures: [] },
      { pictures: [stepPicture] },
    ],
  };
  expect(threadShare(post, profile.avatar)).toEqual(stepPicture);
});

test("shares an avatar for threads without a picture", () => {
  const steps = [{ text: "First day", pictures: [] }];
  const text = { ...postDefaults, id: "notes", title: "Notes", steps };
  const video = {
    ...postDefaults,
    id: "video",
    player: "https://vimeo.com/123456",
    steps,
  };
  expect(readPlayer(video.player)?.cover).toBe(
    "/cover/vimeo-123456.jpg",
  );
  expect(threadShare(video, profile.avatar)).toEqual(profile.avatar);
  expect(threadShare(text, profile.avatar)).toEqual(profile.avatar);
});

test("prepares distinct banner and thread pictures", () => {
  const steps = [{ pictures: [stepPicture] }];
  const work = [
    { ...postDefaults, pictures: [postPicture] },
    { ...postDefaults, hidden: true, pictures: [postPicture], steps },
    { ...postDefaults, id: "first", title: "First print", steps },
    { ...postDefaults, id: "next", title: "Next print", steps },
  ];
  expect([...shareSources({ profile, work })]).toEqual([
    profile.banner.src,
    stepPicture.src,
  ]);
  const empty = shareSources({ profile, work: [] });
  expect([...empty]).toEqual([profile.banner.src]);
});
