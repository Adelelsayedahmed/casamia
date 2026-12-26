import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { bookingRoutes } from "@/test/booking";
import { messages, renderIn } from "@/test/intl";
import { BookButton, BookingProvider } from "./BookingProvider";

// Adel, 12 Dec 2026: the other countries' codes are loaded on demand, when the visitor picks
// "Other countries". When they cannot be loaded (the visitor went offline, say), the drawer keeps
// its short list and the entry, to try again, and a number typed with 00 and its code is still taken.
// The countries' lengths come from the same library: without it, a number from outside Egypt passes
// on its overall length alone, and the field takes digits up to the E.164 limit. The library
// stands in here only to fail.
const asked = vi.hoisted(() => ({ times: 0, lengths: 0 }));
vi.mock("libphonenumber-js/min", () => ({
  getCountries: () => {
    asked.times += 1;
    throw new Error("The country codes could not be loaded");
  },
  getCountryCallingCode: () => "",
  validatePhoneNumberLength: () => {
    asked.lengths += 1;
    throw new Error("The countries' lengths could not be loaded");
  },
}));

it("keeps the short list and Other countries, and takes a number typed with 00 and its code, when the others cannot load", async () => {
  // The shop itself is there: only the library is not.
  vi.stubGlobal("fetch", bookingRoutes().fetch);
  const user = userEvent.setup();
  const m = messages.en.booking;
  renderIn(
    "en",
    <BookingProvider>
      <BookButton />
    </BookingProvider>,
  );
  await user.click(screen.getByRole("button", { name: m.open }));
  const dialog = screen.getByRole("dialog", { name: m.title });
  await within(dialog).findByRole("group", { name: m.time });
  const list = within(dialog).getByRole<HTMLSelectElement>("combobox", { name: m.country });
  // Nothing is asked for until the visitor picks "Other countries".
  expect(asked.times).toBe(0);

  for (const attempt of [1, 2]) {
    await user.selectOptions(list, m.otherCountries);
    await waitFor(() => {
      expect(asked.times).toBe(attempt);
    });
    expect(list.options).toHaveLength(16);
    expect(list.options.item(15)?.textContent).toBe(m.otherCountries);
    expect(within(list).queryByRole("group")).toBeNull();
    expect(list.value).toBe("EG");
  }

  // Kuwait (+965), whose longest number cannot be asked for: 12 digits, the E.164 limit.
  const mobile = within(dialog).getByLabelText<HTMLInputElement>(m.mobile);
  await user.selectOptions(list, "KW");
  await waitFor(() => {
    expect(asked.lengths).toBe(1);
  });
  await user.type(mobile, "5123456789999999");
  expect(mobile.value).toBe("512345678999");
  await user.clear(mobile);
  await user.selectOptions(list, "EG");

  await user.type(within(dialog).getByLabelText(m.name), "Nour Hassan");
  await user.type(within(dialog).getByLabelText(m.mobile), "0090 532 123 4567");
  await user.click(within(dialog).getByRole("button", { name: m.submit }));
  const thanks = await screen.findByRole("dialog", { name: "Thank you, Nour." });
  expect(within(thanks).getByText("+905321234567")).toBeTruthy();
  expect(asked.lengths).toBe(2);
  vi.unstubAllGlobals();
});
