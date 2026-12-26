import { expect, test } from "bun:test";
import fc from "fast-check";
import { checkAddress, RESERVED_ADDRESSES } from "#service/address.ts";

test("normalizes valid addresses and rejects invalid names", () => {
  expect(checkAddress("  RoBIN-9 \n")._unsafeUnwrap()).toBe("robin-9");
  const bad = ["ab", "a".repeat(31), "-ab", "ab-", "a--b", "a_b"];
  for (const name of [...bad, ...RESERVED_ADDRESSES]) {
    expect(checkAddress(` ${name.toUpperCase()} `).isErr()).toBe(true);
  }
});

test("reserves our start page address", () => {
  expect(checkAddress(" Home ").isErr()).toBe(true);
});

test("accepts an accepted address again unchanged", () => {
  fc.assert(
    fc.property(fc.string(), (raw) => {
      const res = checkAddress(raw);
      if (res.isOk()) {
        const again = checkAddress(res.value)._unsafeUnwrap();
        expect(again).toBe(res.value);
      }
    }),
  );
});
