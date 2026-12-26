import { expect, test } from "bun:test";
import type { Picture } from "#lib/content/schema.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import {
  chooseAccountDraft,
  chooseDraft,
  localPictures,
  putPicturePaths,
} from "#studio/account-docs.ts";
import { blank } from "#studio/blank.ts";
import { emptySite } from "#studio/start.ts";

const local = { src: "data:image/webp;base64,AA", width: 8, height: 6 };
const stepPicture = { ...local, src: "data:image/webp;base64,AQ" };
const saved = { src: "/media/art.webp", width: 4, height: 3 };

function draft(): SiteDocuments {
  const docs = emptySite("Your name");
  return {
    look: { background: { image: local } },
    profile: { ...docs.profile, footer: { image: local } },
    work: [
      {
        id: "art",
        title: "Art",
        pictures: [blank, { ...local, alt: "Study" }, saved],
        steps: [{ pictures: [{ ...stepPicture, alt: "Detail" }] }],
        links: [],
        credits: [],
      },
    ],
  };
}

test("collects each local source once across picture slots", () => {
  expect([...localPictures(draft())].map(({ src }) => src)).toEqual([
    blank.src,
    local.src,
    stepPicture.src,
  ]);
});

test("skips an empty picture used only in a post", () => {
  const docs = draft();
  docs.profile.banner = saved;
  docs.profile.avatar = saved;
  expect([...localPictures(docs)].map(({ src }) => src)).toEqual([
    local.src,
    stepPicture.src,
  ]);
});

test("replaces sources and sizes and keeps picture descriptions", () => {
  const docs = draft();
  const empty = { ...saved, src: "/media/placeholder.webp" };
  const pics = new Map<string, Picture>([
    [blank.src, empty],
    [local.src, saved],
    [stepPicture.src, saved],
  ]);
  const next = putPicturePaths(docs, pics);
  expect(next.profile.banner).toEqual(empty);
  expect(next.profile.avatar).toEqual(empty);
  expect(next.profile.footer?.image).toEqual(saved);
  expect(next.look.background?.image).toEqual(saved);
  expect(next.work[0]?.pictures).toEqual([
    { ...saved, alt: "Study" },
    saved,
  ]);
  expect(docs.work[0]?.pictures[0]).toEqual(blank);
  expect(next.work[0]?.steps?.[0]?.pictures).toEqual([
    { ...saved, alt: "Detail" },
  ]);
});

const docs = draft();
const stored = emptySite("Saved");
const edits = { docs, revision: 1, unsaved: true };
const none = { mine: undefined, guest: undefined };

test("continues unsaved edits on a known revision", () => {
  expect(
    chooseDraft({ ...none, mine: edits, saved: stored, revision: 1 }),
  ).toEqual({ docs, fresh: true, spares: [] });
  expect(
    chooseDraft({
      ...none,
      mine: { ...edits, unsaved: false },
      saved: stored,
      revision: 1,
    }),
  ).toEqual({ docs: stored, fresh: false, spares: [] });
});

test("keeps edits that another device overtook", () => {
  expect(
    chooseDraft({ ...none, mine: edits, saved: stored, revision: 2 }),
  ).toEqual({
    docs: stored,
    fresh: false,
    spares: [{ from: "mine", docs }],
  });
});

test("moves a guest's work into a new account, or asks", () => {
  const guest = { ...edits, revision: 0 };
  expect(
    chooseDraft({ ...none, guest, saved: null, revision: 0 }),
  ).toEqual({ docs, fresh: true, spares: [] });
  expect(
    chooseDraft({ ...none, guest, saved: stored, revision: 1 }),
  ).toEqual({
    docs: stored,
    fresh: false,
    spares: [{ from: "guest", docs }],
  });
});

test("offers every other draft, one after another", () => {
  const guest = { ...edits, docs: emptySite("Guest") };
  const all = { mine: edits, guest, saved: stored };
  expect(
    chooseDraft({ ...all, revision: 2 }).spares.map(({ from }) => from),
  ).toEqual(["mine", "guest"]);
  expect(chooseDraft({ ...all, revision: 1 })).toEqual({
    docs,
    fresh: true,
    spares: [{ from: "guest", docs: guest.docs }],
  });
});

test("matches account drafts to a known GitHub identity", () => {
  const docs = draft();
  docs.profile.github = "someone-else";
  const found = {
    mine: undefined,
    guest: { docs, revision: 0, unsaved: true },
    saved: docs,
    revision: 1,
  };
  const known = chooseAccountDraft(found, {
    state: "known",
    login: "robin",
  });
  expect(known.docs?.profile.github).not.toBe("someone-else");
  const away = chooseAccountDraft(found, { state: "unavailable" });
  expect(away.docs?.profile.github).toBe("someone-else");
  const none = chooseAccountDraft(
    { mine: undefined, guest: undefined, saved: null, revision: 0 },
    { state: "none" },
  );
  expect(none.docs).toBeUndefined();
});
