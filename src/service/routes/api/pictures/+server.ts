import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import type { PictureAnswer } from "../../../../boundary/api-contract";
import { answer, readBytes } from "../../../server/failures";
import { personOf } from "../../../server/person";
import { keepPicture } from "../../../server/pictures";
import { MAX_UPLOAD_MB } from "../../../upload";

const KB_PER_MB = 1000;

export const POST: RequestHandler = ({ locals, request }) =>
  answer<PictureAnswer>(
    readBytes(request, MAX_UPLOAD_MB * KB_PER_MB).pipe(
      Effect.flatMap((buf) =>
        keepPicture(personOf(locals), new Uint8Array(buf)),
      ),
    ),
  );
