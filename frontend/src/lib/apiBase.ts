/**
 * Where the backend (NestJS, ../backend) is. The page calls it directly, so its address shows in the browser's network list as itself, not as this front end.
 * By default it is the same machine as the page on port 4000 (http://localhost:8000 -> http://localhost:4000, or a LAN address the same way). Set `NEXT_PUBLIC_API_URL`
 * (e.g. https://api.example.com) when it lives somewhere else; the backend must then list this page's address in its `CORS_ORIGINS`.
 */
const base = (): string => {
  const set = process.env.NEXT_PUBLIC_API_URL;
  if (set) return set.replace(/\/$/, "");
  return typeof window === "undefined" ? "" : `${window.location.protocol}//${window.location.hostname}:4000`;
};

/** The full address of a backend path such as `/api/rpc`. */
export const apiUrl = (path: string): string => `${base()}${path}`;
