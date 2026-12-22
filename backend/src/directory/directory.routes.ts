import type { Route } from "../common/route";
import * as dir from "./directory.handlers";

/** Owners and PODs. */
export const DIRECTORY_ROUTES: Route[] = [
  ["GET", "/owners", dir.listOwners],
  ["POST", "/owners", dir.createOwner],
  ["PATCH", "/owners/:id", dir.updateOwner],
  ["DELETE", "/owners/:id", dir.deleteOwner],

  ["GET", "/pods", dir.listPods],
  ["POST", "/pods", dir.createPod],
  ["PATCH", "/pods/:id", dir.updatePod],
];
