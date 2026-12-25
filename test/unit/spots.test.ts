import { expect, test } from "bun:test";
import profile from "#content/profile.json";
import { profileSchema } from "#lib/content/schema.ts";
import { spotOf } from "#studio/spots.ts";

const docs = {
  look: {},
  profile: {
    ...profileSchema.parse(profile),
    contact: ["me@example.com", "+"],
  },
  work: [
    {
      id: "a",
      title: "Kite",
      pictures: [],
      links: [],
      credits: [],
      steps: [{ pictures: [] }, { title: "Lift off", pictures: [] }],
    },
  ],
};
const at = (key: string) => {
  const { tab, group, field, label } = spotOf(key, docs);
  return [tab, group, field, label].join(" | ");
};

test("leads each problem to its own field", () => {
  expect(
    [
      "profile.bio",
      "profile.contact",
      "profile.links.1.url",
      "profile.experience.1.role",
      "profile.workLabel",
      "profile.githubTab.shown",
      "profile.githubTab.projects",
      "work.0.links.2.url",
      "work.0.credits.0.value",
      "work.0.date",
      "work.0.pinned",
      "work.0.role",
      "work.0.result",
      "work.0.player",
      "look.dark.accent",
      "look.topBar",
    ].map(at),
  ).toEqual([
    "Profile | text | bio | Bio",
    "Profile | details | contact-1 | Contact",
    "Profile | details | social-1 | Link 2",
    "Profile | experience | role-1 | Role 2",
    "Work | text | work-label | Section name",
    "Integrations | github | github-shown | Show a GitHub tab",
    "Integrations | github | github-projects | GitHub projects",
    "Work | links | link-2 | Kite: Link 3",
    "Work | credits | credit-value-0 | Kite: Credit 1",
    "Work | text | date | Kite: When",
    "Work | text | pinned | Kite: Pin to top",
    "Work | text | role | Kite: My role",
    "Work | text | result | Kite: Result",
    "Work | player | player | Kite: Video or sound",
    "Look | colours | dark-accent | Dark page: accent",
    "Look | layout | top-bar | Top bar",
  ]);
  expect(spotOf("work.0.title", docs).post).toBe(0);
});

test("finds a named or numbered step in a draft problem", () => {
  expect(spotOf("work.0.steps.1.text", docs)).toEqual({
    tab: "Work",
    post: 0,
    step: 1,
    group: "thread",
    field: "step-text",
    label: "Kite: Lift off",
  });
  expect(at("work.0.steps.0.pictures")).toBe(
    "Work | thread | step-text | Kite: Step 1",
  );
  expect(at("work.0.steps")).toBe(
    "Work | thread | step-text | Kite: Thread",
  );
});
