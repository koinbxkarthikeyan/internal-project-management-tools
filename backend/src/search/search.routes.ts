import type { Route } from "../common/route";
import * as search from "./search.handlers";

/** The page finder / task search. */
export const SEARCH_ROUTES: Route[] = [["GET", "/search", search.search]];
