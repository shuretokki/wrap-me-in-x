import { writeFileSync } from "node:fs";
import type { ZodType } from "zod";
import { z } from "zod";
import { createDocument } from "zod-openapi";
import type { $ZodType } from "zod/v4/core";
import {
  closeReportRequest,
  githubAnswer,
  moderationAnswer,
  pictureAnswer,
  publishAnswer,
  publishRequest,
  refusal,
  reportsAnswer,
  saveAnswer,
  saveRequest,
  siteAnswer,
  takeDownAnswer,
  unblockRequest,
} from "#boundary/api-contract.ts";
import { MAX_POSTS, THREAD_LIMIT } from "#lib/content/work-fields.ts";
import { siteSchema } from "#service/site-draft.ts";

/** Where our repository keeps this description. */
export const API_FILE = new URL(
  "../../docs/api/openapi.json",
  import.meta.url,
);

const REFUSALS = {
  "400": "Something in this request is not right.",
  "401": "Nobody is signed in.",
  "403": "This request came from another site.",
  "404": "Nothing is there yet.",
  "409": "Another window or account changed something first.",
  "413": "This is too large.",
  "503": "Something did not answer. Try again later.",
};

// a published pattern has no flags, which would refuse other cases.
const ignoresCase = ({ _zod: { def } }: $ZodType) =>
  (def.checks ?? []).some(
    ({ _zod: check }) =>
      "pattern" in check.def &&
      /\/[a-z]*i[a-z]*$/.test(String(check.def.pattern)),
  );

// our server counts posts before it reads any.
const { work } = siteSchema.shape;
const site = siteSchema.extend({
  work: work.out.max(MAX_POSTS).meta({ description: THREAD_LIMIT }),
});

const json = (schema: ZodType) => ({ "application/json": { schema } });

// every request can meet a guest, another account or an outage.
function responses(
  description: string,
  schema: ZodType,
  more: Array<"400" | "403" | "404" | "413"> = [],
) {
  const statuses = ["401", "409", "503", ...more] as const;
  return {
    "200": { description, content: json(schema) },
    ...Object.fromEntries(
      statuses.map((status) => [
        status,
        { description: REFUSALS[status], content: json(refusal) },
      ]),
    ),
  };
}

const account = z.string().optional().meta({
  description:
    "Account that a window shows. Our server answers 409 when somebody else is signed in.",
});
const requestParams = { header: z.object({ "x-account": account }) };

/**
 * Describe our API from schemas that our server and studio share.
 *
 * @returns Text of an OpenAPI 3.1 file. Sign-in routes stay out,
 * because Better Auth owns them.
 */
export function describeApi() {
  const doc = createDocument(
    {
      openapi: "3.1.0",
      info: {
        title: "Wrap Me in X",
        version: "1.0.0",
        license: { name: "Apache 2.0", identifier: "Apache-2.0" },
        description:
          "Requests that our studio sends for a signed-in person. Requests that change something need an Origin header with our own address.",
      },
      servers: [{ url: "/", description: "Our studio's own address." }],
      security: [{ session: [] }],
      tags: [
        { name: "Site", description: "A draft and its public page." },
        { name: "Pictures", description: "Files that a site uses." },
        { name: "GitHub", description: "Data of a connected account." },
        {
          name: "Reports",
          description: "Actions for our setup owner.",
        },
      ],
      components: {
        securitySchemes: {
          session: {
            type: "apiKey",
            in: "cookie",
            name: "better-auth.session_token",
            description: "Cookie that signing in sets.",
          },
        },
      },
      paths: {
        "/api/moderation": {
          get: {
            operationId: "readReports",
            summary: "Read reports and publishing blocks",
            tags: ["Reports"],
            requestParams,
            responses: responses("Reports and blocks.", reportsAnswer, [
              "404",
            ]),
          },
          post: {
            operationId: "closeReport",
            summary: "Decide a report",
            tags: ["Reports"],
            requestParams,
            requestBody: {
              required: true,
              content: json(closeReportRequest),
            },
            responses: responses(
              "Decision applied.",
              moderationAnswer,
              ["400", "403", "404", "413"],
            ),
          },
          delete: {
            operationId: "unblockAccount",
            summary: "Lift a publishing block",
            tags: ["Reports"],
            requestParams,
            requestBody: {
              required: true,
              content: json(unblockRequest),
            },
            responses: responses("Block lifted.", moderationAnswer, [
              "400",
              "403",
              "404",
              "413",
            ]),
          },
        },
        "/api/site": {
          get: {
            operationId: "readSite",
            summary: "Read your saved site",
            tags: ["Site"],
            requestParams,
            responses: responses("Your site.", siteAnswer),
          },
          put: {
            operationId: "saveSite",
            summary: "Save your draft",
            description:
              "A save that is behind answers 409. Pictures must be uploaded first.",
            tags: ["Site"],
            requestParams,
            requestBody: {
              required: true,
              content: json(saveRequest.extend({ docs: site })),
            },
            responses: responses("Your draft is saved.", saveAnswer, [
              "400",
              "403",
              "413",
            ]),
          },
        },
        "/api/site/publish": {
          post: {
            operationId: "publishSite",
            summary: "Show your saved site to everybody",
            tags: ["Site"],
            requestParams,
            requestBody: {
              required: true,
              content: json(publishRequest),
            },
            responses: responses("Your page is live.", publishAnswer, [
              "400",
              "403",
              "404",
              "413",
            ]),
          },
          delete: {
            operationId: "takeDownSite",
            summary: "Hide your page",
            description: "Your draft and your address stay.",
            tags: ["Site"],
            requestParams,
            responses: responses(
              "Nobody can see your page.",
              takeDownAnswer,
              ["403"],
            ),
          },
        },
        "/api/pictures": {
          post: {
            operationId: "uploadPicture",
            summary: "Upload a WebP, PNG or JPEG picture",
            tags: ["Pictures"],
            requestParams,
            requestBody: {
              required: true,
              content: { "application/octet-stream": {} },
            },
            responses: responses("Where it is.", pictureAnswer, [
              "400",
              "403",
              "413",
            ]),
          },
        },
        "/api/github": {
          get: {
            operationId: "readGithub",
            summary: "Read data of your connected GitHub account",
            tags: ["GitHub"],
            requestParams: {
              header: z.object({
                "x-account": account,
                "x-github-login": z.string().optional().meta({
                  description:
                    "GitHub name that a preview shows. Our server answers 404 when another one is connected.",
                }),
              }),
            },
            responses: responses("A saved copy.", githubAnswer, [
              "404",
            ]),
          },
        },
      },
    },
    {
      override: ({ zodSchema, jsonSchema }) => {
        if (ignoresCase(zodSchema)) {
          delete jsonSchema.pattern;
        }
      },
    },
  );
  return `${JSON.stringify(doc, null, 2)}\n`;
}

if (import.meta.main) {
  writeFileSync(API_FILE, describeApi());
}
