/**
 * @jest-environment jsdom
 */
import { describe, expect, it } from "@jest/globals";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeBackend } from "../../widgets/__tests__/jsdom";
import NewsletterPage, { config } from "../newsletter/page";

// T135, data-model.md D23, FR-040: the "Newsletter" page (Adel, 24 Dec 2026, option A,
// https://claude.ai/artifact/EYnqKXwd3VVxpxDrA98ZaQ#q3): every address newest first, 20 to a page,
// with its language, the day it signed up and its status, the subscribed count under the title,
// and "Download CSV". The backend's route is played by a stand-in.
interface Signup {
  email: string;
  locale: "en" | "ar";
  createdAt: string;
  unsubscribedAt: string | null;
}

const START: Signup[] = [
  // 00:30 on 24 December in Egypt, still the 23rd in UTC.
  {
    email: "mona@example.com",
    locale: "en",
    createdAt: "2026-12-23T22:30:00.000Z",
    unsubscribedAt: null,
  },
  {
    email: "karim@example.com",
    locale: "ar",
    createdAt: "2026-12-15T10:00:00.000Z",
    unsubscribedAt: "2026-12-18T09:00:00.000Z",
  },
  {
    email: "sara@example.com",
    locale: "ar",
    createdAt: "2026-12-10T10:00:00.000Z",
    unsubscribedAt: null,
  },
];

function backend(all: Signup[] = START) {
  return fakeBackend(({ method, path, search }) => {
    if (method !== "GET" || path !== "/admin/newsletter") return undefined;
    const query = new URLSearchParams(search);
    const offset = Number(query.get("offset"));
    const limit = Number(query.get("limit"));
    return {
      status: 200,
      body: {
        signups: all.slice(offset, offset + limit),
        count: all.length,
        subscribed: all.filter((s) => s.unsubscribedAt === null).length,
      },
    };
  });
}

async function open(server = backend()) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<NewsletterPage />);
  await screen.findByRole("heading", { name: "Newsletter" });
  return { user, server };
}
const cells = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    );

describe("the Newsletter page", () => {
  it("is in the admin menu as Newsletter", () => {
    expect(config.label).toBe("Newsletter");
  });

  it("says it is loading, then lists each address with its language, day in Egypt and status", async () => {
    globalThis.fetch = backend().fetch;
    render(<NewsletterPage />);
    expect(screen.getByText("Loading the newsletter list…")).toBeTruthy();
    await screen.findByRole("heading", { name: "Newsletter" });

    expect(screen.getByText("Sign-ups from the shop's footer · 2 subscribed")).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Email",
      "Language",
      "Signed up",
      "Status",
    ]);
    expect(cells()).toEqual([
      ["mona@example.com", "English", "24 Dec 2026", "Subscribed"],
      ["karim@example.com", "Arabic", "15 Dec 2026", "Unsubscribed 18 Dec"],
      ["sara@example.com", "Arabic", "10 Dec 2026", "Subscribed"],
    ]);
  });

  it("asks for the first 20", async () => {
    const { server } = await open();
    expect(server.calls.map((c) => `${c.path}${c.search}`)).toEqual([
      "/admin/newsletter?offset=0&limit=20",
    ]);
  });

  it("downloads the CSV from the backend's export", async () => {
    await open();
    const link = screen.getByRole("link", { name: "Download CSV" });
    expect(link.getAttribute("href")).toBe("/admin/newsletter/export");
    expect(link.hasAttribute("download")).toBe(true);
  });

  it("pages 20 at a time, forward and back", async () => {
    const many: Signup[] = Array.from({ length: 23 }, (_, i) => ({
      email: `p${String(22 - i).padStart(2, "0")}@example.com`,
      locale: "en",
      createdAt: "2026-12-20T10:00:00.000Z",
      unsubscribedAt: null,
    }));
    const { user, server } = await open(backend(many));
    expect(cells()).toHaveLength(20);
    // Medusa's pagination: "1 – 20 of 23 results", "1 of 2 pages".
    expect(screen.getByText("20 of 23 results")).toBeTruthy();
    expect(screen.getByText("1 of 2 pages")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Prev" }).disabled).toBe(true);

    await user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("p00@example.com");
    expect(cells().map((row) => row[0])).toEqual([
      "p02@example.com",
      "p01@example.com",
      "p00@example.com",
    ]);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Next" }).disabled).toBe(true);

    await user.click(screen.getByRole("button", { name: "Prev" }));
    await screen.findByText("p22@example.com");
    expect(server.calls.map((c) => c.search)).toEqual([
      "?offset=0&limit=20",
      "?offset=20&limit=20",
      "?offset=0&limit=20",
    ]);
  });

  it("says so when nobody has signed up yet", async () => {
    await open(backend([]));
    expect(screen.getByText("Sign-ups from the shop's footer · 0 subscribed")).toBeTruthy();
    expect(
      screen.getByText("No sign-ups yet. Addresses signed up from the shop's footer show here."),
    ).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("says when the list cannot be loaded", async () => {
    const server = backend();
    server.failing.push("GET /admin/newsletter");
    globalThis.fetch = server.fetch;
    render(<NewsletterPage />);
    expect(
      await screen.findByText(
        "The newsletter list could not be loaded. Reload the page to try again.",
      ),
    ).toBeTruthy();
  });
});
