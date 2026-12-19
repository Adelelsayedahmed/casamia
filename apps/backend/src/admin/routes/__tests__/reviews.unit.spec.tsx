/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Review } from "../../lib/reviews";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import ReviewsPage, { config } from "../reviews/page";

// T133, data-model.md D15: the "Reviews" page (Adel, 19 Dec 2026, option A,
// https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1#admin): tabs Waiting, Approved and Rejected
// with their counts; the actions on each review. The backend's routes are played by a stand-in
// that keeps what it was sent and follows the rules of data-model.md "Review".
const review = (id: string, status: Review["status"], changes: Partial<Review> = {}): Review => ({
  id,
  display_name: "Sample review",
  body: `The words of ${id}.`,
  locale: "en",
  status,
  on_homepage: false,
  approved_at: status === "approved" ? "2026-12-04T10:00:00.000Z" : null,
  created_at: "2026-12-14T10:00:00.000Z",
  product: { id: "prod_sofa", title: "Nile sofa" },
  order: { id: "order_1042", display_id: 1042 },
  ...changes,
});
const START = [
  review("rev_mona", "waiting", { display_name: "Mona A.", body: "Beautifully made." }),
  review("rev_arabic", "waiting", {
    display_name: "منى",
    body: "صنعة جميلة.",
    locale: "ar",
    // 00:30 on 13 December in Egypt, still the 12th in UTC.
    created_at: "2026-12-12T22:30:00.000Z",
    product: { id: "prod_marsa", title: "Marsa mattress" },
    order: { id: "order_1038", display_id: 1038 },
  }),
  review("rev_home", "approved", { on_homepage: true }),
  review("rev_quiet", "approved"),
  review("rev_no", "rejected"),
];

function backend(start: Review[] = START) {
  const state = { reviews: start };
  const server = fakeBackend(({ method, path, body }) => {
    if (path === "/admin/reviews" && method === "GET") {
      return { status: 200, body: { reviews: state.reviews } };
    }
    const id = path.replace("/admin/reviews/", "");
    const found = state.reviews.find((r) => r.id === id);
    if (found === undefined || method !== "POST") return undefined;
    const { status = found.status, on_homepage } = body as Partial<Review>;
    const changed: Review = {
      ...found,
      status,
      on_homepage: on_homepage ?? (status === "approved" ? found.on_homepage : false),
    };
    if (changed.on_homepage && changed.status !== "approved") {
      return { status: 400, body: { message: "Only an approved review can be on the homepage" } };
    }
    state.reviews = state.reviews.map((r) => (r.id === id ? changed : r));
    return { status: 200, body: { review: changed } };
  });
  return { ...server, state };
}

async function open(server = backend()) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <>
      <Toaster />
      <ReviewsPage />
    </>,
  );
  await screen.findByRole("heading", { name: "Reviews" });
  return { user, server };
}
const tab = (name: RegExp) => screen.getByRole("tab", { name });
/** The reviews of the tab that is open ("Waiting reviews", …; the messages are a list too). */
const rows = () => within(screen.getByRole("list", { name: / reviews$/ })).getAllByRole("listitem");
const row = (text: string) => rows().find((li) => li.textContent.includes(text)) as HTMLElement;
const texts = () => rows().map((li) => li.querySelector("p")?.textContent);

describe("the Reviews page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  beforeEach(dismissMessages);
  afterEach(dismissMessages);

  it("is in the admin menu as Reviews", () => {
    expect(config.label).toBe("Reviews");
  });

  it("says it is loading, then shows the waiting reviews first, with each tab's count", async () => {
    globalThis.fetch = backend().fetch;
    render(<ReviewsPage />);
    expect(screen.getByText("Loading the reviews…")).toBeTruthy();
    await screen.findByRole("heading", { name: "Reviews" });
    expect(tab(/^Waiting 2$/).getAttribute("aria-selected")).toBe("true");
    expect(tab(/^Approved 2$/)).toBeTruthy();
    expect(tab(/^Rejected 1$/)).toBeTruthy();
    expect(texts()).toEqual(["Beautifully made.", "صنعة جميلة."]);
  });

  it("shows each review's whole text, name, language, date, product and order", async () => {
    await open();
    const mona = row("Beautifully made.");
    expect(within(mona).getByText("Mona A. · English · 14 Dec 2026")).toBeTruthy();
    const product = within(mona).getByRole("link", { name: "Nile sofa" });
    expect(product.getAttribute("href")).toBe("/app/products/prod_sofa");
    const order = within(mona).getByRole("link", { name: "Order #1042" });
    expect(order.getAttribute("href")).toBe("/app/orders/order_1042");
    // An Arabic review reads right to left; its date is the day in Egypt.
    const arabic = row("صنعة جميلة.");
    const words = within(arabic).getByText("صنعة جميلة.");
    expect([words.getAttribute("lang"), words.getAttribute("dir")]).toEqual(["ar", "rtl"]);
    expect(within(arabic).getByText("منى · Arabic · 13 Dec 2026")).toBeTruthy();
    expect(within(arabic).getByRole("link", { name: "Marsa mattress" })).toBeTruthy();
  });

  it("approves a waiting review, which moves to Approved", async () => {
    const { user, server } = await open();
    await user.click(within(row("Beautifully made.")).getByRole("button", { name: "Approve" }));
    await screen.findByText("Review approved");
    expect(server.changes()).toEqual([
      { method: "POST", path: "/admin/reviews/rev_mona", search: "", body: { status: "approved" } },
    ]);
    expect(texts()).toEqual(["صنعة جميلة."]);
    expect(tab(/^Waiting 1$/)).toBeTruthy();
    await user.click(tab(/^Approved 3$/));
    expect(texts()).toContain("Beautifully made.");
  });

  it("rejects a waiting review, which moves to Rejected", async () => {
    const { user, server } = await open();
    await user.click(within(row("صنعة جميلة.")).getByRole("button", { name: "Reject" }));
    await screen.findByText("Review rejected");
    expect(server.changes()[0]?.body).toEqual({ status: "rejected" });
    await user.click(tab(/^Rejected 2$/));
    expect(texts()).toEqual(["صنعة جميلة.", "The words of rev_no."]);
  });

  it("puts an approved review on the homepage, and takes it off", async () => {
    const { user, server } = await open();
    await user.click(tab(/^Approved 2$/));
    const quiet = within(row("rev_quiet")).getByRole("switch", { name: "On homepage" });
    const home = within(row("rev_home")).getByRole("switch", { name: "On homepage" });
    expect([home.getAttribute("aria-checked"), quiet.getAttribute("aria-checked")]).toEqual([
      "true",
      "false",
    ]);
    await user.click(quiet);
    await screen.findByText("Shown on the homepage");
    expect(quiet.getAttribute("aria-checked")).toBe("true");
    await user.click(home);
    await screen.findByText("Taken off the homepage");
    expect(home.getAttribute("aria-checked")).toBe("false");
    expect(server.changes().map((c) => [c.path, c.body])).toEqual([
      ["/admin/reviews/rev_quiet", { on_homepage: true }],
      ["/admin/reviews/rev_home", { on_homepage: false }],
    ]);
  });

  it("rejects an approved review, which leaves the homepage", async () => {
    const { user, server } = await open();
    await user.click(tab(/^Approved 2$/));
    await user.click(within(row("rev_home")).getByRole("button", { name: "Reject" }));
    await screen.findByText("Review rejected");
    expect(server.state.reviews.find((r) => r.id === "rev_home")).toMatchObject({
      status: "rejected",
      on_homepage: false,
    });
    expect(texts()).toEqual(["The words of rev_quiet."]);
  });

  it("approves a rejected review again, so a wrong click can be undone", async () => {
    const { user } = await open();
    await user.click(tab(/^Rejected 1$/));
    expect(within(row("rev_no")).queryByRole("button", { name: "Reject" })).toBeNull();
    await user.click(within(row("rev_no")).getByRole("button", { name: "Approve" }));
    await screen.findByText("Review approved");
    expect(screen.getByText("No rejected reviews.")).toBeTruthy();
    expect(tab(/^Approved 3$/)).toBeTruthy();
  });

  it("shows the backend's message and keeps the review as it was when a change is refused", async () => {
    const server = backend();
    server.failing.push("POST /admin/reviews/rev_mona");
    const { user } = await open(server);
    await user.click(within(row("Beautifully made.")).getByRole("button", { name: "Approve" }));
    await screen.findByText(server.refusal.message);
    expect(texts()).toEqual(["Beautifully made.", "صنعة جميلة."]);
    expect(tab(/^Waiting 2$/)).toBeTruthy();
  });

  it("says so when a tab has no reviews, and when they cannot be loaded", async () => {
    const { user } = await open(backend([]));
    expect(screen.getByText("No waiting reviews.")).toBeTruthy();
    await user.click(tab(/^Approved 0$/));
    expect(screen.getByText("No approved reviews.")).toBeTruthy();
    const server = backend();
    server.failing.push("GET /admin/reviews");
    globalThis.fetch = server.fetch;
    render(<ReviewsPage />);
    await screen.findByText("The reviews could not be loaded. Reload the page to try again.");
  });
});
