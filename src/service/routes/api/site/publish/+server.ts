import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import { publishRequest } from "../../../../../boundary/api-contract";
import type {
  PublishAnswer,
  TakeDownAnswer,
} from "../../../../../boundary/api-contract";
import { answer, readJson } from "../../../../server/failures";
import { personOf } from "../../../../server/person";
import { publish, unpublish } from "../../../../server/publish";

const MAX_ADDRESS_KB = 1;

export const POST: RequestHandler = (event) =>
  answer<PublishAnswer>(
    readJson(event.request, publishRequest, MAX_ADDRESS_KB).pipe(
      Effect.flatMap(({ address }) =>
        publish(personOf(event.locals), address, (path) =>
          event.fetch(path),
        ),
      ),
    ),
  );

export const DELETE: RequestHandler = ({ locals }) =>
  answer<TakeDownAnswer>(unpublish(personOf(locals)));
