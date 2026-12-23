// What the route handlers' tests share: the shop's backend stubbed with one answer per address
// (the first address that the call's starts with; any other answers 500), the calls it got, and
// the cookies an answer sets.
import { afterEach, beforeEach, vi } from "vitest";
import { backendEnv } from "./categories";

type Answer = { status: number; body: unknown } | "down";

export function useBackend() {
  const routes = new Map<string, Answer>();
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const method = (init as RequestInit).method as string;
    const url = input as string;
    const key = [...routes.keys()].find((route) => `${method} ${url}`.startsWith(route));
    const answer = key === undefined ? { status: 500, body: {} } : (routes.get(key) as Answer);
    return answer === "down"
      ? Promise.reject(new TypeError("down"))
      : Promise.resolve(Response.json(answer.body, { status: answer.status }));
  });
  beforeEach(() => {
    vi.stubEnv("SITE_URL", "https://shop.example");
    for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockClear();
    routes.clear();
  });
  const backend = "http://localhost:9000";
  return {
    /** Answers `METHOD /path…` (e.g. "POST /store/customers"). */
    answer(route: string, status: number, body: unknown = {}) {
      const [method, path] = route.split(" ") as [string, string];
      routes.set(`${method} ${backend}${path}`, { status, body });
    },
    down(route: string) {
      const [method, path] = route.split(" ") as [string, string];
      routes.set(`${method} ${backend}${path}`, "down");
    },
    /** The calls, as "METHOD /path". */
    calls: () =>
      fetchMock.mock.calls.map(
        ([url, init]) =>
          `${(init as RequestInit).method as string} ${(url as string).slice(backend.length)}`,
      ),
    /** What a call sent, and with which headers. */
    sent(n = 0) {
      const init = fetchMock.mock.calls[n]?.[1];
      return {
        body: JSON.parse((init?.body as string | undefined) ?? "null") as unknown,
        headers: new Headers(init?.headers),
      };
    },
  };
}

/** The cookies an answer sets, by name: their value, "" once dropped. */
export function cookiesOf(response: Response): Record<string, string> {
  return Object.fromEntries(
    response.headers.getSetCookie().map((line) => {
      const [pair = ""] = line.split(";");
      const at = pair.indexOf("=");
      return [
        pair.slice(0, at),
        line.includes("Expires=Thu, 01 Jan 1970") ? "" : pair.slice(at + 1),
      ];
    }),
  );
}
