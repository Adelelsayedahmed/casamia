import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testAddress } from "@/test/account";
import { renderIn } from "@/test/intl";
import { Addresses } from "./Addresses";

// T110, FR-035; docs/homepage-design.md "Accounts and the wishlist", question 3 A: cards, the
// default first and marked; "Edit" and "Add an address" open the fields in place, checked as
// checkout checks them; "Delete" asks first; another card can be made the default.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const governorates = [
  { code: "eg-alx", name: "Alexandria" },
  { code: "eg-gz", name: "Giza" },
];
const giza = testAddress({
  id: "cuaddr_gz",
  isDefault: false,
  mobile: "+971501234567",
  governorate: "eg-gz",
  city: "Mohandessin",
  street: "Shehab Street",
  building: "22",
  floor: "",
  apartment: "",
  landmark: "Near the mosque",
});
const show = (start = [testAddress(), giza]) =>
  renderIn("en", <Addresses start={start} governorates={governorates} />);
const cards = () => screen.getAllByRole("listitem");
const call = (n = 0) => fetchMock.mock.calls[n] as [string, RequestInit];
const sent = (n = 0) => JSON.parse(call(n)[1].body as string) as unknown;
const title = () => screen.getByRole("heading", { level: 2, name: "Your addresses" });

describe("Addresses", () => {
  it("shows each address on a card, the default marked, the last a way to add one", () => {
    show();
    expect(cards().map((card) => card.querySelector("p")?.innerHTML)).toEqual([
      "Mona Hassan<br>\u2066+20 10 1234 5678\u2069<br>Fawzy Moaz Street, building 12, floor 4, apartment 8<br>Smouha, Alexandria",
      "Mona Hassan<br>\u2066+971 501234567\u2069<br>Shehab Street, building 22<br>Mohandessin, Giza<br>Near the mosque",
      undefined,
    ]);
    expect(within(cards()[0] as HTMLElement).getByText("Default")).toBeTruthy();
    expect(
      within(cards()[0] as HTMLElement).queryByRole("button", { name: "Make default" }),
    ).toBeNull();
    expect(
      within(cards()[1] as HTMLElement).getByRole("button", { name: "Make default" }),
    ).toBeTruthy();
  });

  it("edits one in place, its fields filled in, and shows the list the shop answers", async () => {
    fetchMock.mockImplementation(() => reply(200, [testAddress(), { ...giza, city: "Dokki" }]));
    show();
    await userEvent.click(within(cards()[1] as HTMLElement).getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("heading", { level: 3, name: "Edit address" })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Mobile").value).toBe("501234567");
    expect(screen.getByLabelText<HTMLSelectElement>("Governorate").value).toBe("eg-gz");
    expect(screen.getByLabelText<HTMLInputElement>("Use as my default address").checked).toBe(
      false,
    );
    await userEvent.clear(screen.getByLabelText("City or area"));
    await userEvent.type(screen.getByLabelText("City or area"), "Dokki");
    await userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(call()[0]).toBe("/api/account/addresses/cuaddr_gz?locale=en");
    expect(call()[1].method).toBe("PATCH");
    expect(sent()).toEqual({
      name: "Mona Hassan",
      mobile: "+971501234567",
      governorate: "eg-gz",
      city: "Dokki",
      street: "Shehab Street",
      building: "22",
      floor: "",
      apartment: "",
      landmark: "Near the mosque",
      isDefault: false,
    });
    expect(screen.queryByRole("heading", { name: "Edit address" })).toBeNull();
    expect(screen.getByText(/Dokki, Giza/)).toBeTruthy();
    expect(document.activeElement).toBe(title());
  });

  it("adds the first address as the default, with the fields checked first", async () => {
    fetchMock.mockImplementation(() => reply(200, [testAddress()]));
    show([]);
    expect(
      screen.getByText("No saved addresses yet. Addresses you save at checkout appear here."),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "+ Add an address" }));
    expect(screen.getByRole("heading", { level: 3, name: "New address" })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Use as my default address").checked).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(screen.getByText("Please enter your full name.")).toBeTruthy();
    expect(screen.getByText("Please choose your governorate.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Full name"));
    expect(fetchMock).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Full name"), "Mona Hassan");
    await userEvent.type(screen.getByLabelText("Mobile"), "010 1234 5678");
    await userEvent.selectOptions(screen.getByLabelText("Governorate"), "eg-alx");
    await userEvent.type(screen.getByLabelText("City or area"), "Smouha");
    await userEvent.type(screen.getByLabelText("Street"), "Fawzy Moaz Street");
    await userEvent.type(screen.getByLabelText("Building"), "12");
    await userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(call()[0]).toBe("/api/account/addresses?locale=en");
    expect(call()[1].method).toBe("POST");
    expect(sent()).toMatchObject({ mobile: "+201012345678", isDefault: true });
    expect(cards()).toHaveLength(2);
  });

  it.each([
    ["AE", "5012"],
    ["SA", "512345"],
  ])("refuses a %s number of a length its country doesn't use: %s", async (region, typed) => {
    show();
    await userEvent.click(within(cards()[1] as HTMLElement).getByRole("button", { name: "Edit" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Country code" }), region);
    await userEvent.clear(screen.getByLabelText("Mobile"));
    await userEvent.type(screen.getByLabelText("Mobile"), typed);
    await userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(await screen.findByText("Please enter a valid mobile number.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the fields the shop refuses, and a try again", async () => {
    fetchMock.mockImplementationOnce(() => reply(400, { error: "details", fields: ["building"] }));
    show();
    await userEvent.click(within(cards()[0] as HTMLElement).getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(screen.getByText("Please enter the building.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Building"));
    fetchMock.mockImplementationOnce(() => reply(400, { error: "details" }));
    await userEvent.click(screen.getByRole("button", { name: "Save address" }));
    const form = within(screen.getByRole("form", { name: "Edit address" }));
    expect(form.getByRole("alert").textContent).toBe("We couldn't save that. Please try again.");
  });

  it("shows saving while the shop answers", async () => {
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockImplementation(() => pending.promise);
    show();
    await userEvent.click(within(cards()[0] as HTMLElement).getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Saving…" }).disabled).toBe(true);
    pending.resolve(Response.json([testAddress()]));
    expect(await screen.findByRole("button", { name: "+ Add an address" })).toBeTruthy();
  });

  it("closes the fields with Cancel, sending nothing", async () => {
    show();
    await userEvent.click(screen.getByRole("button", { name: "+ Add an address" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("heading", { name: "New address" })).toBeNull();
    expect(document.activeElement).toBe(title());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks before deleting, keeps it on Keep it, and deletes on Delete", async () => {
    fetchMock.mockImplementation(() => reply(200, [testAddress()]));
    show();
    const second = () => within(cards()[1] as HTMLElement);
    await userEvent.click(second().getByRole("button", { name: "Delete" }));
    expect(second().getByText("Delete this address?")).toBeTruthy();
    await userEvent.click(second().getByRole("button", { name: "Keep it" }));
    expect(second().queryByText("Delete this address?")).toBeNull();
    await userEvent.click(second().getByRole("button", { name: "Delete" }));
    await userEvent.click(second().getByRole("button", { name: "Delete" }));
    expect(call()[0]).toBe("/api/account/addresses/cuaddr_gz?locale=en");
    expect(call()[1].method).toBe("DELETE");
    expect(cards()).toHaveLength(2);
  });

  it("makes another the default, and says when it couldn't", async () => {
    fetchMock.mockImplementationOnce(() => reply(503, { error: "try_again" }));
    show();
    await userEvent.click(screen.getByRole("button", { name: "Make default" }));
    expect(sent()).toMatchObject({ governorate: "eg-gz", isDefault: true });
    expect(call()[1].method).toBe("PATCH");
    expect(screen.getByRole("alert").textContent).toBe("We couldn't save that. Please try again.");
    fetchMock.mockImplementationOnce(() =>
      reply(200, [
        { ...giza, isDefault: true },
        { ...testAddress(), isDefault: false },
      ]),
    );
    await userEvent.click(screen.getByRole("button", { name: "Make default" }));
    expect(screen.getByRole("alert").textContent).toBe("");
    expect(within(cards()[0] as HTMLElement).getByText("Default")).toBeTruthy();
  });

  it("shows a governorate it doesn't know by its code, in Arabic", () => {
    renderIn(
      "ar",
      <Addresses start={[testAddress({ governorate: "eg-xx" })]} governorates={governorates} />,
    );
    expect(cards()[0]?.querySelector("p")?.textContent).toContain("Smouha، eg-xx");
  });
});
