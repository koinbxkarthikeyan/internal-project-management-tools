import { Injectable } from "@nestjs/common";
import { AuthService } from "../auth/auth.service";
import { failure, json } from "../common/response";
import { clientAddress } from "../lib/localApi/rateLimit";
import { dispatch } from "../lib/localApi/routes";
import type { Method } from "../common/route";
import { requestContext, rev, runExclusive } from "../lib/server/store";
import { sameApp } from "../auth/auth.cookie";

const METHODS = new Set<Method>(["GET", "POST", "PATCH", "DELETE"]);

/**
 * The one door of the screens: POST /api/rpc with { method, url, params, data }. One request at a time touches the data; the signed-in person comes from the session cookie.
 * Session calls go to the AuthService; everything else is answered by the routes of lib/localApi.
 */
@Injectable()
export class RpcService {
  constructor(private readonly auth: AuthService) {}

  /** The older single door: POST /api/rpc with { method, url, params, data } (the tests' helper still uses it). */
  async handle(req: Request): Promise<Response> {
    if (!sameApp(req)) return json(403, { error: { status: 403, message: "This request did not come from the app." } });
    let body: { method?: unknown; url?: unknown; params?: unknown; data?: unknown };
    try {
      body = (await req.json()) as typeof body;
    } catch {
      return json(400, { error: { status: 400, message: "The request could not be read." } });
    }
    return this.run(req, String(body.method ?? ""), String(body.url ?? ""), body.params as Record<string, unknown> | undefined, body.data);
  }

  /**
   * A real HTTP call: the method is the request's, the path is the address after /api (GET /api/users/2, PATCH /api/items/5/status ...), the query string gives the params and the
   * JSON body the data. The answers are the same `{ data }` / `{ error }` as always.
   */
  async handleRest(req: Request): Promise<Response> {
    if (!sameApp(req)) return json(403, { error: { status: 403, message: "This request did not come from the app." } });
    const address = new URL(req.url);
    const path = address.pathname.replace(/^\/api(?=\/)/, "");
    const params: Record<string, unknown> = {};
    address.searchParams.forEach((value, key) => (params[key] = value));
    let data: unknown;
    if (req.method !== "GET" && req.method !== "HEAD") {
      const text = await req.text();
      try {
        data = text ? JSON.parse(text) : undefined;
      } catch {
        return json(400, { error: { status: 400, message: "The request could not be read." } });
      }
    }
    return this.run(req, req.method, path, params, data);
  }

  private async run(req: Request, methodName: string, url: string, params: Record<string, unknown> | undefined, data: unknown): Promise<Response> {
    const method = methodName as Method;
    if (!METHODS.has(method) || !url.startsWith("/")) return json(400, { error: { status: 400, message: "The request is not valid." } });

    try {
      return await runExclusive(async () => {
        const before = rev();
        const userId = this.auth.userId(req);
        const path = url.split("?")[0];
        let headers: Record<string, string> = {};
        const answer = await requestContext.run({ userId, ip: clientAddress(req.headers) }, async () => {
          const session = this.auth.intercept(req, method, path, data, userId);
          if (session) {
            headers = session.headers;
            return session.data;
          }
          const result = await dispatch<Record<string, unknown>>(method, url, { params, data });
          headers = this.auth.complete(req, method, path, result, userId);
          return result;
        });
        return json(200, { data: answer }, { "x-rev-before": before, "x-rev": rev(), ...headers });
      });
    } catch (err) {
      return failure(err);
    }
  }

  /** The revision of the shared data: other computers poll it to learn they should read again. Signed-in people only. */
  revision(req: Request): Response {
    if (!sameApp(req) || !this.auth.userId(req)) return json(401, { error: { status: 401, message: "Sign in to continue." } });
    return json(200, { rev: rev() });
  }
}

