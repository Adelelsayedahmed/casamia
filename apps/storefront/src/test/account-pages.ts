// What the account pages' tests share: the backend's account answers by address (the first
// address the call's URL holds), the rest from the test shop. Each test file mocks next/headers
// for the session's cookie.
import { afterEach, beforeEach, vi } from "vitest";
import { storeApi } from "./categories";
import { useTestShop } from "./shop-page";

/** Answers the backend's account routes; `answer` sets one ("/store/customers/me/…"). */
export function useAccountBackend() {
  const routes = new Map<string, { status: number; body: unknown }>();
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const url = input as string;
    const route = [...routes.keys()].find((start) => url.includes(start));
    if (route === undefined) return storeApi(input, init);
    const { status, body } = routes.get(route) as { status: number; body: unknown };
    return Promise.resolve(Response.json(body, { status }));
  });
  useTestShop();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockReturnValue(undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    fetchMock.mockClear();
    routes.clear();
  });
  return {
    fetchMock,
    answer(route: string, status: number, body: unknown) {
      routes.set(route, { status, body });
    },
  };
}

/** Where a page sent the visitor (what it threw for the redirect). */
export const redirectOf = (thrown: unknown) =>
  String((thrown as { digest?: unknown }).digest).split(";")[2];
