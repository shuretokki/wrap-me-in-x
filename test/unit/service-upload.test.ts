import { expect, test } from "bun:test";
import fc from "fast-check";
import { checkUpload } from "../../src/service/upload.ts";

test("reads PNG, JPEG and all three WebP header variants", () => {
  const png = Uint8Array.of(
    137,
    80,
    78,
    71,
    13,
    10,
    26,
    10,
    0,
    0,
    0,
    13,
    73,
    72,
    68,
    82,
    0,
    0,
    0,
    37,
    0,
    0,
    0,
    19,
    8,
    2,
    0,
    0,
    0,
  );
  const jpg = Uint8Array.of(
    255,
    216,
    255,
    194,
    0,
    11,
    8,
    0,
    19,
    0,
    37,
    1,
    1,
    17,
    0,
  );
  const dim = { width: 37, height: 19 };
  expect(checkUpload(png)._unsafeUnwrap()).toEqual({
    ...dim,
    type: "image/png",
    ext: "png",
  });
  expect(checkUpload(jpg)._unsafeUnwrap()).toEqual({
    ...dim,
    type: "image/jpeg",
    ext: "jpg",
  });
  const chunks = {
    "VP8 ": [0, 0, 0, 157, 1, 42, 37, 0, 19, 0],
    VP8L: [47, 36, 128, 4, 0, 0, 0, 0, 0, 0],
    VP8X: [0, 0, 0, 0, 36, 0, 0, 18, 0, 0],
  };
  for (const [kind, data] of Object.entries(chunks)) {
    const text = `RIFF\u0016\0\0\0WEBP${kind}\u000a\0\0\0`;
    const head = new TextEncoder().encode(text);
    const bytes = Uint8Array.of(...head, ...data);
    expect(checkUpload(bytes)._unsafeUnwrap()).toEqual({
      ...dim,
      type: "image/webp",
      ext: "webp",
    });
  }
  expect(checkUpload(png.subarray(0, 20)).isErr()).toBe(true);
  new DataView(png.buffer).setUint32(16, 8193);
  expect(checkUpload(png).isErr()).toBe(true);
});

test("rejects large files and SVG, and handles random bytes", () => {
  const large = new Uint8Array(5_000_001);
  expect(checkUpload(large)._unsafeUnwrapErr()).toContain("5 MB");
  const svg = new TextEncoder().encode("<svg/>");
  expect(checkUpload(svg).isErr()).toBe(true);
  fc.assert(
    fc.property(fc.uint8Array(), (bytes) => {
      expect(() => checkUpload(bytes)).not.toThrow();
    }),
  );
});
