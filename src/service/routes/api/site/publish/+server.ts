import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import { z } from "zod";
import { answer, readJson } from "../../../../server/failures";
import { personOf } from "../../../../server/person";
import { publish, unpublish } from "../../../../server/publish";

const MAX_ADDRESS_KB = 1;
const body = z.object({ address: z.string().max(100) });

export const POST: RequestHandler = (event) =>
  answer(
    readJson(event.request, body, MAX_ADDRESS_KB).pipe(
      Effect.flatMap(({ address }) =>
        publish(personOf(event.locals), address, (path) =>
          event.fetch(path),
        ),
      ),
    ),
  );

export const DELETE: RequestHandler = ({ locals }) =>
  answer(unpublish(personOf(locals)));
