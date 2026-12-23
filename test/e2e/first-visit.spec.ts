import { expect, test } from "@playwright/test";

const slowShader = `
  const completion = 0x91b1;
  const linked = new Set();
  const gl = WebGL2RenderingContext.prototype;
  const { getExtension, getProgramParameter, linkProgram } = gl;
  let done = false;
  setTimeout(() => { done = true; }, 1500);
  gl.getExtension = function (name) {
    return name === "KHR_parallel_shader_compile"
      ? { COMPLETION_STATUS_KHR: completion }
      : getExtension.call(this, name);
  };
  gl.linkProgram = function (program) {
    linked.add(this);
    document.documentElement.dataset.contexts = String(linked.size);
    linkProgram.call(this, program);
  };
  gl.getProgramParameter = function (program, name) {
    if (name === completion) return done;
    if (!done) document.documentElement.dataset.blocked = "true";
    return getProgramParameter.call(this, program, name);
  };
`;

test("keeps a page responsive while its shader compiles", async ({
  page,
}) => {
  await page.addInitScript({ content: slowShader });
  await page.goto("/");
  const html = page.locator("html");
  const printed = page.locator("canvas[data-printed]");
  await expect(html).toHaveAttribute("data-contexts", /^[12]$/);
  await expect(printed).toHaveCount(0);
  await page.getByRole("tab", { name: "Media" }).click();
  await expect(
    page.getByRole("tab", { name: "Media" }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(printed.first()).toBeAttached({ timeout: 20_000 });
  await expect(html).toHaveAttribute("data-contexts", /^[12]$/);
  await expect(html).not.toHaveAttribute("data-blocked");
});

test("prints again after a lost graphics context", async ({
  page,
}) => {
  await page.addInitScript({
    content: `
      const { linkProgram } = WebGL2RenderingContext.prototype;
      window.lost = [];
      WebGL2RenderingContext.prototype.linkProgram = function (program) {
        window.lost.push(this.getExtension("WEBGL_lose_context"));
        linkProgram.call(this, program);
      };
    `,
  });
  await page.goto("/");
  const print = page.locator("main canvas[data-printed]").first();
  await expect(print).toBeAttached({ timeout: 20_000 });
  const frame = () =>
    print.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.evaluate(
    "for (const gl of window.lost) gl.loseContext()",
  );
  await page.waitForTimeout(300);
  const still = await frame();
  await page.evaluate(
    "for (const gl of window.lost.splice(0)) gl.restoreContext()",
  );
  await expect.poll(frame, { timeout: 20_000 }).not.toBe(still);
});
