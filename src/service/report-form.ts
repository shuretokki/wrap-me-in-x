import { z } from "zod";
import { reportKind } from "#boundary/api-contract.ts";
import { checkAddress } from "./address";
import { keyFromSlug } from "./thread-address";

export const REPORT_MISSING = "Nobody has a page at this address.";

export interface ReportFields {
  address: string;
  kind: string;
  details: string;
  name: string;
  email: string;
  accurate: string;
}

const normalizeAddress = (raw: string, origin: string) => {
  const url = URL.parse(raw);
  if (url === null) {
    return checkAddress(raw).unwrapOr("");
  }
  const [, address, slug] =
    /^\/([\w-]+)(?:\/([^/]+))?\/?$/.exec(url.pathname) ?? [];
  if (
    url.origin !== origin ||
    url.username !== "" ||
    url.password !== "" ||
    address === undefined ||
    (slug !== undefined && keyFromSlug(slug) === undefined)
  ) {
    return "";
  }
  return checkAddress(address).unwrapOr("");
};

const contact = z
  .object({
    kind: z.string(),
    name: z.string().trim(),
    email: z.string().trim(),
  })
  .superRefine(({ kind, name, email }, ctx) => {
    if (kind === "child") {
      return;
    }
    if (name === "") {
      ctx.addIssue({
        code: "custom",
        path: ["name"],
        message: "Enter your name.",
      });
    }
    if (email === "") {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Enter your email.",
      });
    }
  });

const schema = z
  .object({
    address: z.string().min(1, REPORT_MISSING),
    kind: reportKind,
    details: z
      .string()
      .trim()
      .min(20, "Write at least 20 characters.")
      .max(2000, "Write no more than 2000 characters."),
    name: z.string().trim().max(200, "Use 200 characters or fewer."),
    email: z
      .string()
      .trim()
      .pipe(
        z.union([z.literal(""), z.email().max(254)], {
          error: "Enter a valid email address.",
        }),
      ),
    accurate: z.literal("on", {
      error: "Confirm your report is accurate.",
    }),
  })
  .and(contact);

export type ReportSubmission = z.infer<typeof schema>;

/**
 * Check every field of a report before saving anything.
 *
 * @param fields - Values from our form.
 * @param origin - Origin where published pages live.
 * @returns Checked values or messages indexed by their field.
 */
export function checkReport(fields: ReportFields, origin: string) {
  const address = normalizeAddress(fields.address.trim(), origin);
  const res = schema.safeParse({ ...fields, address });
  if (res.success) {
    return { submission: res.data };
  }
  const { fieldErrors } = z.flattenError(res.error);
  return {
    errors: {
      address: fieldErrors.address?.[0],
      kind:
        fieldErrors.kind === undefined ? undefined : "Choose a reason.",
      details: fieldErrors.details?.[0],
      name: fieldErrors.name?.[0],
      email: fieldErrors.email?.[0],
      accurate: fieldErrors.accurate?.[0],
    },
  };
}
