import type { Req } from "../lib/localApi/core";

export type Method = "GET" | "POST" | "PATCH" | "DELETE";
export type Handler = (req: Req) => unknown | Promise<unknown>;
/** One call the screens can make: its method, its path (`:id` marks a value taken from the path) and the function that answers it. Each module lists its own. */
export type Route = [Method, string, Handler];
