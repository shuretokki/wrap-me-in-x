import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  closeReportRequest,
  unblockRequest,
} from "#boundary/api-contract.ts";
import type { ReportsAnswer } from "#boundary/api-contract.ts";
import {
  APP,
  PAGES,
  draft,
  join,
  joinOwner,
  publish,
  save,
  unique,
} from "./service";
import { openSection } from "./studio-settings";

const DETAILS = "The page shows a private letter without permission.";
const REASON = "We found private information on this page.";
const THANKS = "Thank you. We got your report.";

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover these controls.",
  );
});

async function liveAddress() {
  const auth = await join();
  try {
    const addr = `robin-${unique()}`;
    const docs = await draft(auth, "Paints boats.");
    const work = docs.work.map((post) => ({
      ...post,
      steps: [
        { text: "The first part.", pictures: [] },
        { text: "The last part.", pictures: [] },
      ],
    }));
    expect((await save(auth, { ...docs, work }, 0)).status()).toBe(200);
    expect((await publish(auth, addr)).status()).toBe(200);
    return addr;
  } finally {
    await auth.dispose();
  }
}

async function describeConcern(page: Page, kind: string) {
  await page.getByRole("radio", { name: kind }).check();
  await page.getByLabel("Tell us more").fill(DETAILS);
  await page.getByRole("checkbox").check();
}

test("a guest reports a hosted page with scripts disabled", async ({
  browser,
}) => {
  const address = await liveAddress();
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await ctx.newPage();
    await page.goto(`${PAGES}/${address}`);
    await expect(
      page.getByRole("link", { name: /report/i }),
    ).toHaveCount(0);
    await page.goto(`${PAGES}/${address}/first-post-first`);
    await expect(
      page.getByRole("heading", { name: "Post", exact: true }),
    ).toBeVisible();
    await page.goto(`${PAGES}/${address}/report`);
    await expect(page).toHaveURL(`${APP}/report?page=${address}`);
    await expect(page.getByLabel("Address of the page")).toHaveValue(
      address,
    );
    await describeConcern(page, "My private information");
    await page.getByLabel("Your name").fill("Robin Visitor");
    await page.getByLabel("Your email").fill("visitor@example.com");
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByText(THANKS)).toBeVisible();
    await expect(
      page.getByText(/write to you with our decision/),
    ).toBeVisible();
  } finally {
    await ctx.close();
  }
});

test("keeps typed values and focuses the first field with an error", async ({
  page,
}) => {
  await page.goto(`${APP}/report`);
  const address = page.getByLabel("Address of the page");
  const name = page.getByLabel("Your name");
  await address.fill("robin");
  await describeConcern(page, "Something else");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Enter your email.")).toBeVisible();
  await expect(name).toBeFocused();
  await expect(address).toHaveValue("robin");
  await expect(page.getByLabel("Tell us more")).toHaveValue(DETAILS);
  await expect(page.getByRole("checkbox")).toBeChecked();
  await expect(
    page.getByRole("radio", { name: "Something else" }),
  ).toBeChecked();
});

test("accepts a child safety report without contact fields", async ({
  page,
}) => {
  const addr = await liveAddress();
  await page.goto(`${APP}/report?page=${addr}`);
  await describeConcern(page, "Sexual abuse of children");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText(THANKS)).toBeVisible();
  await expect(
    page.getByText(/write to you with our decision/),
  ).toHaveCount(0);
});

test("only the setup owner can open admin and its API", async ({
  request,
}) => {
  expect((await request.get(`${APP}/api/moderation`)).status()).toBe(
    401,
  );
  expect((await request.get(`${APP}/admin`)).status()).toBe(404);
  const auth = await join();
  try {
    expect((await auth.get("/api/moderation")).status()).toBe(404);
    expect((await auth.get("/admin")).status()).toBe(404);
  } finally {
    await auth.dispose();
  }
});

async function stubReview(page: Page) {
  const auth = await joinOwner();
  try {
    await page
      .context()
      .addCookies((await auth.storageState()).cookies);
  } finally {
    await auth.dispose();
  }
  await page.route("**/api/site", (route) => {
    return route.fulfill({
      json: {
        owner: "setup-owner",
        docs: null,
        revision: 0,
        address: null,
        published: false,
        changed: false,
        runs: true,
        notice: null,
        pages: PAGES,
        github: { state: "none" },
      },
    });
  });
  const createdAt = new Date().toISOString();
  const data: ReportsAnswer = {
    reports: (["privacy", "harm", "other"] as const).map((kind) => ({
      id: crypto.randomUUID(),
      address: "robin",
      kind,
      details: DETAILS,
      name: "Robin Visitor",
      email: "visitor@example.com",
      createdAt,
      closedAt: null,
      outcome: null,
      reason: null,
      live: true,
    })),
    blocks: [],
  };
  const decisions: Array<unknown> = [];
  await page.route("**/api/moderation", (route) => {
    const req = route.request();
    expect(req.headers()["x-account"]).toBeTruthy();
    if (req.method() === "GET") {
      return route.fulfill({ json: data });
    }
    const doc: unknown = req.postDataJSON();
    if (req.method() === "DELETE") {
      decisions.push(unblockRequest.parse(doc));
      data.blocks = [];
    } else {
      const pick = closeReportRequest.parse(doc);
      decisions.push(pick);
      const row = data.reports.find(({ id }) => id === pick.id);
      expect(row).toBeDefined();
      if (row !== undefined) {
        row.closedAt = createdAt;
        row.outcome = pick.outcome;
        row.reason = pick.reason ?? null;
      }
      if (pick.outcome === "blocked") {
        data.blocks = [{ githubId: "123", reason: REASON, createdAt }];
      }
    }
    return route.fulfill({ json: { ok: true } });
  });
  return decisions;
}

test("an owner reviews reports and unblocks an account", async ({
  page,
}) => {
  const decisions = await stubReview(page);
  await page.goto(`${APP}/studio`);
  await openSection(page, "Site", "Account");
  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page).toHaveURL(`${APP}/admin`);
  const panel = page.getByRole("main");
  const button = (name: string) =>
    panel.getByRole("button", { name, exact: true });
  await button("My private information").click();
  await expect(button("Back to reports")).toBeFocused();
  await expect(
    panel.getByRole("link", { name: "Open page" }),
  ).toHaveAttribute("href", `${PAGES}/robin`);
  for (const [kind, action, final, message] of [
    [
      "My private information",
      "Take page down",
      "Yes, take down",
      "Page taken down.",
    ],
    [
      "Hate, threats or harassment",
      "Block account",
      "Yes, block account",
      "Account blocked.",
    ],
  ] as const) {
    if (action === "Block account") {
      await button(kind).click();
    }
    await button(action).click();
    const sheet = panel.getByRole("dialog", { name: `${action}?` });
    const field = sheet.getByLabel("Reason", { exact: true });
    await expect(
      sheet.getByRole("button", { name: "Cancel" }),
    ).toBeFocused();
    const apply = sheet.getByRole("button", { name: final });
    await apply.click();
    await expect(field).toBeFocused();
    await expect(field).toHaveAccessibleDescription(
      "Use 10 to 500 characters.",
    );
    await field.fill(REASON);
    await apply.click();
    await expect(panel.getByRole("status")).toHaveText(message);
    await expect(
      panel.getByRole("heading", { name: "Page reports" }),
    ).toBeFocused();
  }
  await button("Something else").click();
  await button("Dismiss").click();
  await button("Yes, dismiss report").click();
  await expect(panel.getByRole("status")).toHaveText(
    "Report dismissed.",
  );
  await button("Unblock").click();
  await button("Yes, unblock account").click();
  await expect(panel.getByRole("status")).toHaveText(
    "Account unblocked.",
  );
  expect(decisions).toEqual([
    expect.objectContaining({ outcome: "taken-down", reason: REASON }),
    expect.objectContaining({ outcome: "blocked", reason: REASON }),
    expect.objectContaining({ outcome: "dismissed" }),
    { githubId: "123" },
  ]);
});

test("admin is accessible", async ({ page }) => {
  await stubReview(page);
  await page.goto(`${APP}/admin`);
  await expect(
    page.getByRole("button", { name: "Something else" }),
  ).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`renders an accessible report form in ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(`${APP}/report`);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
  });
}
