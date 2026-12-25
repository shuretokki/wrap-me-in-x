import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import type { PictureAnswer } from "#boundary/api-contract.ts";
import { MAX_UPLOAD_MB } from "#boundary/upload.ts";
import { answer, readBytes } from "#service/server/failures.ts";
import { personOf } from "#service/server/person.ts";
import { keepPicture } from "#service/server/pictures.ts";

const KB_PER_MB = 1000;

export const POST: RequestHandler = ({ locals, request }) =>
  answer<PictureAnswer>(
    readBytes(request, MAX_UPLOAD_MB * KB_PER_MB).pipe(
      Effect.flatMap((buf) =>
        keepPicture(personOf(locals), new Uint8Array(buf)),
      ),
    ),
  );
