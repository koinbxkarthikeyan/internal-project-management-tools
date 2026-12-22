import { Readable } from "node:stream";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";

/**
 * The server's routes (src/lib/server, src/http) work on the web-standard Request and Response. Nest hands over Express objects, so these two turn one into the other:
 * the request keeps its method, address, headers (cookie, x-forwarded-*) and raw body; the answer keeps its status, headers (several Set-Cookie lines too) and bytes.
 */
export function toWebRequest(req: ExpressRequest): Request {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
    else if (v !== undefined) headers.set(k, v);
  }
  const url = `${req.protocol}://${req.get("host") ?? "localhost"}${req.originalUrl}`;
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  return new Request(url, { method: req.method, headers, ...(hasBody ? { body: Readable.toWeb(req) as ReadableStream, duplex: "half" } : {}) } as RequestInit);
}

export async function sendWeb(res: ExpressResponse, answer: Response): Promise<void> {
  res.status(answer.status);
  answer.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
  });
  const cookies = answer.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  res.end(Buffer.from(await answer.arrayBuffer()));
}
