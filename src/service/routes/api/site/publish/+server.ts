import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import { publishRequest } from "#boundary/api-contract.ts";
import type {
  PublishAnswer,
  TakeDownAnswer,
} from "#boundary/api-contract.ts";
import { answer, readJson } from "#service/server/failures.ts";
import { personOf } from "#service/server/person.ts";
import { publish, unpublish } from "#service/server/publish.ts";

const MAX_ADDRESS_KB = 1;

export const POST: RequestHandler = (event) =>
  answer<PublishAnswer>(
    readJson(event.request, publishRequest, MAX_ADDRESS_KB).pipe(
      Effect.flatMap(({ address }) =>
        publish(personOf(event.locals), { address }, (path) =>
          event.fetch(path),
        ),
      ),
    ),
  );

export const DELETE: RequestHandler = ({ locals }) =>
  answer<TakeDownAnswer>(unpublish(personOf(locals)));
