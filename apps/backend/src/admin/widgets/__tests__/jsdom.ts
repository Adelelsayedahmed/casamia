import { act } from "@testing-library/react";
import { toast } from "@medusajs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

// What the admin panels use from a real browser that jsdom lacks: the select list's pointer
// capture and scrolling, the messages' media queries and resize watching, and file previews.
export function browserShims(urls: { create: () => string; revoke: (url: string) => void }) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
  URL.createObjectURL = urls.create;
  URL.revokeObjectURL = urls.revoke;
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver = class {
    observe() {
      return undefined;
    }
    unobserve() {
      return undefined;
    }
    disconnect() {
      return undefined;
    }
  };
}

/** A page with Medusa's own store of answers around it, new for each page. */
export const InMedusa = ({ children }: { children: ReactNode }) =>
  createElement(QueryClientProvider, { client: new QueryClient() }, children);

/** The messages live in one store for the whole file; each test starts without any. */
export function dismissMessages() {
  act(() => {
    toast.dismiss();
  });
}

export interface Call {
  method: string;
  path: string;
  search: string;
  body: unknown;
}

type Handler = (call: Call) => { status: number; body: unknown } | undefined;

/**
 * A stand-in for the backend's admin routes: each handler answers the calls it knows, the rest
 * get Medusa's 404. A call listed in `failing` gets a refusal with `refusal` as its message. Whoever
 * looks may do all of `may`; asking for it is the page's own business, not one of the `calls`.
 */
export function fakeBackend(handle: Handler, may: string[] = ["product:update"]) {
  const calls: Call[] = [];
  const failing: string[] = [];
  const refusal = { status: 400, message: "Invalid request: refused" };
  const reply = (status: number, body: unknown) =>
    Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) } as Response);

  const fetch = (input: RequestInfo | URL, init: RequestInit = {}) => {
    const { pathname, search } = new URL(input as string, "http://localhost:9000");
    const method = init.method ?? "GET";
    const body: unknown =
      typeof init.body === "string" ? JSON.parse(init.body) : (init.body ?? null);
    const call = { method, path: pathname, search, body };
    if (pathname === "/rbac/me/permissions") return reply(200, { permissions: may });
    calls.push(call);
    if (failing.includes(`${method} ${pathname}`)) {
      return reply(refusal.status, { type: "invalid_data", message: refusal.message });
    }
    const answer = handle(call) ?? { status: 404, body: { message: `${method} ${pathname}` } };
    return reply(answer.status, answer.body);
  };

  /** The calls that change something, in order. */
  const changes = () => calls.filter((c) => c.method !== "GET");
  return { fetch, calls, failing, refusal, changes };
}
