/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import type { CodeRow, OfferRow } from "../../lib/codes-and-offers";
import CodesAndOffersPage, { config } from "../codes-and-offers/page";

// T092: the "Codes and offers" page (Adel, 23 Dec 2026, pick A): coupon codes and free-delivery
// offers as two lists on one page, their forms in a side panel. The backend's routes are played by
// a stand-in that keeps what it was sent.
const CODES = "/admin/coupon-codes";
const OFFERS = "/admin/delivery-offers";

const SHOWROOM10: CodeRow = {
  id: "promo_showroom10",
  code: "SHOWROOM10",
  kind: "percent",
  value: 10,
  endsOn: "2027-01-31",
  minOrder: null,
  limit: null,
  used: 14,
  status: "active",
};
const ONCE: CodeRow = {
  ...SHOWROOM10,
  id: "promo_once",
  code: "ONCE",
  kind: "amount",
  value: 500,
  endsOn: null,
  minOrder: 50_000,
  limit: 1,
  used: 1,
  status: "used_up",
};
const TEXTILES: OfferRow = {
  id: "promo_textiles",
  name: "Textiles from 5,000",
  code: null,
  minOrder: 5_000,
  governorates: [],
  startsOn: null,
  endsOn: null,
  categoryIds: ["pcat_textiles"],
  collectionIds: [],
  groupsDeleted: false,
  used: 9,
  status: "active",
};

function backend(codes: CodeRow[], offers: OfferRow[]) {
  const state = { codes, offers };
  const server = fakeBackend(({ method, path, body }) => {
    if (method === "GET" && path === CODES) return { status: 200, body: { codes: state.codes } };
    if (method === "GET" && path === OFFERS) return { status: 200, body: { offers: state.offers } };
    if (method === "GET" && path === "/admin/product-categories") {
      return {
        status: 200,
        body: {
          product_categories: [
            { id: "pcat_textiles", name: "Textiles" },
            { id: "pcat_mattresses", name: "Mattresses" },
          ],
        },
      };
    }
    if (method === "GET" && path === "/admin/collections") {
      return { status: 200, body: { collections: [{ id: "pcol_nile", title: "Nile" }] } };
    }
    if (method === "GET" && path === "/admin/delivery-fees") {
      return {
        status: 200,
        body: { fees: [{ code: "eg-gz", nameEn: "Giza", nameAr: "الجيزة", fee: 0 }] },
      };
    }
    if (path.startsWith(CODES)) {
      const id = path.slice(CODES.length + 1).replace("/end", "");
      if (method === "DELETE") {
        state.codes = state.codes.filter((code) => code.id !== id);
      } else if (path.endsWith("/end")) {
        state.codes = state.codes.map((c) => (c.id === id ? { ...c, status: "ended" } : c));
      } else if (id === "") {
        state.codes = [
          { ...SHOWROOM10, id: "promo_new", used: 0, ...(body as object) },
          ...state.codes,
        ];
      } else {
        state.codes = state.codes.map((c) => (c.id === id ? { ...c, ...(body as object) } : c));
      }
      return { status: 200, body: {} };
    }
    if (path.startsWith(OFFERS)) {
      const id = path.slice(OFFERS.length + 1).replace("/end", "");
      if (method === "DELETE") state.offers = state.offers.filter((offer) => offer.id !== id);
      else if (id === "") {
        state.offers = [
          { ...TEXTILES, id: "promo_new", used: 0, ...(body as object) },
          ...state.offers,
        ];
      }
      return { status: 200, body: {} };
    }
    return undefined;
  });
  return { ...server, state };
}

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <CodesAndOffersPage />
    </>,
  );
  await screen.findByText("Codes and offers");
  return user;
}
type User = Awaited<ReturnType<typeof open>>;

/** The rows of the list under this heading, their cells as text. */
const rows = (heading: string) => {
  const list = screen
    .getByRole("heading", { name: heading })
    .closest("div.divide-y") as HTMLElement;
  return within(list)
    .queryAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .slice(0, 6)
        .map((cell) => cell.textContent),
    );
};
const menuItem = async (user: User, name: string, item: string) => {
  await user.click(screen.getByRole("button", { name: `Edit, end or delete ${name}` }));
  await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: item }));
};
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const type = async (user: User, name: string, text: string) => {
  await user.clear(field(name));
  await user.type(field(name), text);
};
const press = (user: User, name: string) => user.click(screen.getByRole("button", { name }));
const closed = () =>
  waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });

describe("the Codes and offers page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is in the admin menu as Codes and offers", () => {
    expect(config.label).toBe("Codes and offers");
  });

  it("says it is loading, then lists the codes and the offers, each with its status", async () => {
    globalThis.fetch = backend([SHOWROOM10, ONCE], [TEXTILES]).fetch;
    render(<CodesAndOffersPage />);
    expect(screen.getByText("Loading the codes and offers…")).toBeTruthy();
    await screen.findByText("Codes and offers");
    expect(rows("Coupon codes")).toEqual([
      ["SHOWROOM10", "10%", "31 Jan 2027", "None", "14", "Active"],
      ["ONCE", "EGP 500", "No end", "EGP 50,000", "1 of 1", "Used up"],
    ]);
    expect(rows("Free-delivery offers")).toEqual([
      ["Textiles from 5,000", "None", "From EGP 5,000 · Only Textiles", "Always", "9", "Active"],
    ]);
  });

  it("says when the lists cannot be loaded, and when they are empty", async () => {
    const server = backend([], []);
    server.failing.push(`GET ${OFFERS}`);
    globalThis.fetch = server.fetch;
    const { unmount } = render(<CodesAndOffersPage />);
    await screen.findByText(
      "The codes and offers could not be loaded. Reload the page to try again.",
    );
    unmount();
    await open(backend([], []));
    expect(screen.getByText("No codes yet.")).toBeTruthy();
    expect(screen.getByText("No offers yet.")).toBeTruthy();
  });

  it("creates a code for an amount, and lists it first", async () => {
    const server = backend([SHOWROOM10], []);
    const user = await open(server);
    await press(user, "Create code");
    await screen.findByRole("dialog", { name: "Create coupon code" });
    expect(field("Percentage").max).toBe("100");
    await type(user, "Code", "save500");
    await user.click(screen.getByLabelText("An amount"));
    expect(screen.queryByLabelText("Percentage")).toBeNull();
    await type(user, "Amount, EGP", "500");
    await type(user, "Limit of uses (optional)", "1");
    await type(user, "Ends on (optional)", "2027-03-31");
    await press(user, "Save");
    await screen.findByText("SAVE500 saved");
    await closed();
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: CODES,
        search: "",
        body: {
          code: "save500",
          kind: "amount",
          value: 500,
          endsOn: "2027-03-31",
          minOrder: null,
          limit: 1,
        },
      },
    ]);
    expect(rows("Coupon codes")[0]?.[0]).toBe("save500");
  });

  it("a used code's form locks its code and value, and sends only the rest", async () => {
    const server = backend([SHOWROOM10], []);
    const user = await open(server);
    await menuItem(user, "SHOWROOM10", "Edit");
    await screen.findByRole("dialog", { name: "Edit coupon code: SHOWROOM10" });
    expect(
      screen.getByText(
        "14 orders used this code, so only its end date, minimum and limit can change.",
      ),
    ).toBeTruthy();
    expect([field("Code").disabled, field("Percentage").disabled]).toEqual([true, true]);
    expect(screen.getByText("At least 14, the uses so far.")).toBeTruthy();
    expect(field("Limit of uses (optional)").min).toBe("14");
    await type(user, "Minimum order (optional)", "10000");
    await press(user, "Save");
    await screen.findByText("SHOWROOM10 saved");
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: `${CODES}/promo_showroom10`,
        search: "",
        body: { endsOn: "2027-01-31", minOrder: 10_000, limit: null },
      },
    ]);
  });

  it("keeps the form open with the backend's words when it refuses", async () => {
    const server = backend([], []);
    server.refusal.message = "SHOWROOM10 is already used by another code or offer";
    server.failing.push(`POST ${CODES}`);
    const user = await open(server);
    await press(user, "Create code");
    await type(user, "Code", "SHOWROOM10");
    await type(user, "Percentage", "10");
    await press(user, "Save");
    await screen.findByText("SHOWROOM10 is already used by another code or offer");
    expect(field("Code").value).toBe("SHOWROOM10");
    await press(user, "Cancel");
    await closed();
  });

  it("ends a code now, after asking; an ended code can't be ended again", async () => {
    const server = backend([SHOWROOM10], []);
    const user = await open(server);
    await menuItem(user, "SHOWROOM10", "End now");
    const ask = await screen.findByRole("alertdialog");
    expect(within(ask).getByText("End SHOWROOM10 now?")).toBeTruthy();
    await user.click(within(ask).getByRole("button", { name: "Cancel" }));
    expect(server.changes()).toEqual([]);
    await menuItem(user, "SHOWROOM10", "End now");
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "End now" }),
    );
    await screen.findByText("SHOWROOM10 ended");
    expect(server.changes()).toEqual([
      { method: "POST", path: `${CODES}/promo_showroom10/end`, search: "", body: {} },
    ]);
    expect(rows("Coupon codes")[0]?.[5]).toBe("Ended");
    await user.click(screen.getByRole("button", { name: "Edit, end or delete SHOWROOM10" }));
    const item = within(await screen.findByRole("menu")).getByRole("menuitem", { name: "End now" });
    expect(item.getAttribute("aria-disabled")).toBe("true");
  });

  it("deletes a code after asking", async () => {
    const server = backend([SHOWROOM10], []);
    const user = await open(server);
    await menuItem(user, "SHOWROOM10", "Delete");
    const ask = await screen.findByRole("alertdialog");
    expect(
      within(ask).getByText("Orders already placed keep it. This cannot be undone."),
    ).toBeTruthy();
    await user.click(within(ask).getByRole("button", { name: "Delete" }));
    await screen.findByText("SHOWROOM10 deleted");
    expect(server.changes()).toEqual([
      { method: "DELETE", path: `${CODES}/promo_showroom10`, search: "", body: null },
    ]);
    expect(screen.getByText("No codes yet.")).toBeTruthy();
  });

  it("creates an offer with its conditions ticked", async () => {
    const server = backend([], []);
    const user = await open(server);
    await press(user, "Create offer");
    await screen.findByRole("dialog", { name: "Create free-delivery offer" });
    await type(user, "Name", "Beds from 20,000");
    await type(user, "Minimum order (optional)", "20000");
    await user.click(screen.getByLabelText("Mattresses"));
    await user.click(screen.getByLabelText("Textiles"));
    await user.click(screen.getByLabelText("Textiles"));
    await user.click(screen.getByLabelText("Nile"));
    await user.click(screen.getByLabelText("Giza"));
    await type(user, "Starts on (optional)", "2027-01-01");
    await type(user, "Ends on (optional)", "2027-01-31");
    await press(user, "Save");
    await screen.findByText("Beds from 20,000 saved");
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: OFFERS,
        search: "",
        body: {
          name: "Beds from 20,000",
          code: null,
          minOrder: 20_000,
          categoryIds: ["pcat_mattresses"],
          collectionIds: ["pcol_nile"],
          governorates: ["eg-gz"],
          startsOn: "2027-01-01",
          endsOn: "2027-01-31",
        },
      },
    ]);
    expect(rows("Free-delivery offers")[0]).toEqual([
      "Beds from 20,000",
      "None",
      "From EGP 20,000 · Only Mattresses, Nile · Giza",
      "1 Jan 2027 to 31 Jan 2027",
      "0",
      "Active",
    ]);
  });

  it("edits, ends and deletes an offer", async () => {
    const server = backend([], [TEXTILES]);
    const user = await open(server);
    await menuItem(user, "Textiles from 5,000", "Edit");
    await screen.findByRole("dialog", { name: "Edit offer: Textiles from 5,000" });
    await user.keyboard("{Escape}");
    await closed();
    await menuItem(user, "Textiles from 5,000", "Edit");
    await screen.findByRole("dialog", { name: "Edit offer: Textiles from 5,000" });
    expect(screen.getByLabelText<HTMLButtonElement>("Textiles").getAttribute("data-state")).toBe(
      "checked",
    );
    await type(user, "Code (optional)", "TEXTILES");
    await press(user, "Save");
    await screen.findByText("Textiles from 5,000 saved");
    await closed();
    await menuItem(user, "Textiles from 5,000", "End now");
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "End now" }),
    );
    await screen.findByText("Textiles from 5,000 ended");
    await menuItem(user, "Textiles from 5,000", "Delete");
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
    );
    await screen.findByText("Textiles from 5,000 deleted");
    expect(server.changes().map(({ method, path }) => `${method} ${path}`)).toEqual([
      `POST ${OFFERS}/promo_textiles`,
      `POST ${OFFERS}/promo_textiles/end`,
      `DELETE ${OFFERS}/promo_textiles`,
    ]);
    expect(server.changes()[0]?.body).toMatchObject({ code: "TEXTILES", minOrder: 5_000 });
  });
});
