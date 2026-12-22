import { LocalApiError } from "../lib/localApi/errors";

export const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...extra } });

/** An error answer in the shape the screens read: `{ error: { status, message } }`. A refusal keeps its own message; anything else is a 500. */
export const failure = (err: unknown) => {
  if (err instanceof LocalApiError) return json(err.status, { error: { status: err.status, message: err.message } });
  console.error(err);
  return json(500, { error: { status: 500, message: err instanceof Error ? err.message : "The server could not answer." } });
};
