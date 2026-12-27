import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { bookingRoutes, daysWith } from "@/test/booking";
import { messages, renderIn } from "@/test/intl";
import { BookButton, BookingProvider } from "./BookingProvider";

// T123, FR-033, FR-034, data-model.md Consultation request: every "Book a free consultation"
// button opens the drawer; focus stays inside it; Escape, the dimmed background and Close close
// it. A name and a valid mobile are required (an Egyptian one, or one from another country through
// the country code list: Adel, 12 Dec 2026), an email is optional but checked, with
// messages in the visitor's language. The thank-you repeats the first name, place, day, time and
// mobile.
//
// Feature 005 T071 (FR-022, FR-026, research R7): the days and times are the backend's, here those
// of Thursday 10 December 2026: the days offered start on Friday 11 (Fridays included since Adel,
// 13 Dec 2026), and the second, Saturday 12, is picked to start with. Times read with am and pm
// ("3 pm"), and keep their value ("15:00"). The request is sent, and the thank-you shows only once it
// is kept; a full time is not offered; one taken meanwhile, or a request that didn't go through, keeps
// everything typed. Since the review of 26 Dec 2026: the times are said to be Egypt's, a request pressed
// before the times came shows that they are on their way, and the drawer stays open while it is sent.
let shop: ReturnType<typeof bookingRoutes>;
const WHATSAPP = "201234567890";

function renderBooking(locale: Locale = "en", whatsApp = WHATSAPP) {
  renderIn(
    locale,
    <BookingProvider whatsApp={whatsApp}>
      <BookButton />
      <BookButton place="home" />
    </BookingProvider>,
  );
  return messages[locale].booking;
}

async function openDrawer(locale: Locale = "en", which = 0) {
  const user = userEvent.setup();
  const m = renderBooking(locale);
  await user.click(nth(screen.getAllByRole("button", { name: m.open }), which));
  const dialog = screen.getByRole("dialog", { name: m.title });
  await within(dialog).findByRole("group", { name: m.time });
  return { user, m, dialog };
}

/** The item at a place in a list, which the test expects to be there. */
function nth<T>(list: T[], index: number): T {
  const item = list.at(index);
  if (item === undefined) throw new Error(`Nothing at ${String(index)}`);
  return item;
}

const field = (dialog: HTMLElement, label: string) => within(dialog).getByLabelText(label);
/** The message shown under a field (aria-describedby). */
const errorOf = (input: HTMLElement) =>
  document.getElementById(input.getAttribute("aria-describedby") ?? "")?.textContent;
const radio = (dialog: HTMLElement, name: string) =>
  within(dialog).getByRole<HTMLInputElement>("radio", { name });

describe("BookingDrawer", () => {
  beforeEach(() => {
    shop = bookingRoutes();
    vi.stubGlobal("fetch", shop.fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens from every Book a free consultation button, at the place the button gives", async () => {
    const { user, m, dialog } = await openDrawer("en", 0);
    expect(radio(dialog, m.places.showroom).checked).toBe(true);
    await user.click(within(dialog).getByRole("button", { name: m.close }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(nth(screen.getAllByRole("button", { name: m.open }), 1));
    const again = screen.getByRole("dialog", { name: m.title });
    expect(radio(again, m.places.home).checked).toBe(true);
    expect(again.getAttribute("aria-modal")).toBe("true");
  });

  it("keeps focus inside while open, and gives it back to the button on close", async () => {
    const { user, m, dialog } = await openDrawer();
    const close = within(dialog).getByRole("button", { name: m.close });
    const submit = within(dialog).getByRole("button", { name: m.submit });
    expect(document.activeElement).toBe(close);
    submit.focus();
    await user.tab();
    expect(document.activeElement).toBe(close);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(submit);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getAllByRole("button", { name: m.open })[0]);
  });

  it("closes on Escape after a click on its text, not on a control", async () => {
    const { user, m, dialog } = await openDrawer();
    await user.click(within(dialog).getByRole("heading", { name: m.title }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getAllByRole("button", { name: m.open })[0]);
  });

  it("closes on the dimmed background", async () => {
    const { user } = await openDrawer();
    await user.click(nth([...document.querySelectorAll<HTMLElement>("[data-backdrop]")], 0));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the page behind it still while open", async () => {
    const { user, m, dialog } = await openDrawer();
    expect(document.body.style.overflow).toBe("hidden");
    await user.click(within(dialog).getByRole("button", { name: m.close }));
    expect(document.body.style.overflow).toBe("");
  });

  it("offers the three places, the three plans, 14 days with Fridays and five times", async () => {
    const { m, dialog } = await openDrawer();
    const group = (legend: string) => within(dialog).getByRole("group", { name: legend });
    expect(
      within(group(m.where))
        .getAllByRole("radio")
        .map((r) => r.closest("label")?.textContent),
    ).toEqual([m.places.showroom, m.places.home, m.places.video]);
    expect(within(group(m.what)).getAllByRole("radio")).toHaveLength(3);
    const days = within(group(m.day)).getAllByRole("radio");
    expect(days).toHaveLength(14);
    expect(days[0]?.getAttribute("aria-label")).toBe("Friday 11 December");
    expect(days.map((d) => d.getAttribute("aria-label"))).toContain("Friday 18 December");
    expect(days.at(-1)?.getAttribute("aria-label")).toBe("Thursday 24 December");
    const times = within(group(m.time)).getAllByRole("radio");
    expect(times.map((r) => r.getAttribute("value"))).toEqual([
      "11:00",
      "13:00",
      "15:00",
      "17:00",
      "19:00",
    ]);
    expect(times.map((r) => r.closest("label")?.textContent)).toEqual([
      "11 am",
      "1 pm",
      "3 pm",
      "5 pm",
      "7 pm",
    ]);
  });

  it("starts with one piece, the second day and 3 pm picked, so only a name and mobile are needed", async () => {
    const { m, dialog } = await openDrawer();
    expect(radio(dialog, m.plans.piece).checked).toBe(true);
    expect(radio(dialog, "Saturday 12 December").checked).toBe(true);
    expect(radio(dialog, "3 pm").checked).toBe(true);
  });

  it.each(["en", "ar"] as const)(
    "asks for a name and a mobile, in the visitor's language (%s)",
    async (locale) => {
      const { user, m, dialog } = await openDrawer(locale);
      await user.click(within(dialog).getByRole("button", { name: m.submit }));
      const name = field(dialog, m.name);
      const mobile = field(dialog, m.mobile);
      expect(name.getAttribute("aria-invalid")).toBe("true");
      expect(mobile.getAttribute("aria-invalid")).toBe("true");
      expect(errorOf(name)).toBe(m.errors.name);
      expect(errorOf(mobile)).toBe(m.errors.mobileEmpty);
      expect(document.activeElement).toBe(name);
      expect(within(dialog).queryByRole("heading", { name: /Nour/ })).toBeNull();
    },
  );

  it.each(["en", "ar"] as const)(
    "explains a wrong mobile, and puts focus on it (%s)",
    async (locale) => {
      const { user, m, dialog } = await openDrawer(locale);
      await user.type(field(dialog, m.name), "Nour Hassan");
      await user.type(field(dialog, m.mobile), "13 1234 5678");
      await user.click(within(dialog).getByRole("button", { name: m.submit }));
      const mobile = field(dialog, m.mobile);
      expect(field(dialog, m.name).getAttribute("aria-invalid")).toBe("false");
      expect(errorOf(mobile)).toBe(m.errors.mobile);
      expect(document.activeElement).toBe(mobile);
    },
  );

  it.each(["en", "ar"] as const)(
    "accepts no email, but explains a wrong one (%s)",
    async (locale) => {
      const { user, m, dialog } = await openDrawer(locale);
      await user.type(field(dialog, m.name), "Nour Hassan");
      await user.type(field(dialog, m.mobile), "010 1234 5678");
      const email = field(dialog, m.email);
      await user.type(email, "nour@example");
      await user.click(within(dialog).getByRole("button", { name: m.submit }));
      expect(errorOf(email)).toBe(m.errors.email);
      expect(document.activeElement).toBe(email);

      await user.clear(email);
      await user.click(within(dialog).getByRole("button", { name: m.submit }));
      expect(
        await screen.findByRole("dialog", { name: m.thanks.replace("{name}", "Nour") }),
      ).toBeTruthy();
    },
  );

  it("sends the request, then thanks the visitor with their first name, place, day, time and mobile", async () => {
    const { user, m, dialog } = await openDrawer();
    await user.click(radio(dialog, m.places.home));
    await user.click(radio(dialog, m.plans.room));
    await user.click(radio(dialog, "Monday 14 December"));
    await user.click(radio(dialog, "5 pm"));
    await user.type(field(dialog, m.name), "  Nour Hassan ");
    await user.type(field(dialog, m.mobile), "010 1234 5678");
    await user.type(field(dialog, m.email), "nour@example.com");
    // Pasted from Word, with the character it uses for a line break, which the backend refuses.
    await user.click(field(dialog, m.note));
    await user.paste("A sofa for\u000b a long wall");
    await user.click(within(dialog).getByRole("button", { name: m.submit }));

    const thanks = await screen.findByRole("dialog", { name: "Thank you, Nour." });
    const heading = within(thanks).getByRole("heading", { name: "Thank you, Nour." });
    expect(document.activeElement).toBe(heading);
    expect(within(thanks).getByText(/^Your consultation/).textContent).toBe(
      "Your consultation in your home on Monday 14 December at 5 pm is with our designer. We will call you on +20 10 1234 5678 to confirm.",
    );
    expect(within(thanks).getByText("+20 10 1234 5678").getAttribute("dir")).toBe("ltr");
    expect(shop.sent()).toEqual([
      {
        path: "/api/booking?locale=en",
        body: {
          place: "home",
          plan: "room",
          day: "2026-12-14",
          time: "17:00",
          name: "Nour Hassan",
          mobile: "+201012345678",
          email: "nour@example.com",
          note: "A sofa for a long wall",
        },
      },
    ]);

    // The thank-you's own Close, under the text (the top one closes too).
    await user.click(nth(within(thanks).getAllByRole("button", { name: m.close }), -1));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("thanks in Arabic, with the number kept left to right", async () => {
    const { user, m, dialog } = await openDrawer("ar");
    await user.click(radio(dialog, m.places.video));
    await user.type(field(dialog, m.name), "نور حسن");
    await user.type(field(dialog, m.mobile), "٠١٠١٢٣٤٥٦٧٨");
    await user.click(within(dialog).getByRole("button", { name: m.submit }));
    const thanks = await screen.findByRole("dialog", { name: "شكرًا، نور." });
    const text = within(thanks).getByText("+20 10 1234 5678").closest("p");
    expect(text?.textContent).toBe(
      "موعد استشارتك بمكالمة فيديو يوم السبت 12 ديسمبر الساعة 3 مساءً مع أحد مصممينا. سنتصل بك على +20 10 1234 5678 للتأكيد.",
    );
  });

  // Adel, 12 Dec 2026: the mobile takes numbers from outside Egypt, through a country code list:
  // Egypt and a short list, then "Other countries", which loads every other country on demand.
  describe("the mobile's country code", () => {
    type User = ReturnType<typeof userEvent.setup>;
    const codes = (dialog: HTMLElement, name: string) =>
      within(dialog).getByRole<HTMLSelectElement>("combobox", { name });
    const texts = (list: HTMLSelectElement) =>
      [...list.options].map((option) => option.textContent);
    /** Picks "Other countries" and waits until they are in the list. */
    const loadOthers = async (user: User, dialog: HTMLElement, locale: Locale = "en") => {
      const m = messages[locale].booking;
      const list = codes(dialog, m.country);
      await user.selectOptions(list, m.otherCountries);
      await waitFor(() => {
        expect(list.options.length).toBeGreaterThan(200);
      });
      return list;
    };
    const book = async (dialog: HTMLElement, user: User) => {
      const m = messages.en.booking;
      await user.type(field(dialog, m.name), "Nour Hassan");
      await user.click(within(dialog).getByRole("button", { name: m.submit }));
    };

    // Opening a list from code: the test page has no such list, so a stand-in records the call.
    const showPicker = vi.fn();
    beforeEach(() => {
      showPicker.mockReset();
      Object.defineProperty(HTMLSelectElement.prototype, "showPicker", {
        configurable: true,
        writable: true,
        value: showPicker,
      });
    });

    it.each([
      ["en", "Egypt", "Saudi Arabia"],
      ["ar", "مصر", "المملكة العربية السعودية"],
    ] as const)(
      "lists Egypt first and picked, the short list, then Other countries, not loaded yet (%s)",
      async (locale, egypt, saudi) => {
        const { m, dialog } = await openDrawer(locale);
        const list = codes(dialog, m.country);
        const options = texts(list);
        expect(list.value).toBe("EG");
        // The code is kept left to right inside an Arabic name (Unicode isolates).
        expect(options.slice(0, 2)).toEqual([
          `${egypt} \u2066+20\u2069`,
          `${saudi} \u2066+966\u2069`,
        ]);
        expect(options).toHaveLength(16);
        expect(options.at(-1)).toBe(m.otherCountries);
        expect(within(list).queryByRole("group")).toBeNull();
        // Every country is named in words, never by its two-letter code.
        expect(options.filter((text) => /^[A-Z]{2} /.test(text))).toEqual([]);
        expect(within(dialog).getByText("+20").getAttribute("aria-hidden")).toBe("true");
        expect(showPicker).not.toHaveBeenCalled();
      },
    );

    it.each([
      ["en", "Saudi Arabia", "Türkiye"],
      ["ar", "المملكة العربية السعودية", "تركيا"],
    ] as const)(
      "loads every other country when Other countries is picked, and opens the list again (%s)",
      async (locale, saudi, turkey) => {
        const { user, m, dialog } = await openDrawer(locale);
        await user.selectOptions(codes(dialog, m.country), "AE");
        const list = await loadOthers(user, dialog, locale);

        // The country picked before stays until the visitor picks another.
        expect(list.value).toBe("AE");
        expect(within(dialog).getByText("+971")).toBeTruthy();
        // The other countries sit under "Other countries", in the alphabet of the page's
        // language; the entry that loaded them is gone.
        const group = within(list).getByRole("group", { name: m.otherCountries });
        const others = within(group)
          .getAllByRole("option")
          .map((option) => option.textContent);
        expect(others).toHaveLength(list.options.length - 15);
        expect(others).toContain(`${turkey} \u2066+90\u2069`);
        expect(others).not.toContain(`${saudi} \u2066+966\u2069`);
        expect(others).toEqual([...others].sort((a, b) => a.localeCompare(b, locale)));
        expect(texts(list)).not.toContain(m.otherCountries);
        expect(texts(list).filter((text) => /^[A-Z]{2} /.test(text))).toEqual([]);
        expect(showPicker).toHaveBeenCalledTimes(1);
      },
    );

    it("leaves the list for the visitor to open where the browser cannot open it", async () => {
      showPicker.mockImplementation(() => {
        throw new DOMException("showPicker() needs a user gesture", "NotAllowedError");
      });
      const { user, m, dialog } = await openDrawer();
      const list = await loadOthers(user, dialog);
      await user.selectOptions(list, "TR");
      expect(within(dialog).getByText("+90")).toBeTruthy();
      expect(codes(dialog, m.country).value).toBe("TR");
    });

    it("books with a number from a country in the short list", async () => {
      const { user, m, dialog } = await openDrawer();
      await user.selectOptions(codes(dialog, m.country), "SA");
      await user.type(field(dialog, m.mobile), "051 234 5678");
      await book(dialog, user);
      const thanks = await screen.findByRole("dialog", { name: "Thank you, Nour." });
      expect(within(thanks).getByText("+966 512345678").getAttribute("dir")).toBe("ltr");
    });

    it("books with a number from one of the other countries", async () => {
      const { user, m, dialog } = await openDrawer();
      await user.selectOptions(await loadOthers(user, dialog), "TR");
      await user.type(field(dialog, m.mobile), "0532 123 4567");
      await book(dialog, user);
      const thanks = await screen.findByRole("dialog", { name: "Thank you, Nour." });
      expect(within(thanks).getByText("+90 5321234567")).toBeTruthy();
    });

    it("books with a number typed with 00 and its own country code, whatever is picked", async () => {
      const { user, m, dialog } = await openDrawer();
      await user.type(field(dialog, m.mobile), "0044 7700 900123");
      await book(dialog, user);
      const thanks = await screen.findByRole("dialog", { name: "Thank you, Nour." });
      expect(within(thanks).getByText("+44 7700900123")).toBeTruthy();
    });

    it.each(["en", "ar"] as const)(
      "explains a wrong or missing number the same way for every country (%s)",
      async (locale) => {
        const { user, m, dialog } = await openDrawer(locale);
        await user.type(field(dialog, m.name), "Nour Hassan");
        await user.selectOptions(codes(dialog, m.country), "SA");
        await user.type(field(dialog, m.mobile), "1234");
        await user.click(within(dialog).getByRole("button", { name: m.submit }));
        const mobile = field(dialog, m.mobile);
        expect(errorOf(mobile)).toBe(m.errors.mobile);
        expect(document.activeElement).toBe(mobile);

        await user.clear(mobile);
        await user.click(within(dialog).getByRole("button", { name: m.submit }));
        expect(errorOf(mobile)).toBe(m.errors.mobileEmpty);
      },
    );

    // A number that is too long cannot be typed: the field stops at the country's longest number
    // ("the mobile field", below).
    it.each([
      ["SA", "51234", "too short for Saudi Arabia"],
      ["US", "202555012", "too short for the USA"],
    ])(
      "refuses a number of a length its country does not use (%s %s: %s)",
      async (region, number) => {
        const { user, m, dialog } = await openDrawer();
        await user.type(field(dialog, m.name), "Nour Hassan");
        await user.selectOptions(codes(dialog, m.country), region);
        const mobile = field(dialog, m.mobile);
        await user.type(mobile, number);
        await user.click(within(dialog).getByRole("button", { name: m.submit }));
        await waitFor(() => {
          expect(errorOf(mobile)).toBe(m.errors.mobile);
        });
        expect(document.activeElement).toBe(mobile);
        expect(screen.queryByRole("dialog", { name: "Thank you, Nour." })).toBeNull();
      },
    );
  });

  // Adel, 12 Dec 2026: the mobile field keeps digits only.
  describe("the mobile field", () => {
    const mobileField = (dialog: HTMLElement, label: string) =>
      within(dialog).getByLabelText<HTMLInputElement>(label);

    it("drops letters, symbols, spaces and a + as they are typed, and asks for the number keypad", async () => {
      const { user, m, dialog } = await openDrawer();
      const mobile = mobileField(dialog, m.mobile);
      await user.type(mobile, "+01a0 12-34x");
      expect(mobile.value).toBe("0101234");
      expect(mobile.getAttribute("inputmode")).toBe("numeric");
    });

    it("writes Arabic digits as Western ones as they are typed", async () => {
      const { user, m, dialog } = await openDrawer("ar");
      const mobile = mobileField(dialog, m.mobile);
      await user.type(mobile, "٠١٠١٢٣٤٥٦٧٨");
      expect(mobile.value).toBe("01012345678");
    });

    it("keeps the caret in place when a wrong character is typed inside the number", async () => {
      const { user, m, dialog } = await openDrawer();
      const mobile = mobileField(dialog, m.mobile);
      await user.type(mobile, "0101234");
      await user.type(mobile, "x", { initialSelectionStart: 3, initialSelectionEnd: 3 });
      expect(mobile.value).toBe("0101234");
      expect(mobile.selectionStart).toBe(3);
      await user.keyboard("9");
      expect(mobile.value).toBe("01091234");
    });

    it("takes no more digits than an Egyptian mobile has, typed or pasted", async () => {
      const { user, m, dialog } = await openDrawer();
      const mobile = mobileField(dialog, m.mobile);
      await user.type(mobile, "010123456789122111");
      expect(mobile.value).toBe("01012345678");
      // Not inside the number either: the digit is refused and the caret stays.
      await user.type(mobile, "9", { initialSelectionStart: 3, initialSelectionEnd: 3 });
      expect(mobile.value).toBe("01012345678");
      expect(mobile.selectionStart).toBe(3);

      await user.clear(mobile);
      await user.type(mobile, "10123456789");
      expect(mobile.value).toBe("1012345678");
      await user.clear(mobile);
      await user.click(mobile);
      await user.paste("+20 10 1234 5678 9999");
      expect(mobile.value).toBe("1012345678");
    });

    it("takes no more digits than the longest number of the country picked", async () => {
      const { user, m, dialog } = await openDrawer();
      await user.selectOptions(within(dialog).getByRole("combobox", { name: m.country }), "KW");
      // Kuwait's numbers have 8 digits; the length is asked for when the country is picked.
      const mobile = mobileField(dialog, m.mobile);
      await waitFor(async () => {
        await user.clear(mobile);
        await user.type(mobile, "512345678999");
        expect(mobile.value).toBe("51234567");
      });
      await user.clear(mobile);
      await user.type(mobile, "0512345678999");
      expect(mobile.value).toBe("051234567");
    });

    it("drops the code picked from a pasted number, so it is not counted twice", async () => {
      const { user, m, dialog } = await openDrawer();
      await user.selectOptions(within(dialog).getByRole("combobox", { name: m.country }), "SA");
      const mobile = mobileField(dialog, m.mobile);
      await user.click(mobile);
      await user.paste("+966 51 234 5678");
      expect(mobile.value).toBe("512345678");
      await user.type(field(dialog, m.name), "Nour Hassan");
      await user.click(within(dialog).getByRole("button", { name: m.submit }));
      const thanks = await screen.findByRole("dialog", { name: "Thank you, Nour." });
      expect(within(thanks).getByText("+966 512345678")).toBeTruthy();
    });
  });

  it("opens again on its form after a thank-you", async () => {
    const { user, m, dialog } = await openDrawer();
    await user.type(field(dialog, m.name), "Nour");
    await user.type(field(dialog, m.mobile), "1012345678");
    await user.click(within(dialog).getByRole("button", { name: m.submit }));
    await screen.findByRole("dialog", { name: "Thank you, Nour." });
    await user.click(nth(screen.getAllByRole("button", { name: m.close }), 0));
    await user.click(nth(screen.getAllByRole("button", { name: m.open }), 0));
    const again = screen.getByRole("dialog", { name: m.title });
    expect((field(again, m.name) as HTMLInputElement).value).toBe("");
  });
});

describe("BookingDrawer and the shop", () => {
  type User = ReturnType<typeof userEvent.setup>;
  beforeEach(() => {
    shop = bookingRoutes();
    vi.stubGlobal("fetch", shop.fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Opens the drawer without waiting for the days. */
  async function openAtOnce(locale: Locale = "en", whatsApp?: string) {
    const user = userEvent.setup();
    const m = renderBooking(locale, whatsApp);
    await user.click(nth(screen.getAllByRole("button", { name: m.open }), 0));
    return { user, m, dialog: screen.getByRole("dialog", { name: m.title }) };
  }
  const fill = async (user: User, dialog: HTMLElement, locale: Locale = "en") => {
    const m = messages[locale].booking;
    await user.type(field(dialog, m.name), "Nour Hassan");
    await user.type(field(dialog, m.mobile), "01012345678");
    await user.type(field(dialog, m.email), "nour@example.com");
    await user.type(field(dialog, m.note), "A long wall");
  };
  /** What the visitor typed, still there. */
  const typed = (dialog: HTMLElement, locale: Locale = "en") => {
    const m = messages[locale].booking;
    return [m.name, m.mobile, m.email, m.note].map(
      (label) => (field(dialog, label) as HTMLInputElement).value,
    );
  };
  const TYPED = ["Nour Hassan", "01012345678", "nour@example.com", "A long wall"];
  const send = (user: User, dialog: HTMLElement, locale: Locale = "en") =>
    user.click(within(dialog).getByRole("button", { name: messages[locale].booking.submit }));
  /** Holds the shop's answers until it is called. */
  const hold = () => {
    let go: () => void = () => undefined;
    shop.answers.ready = new Promise((resolve) => {
      go = resolve;
    });
    return () => {
      go();
      shop.answers.ready = Promise.resolve();
    };
  };
  const pickedDays = (dialog: HTMLElement) =>
    within(dialog)
      .getAllByRole<HTMLInputElement>("radio")
      .filter((one) => one.checked && ["day", "time"].includes(one.name))
      .map((one) => one.value);
  const text = (link: HTMLElement) => {
    const url = new URL(link.getAttribute("href") as string);
    expect(`${url.origin}${url.pathname}`).toBe(`https://wa.me/${WHATSAPP}`);
    return url.searchParams.get("text");
  };

  describe("the days and times", () => {
    it.each(["en", "ar"] as const)(
      "are said to be on their way, and hold their place, until they come (%s)",
      async (locale) => {
        const go = hold();
        const { user, m, dialog } = await openAtOnce(locale);
        expect(within(dialog).getByRole("status").textContent).toBe(m.loading);
        // For screen readers alone at first: the empty chips say it to the eye.
        expect(within(dialog).getByRole("status").classList).toContain("sr-only");
        expect(within(dialog).queryByRole("group", { name: m.time })).toBeNull();
        // Pressed too soon, nothing is sent: the focus goes to the days, and everyone is told why.
        await fill(user, dialog, locale);
        await send(user, dialog, locale);
        expect(document.activeElement).toBe(within(dialog).getByRole("status"));
        expect(within(dialog).getByRole("status").classList).not.toContain("sr-only");
        go();
        await within(dialog).findByRole("group", { name: m.time });
        expect(within(dialog).getByRole("status").textContent).toBe("");
        expect(within(dialog).getByRole("status").classList).toContain("sr-only");
        expect(typed(dialog, locale)).toEqual(TYPED);
        expect(pickedDays(dialog)).toEqual(["2026-12-12", "15:00"]);
        expect(shop.sent()).toEqual([]);
        expect(shop.fetch.mock.calls[0]?.[0]).toBe(`/api/booking/times?locale=${locale}`);
      },
    );

    it.each(["en", "ar"] as const)(
      "that did not come offer to try again and WhatsApp (%s)",
      async (locale) => {
        shop.answers.times = { status: 503, body: { error: "try_again" } };
        const { user, m, dialog } = await openAtOnce(locale);
        const alert = await within(dialog).findByRole("alert");
        expect(alert.textContent).toBe(m.timesFailed);
        expect(text(within(dialog).getByRole("link", { name: m.whatsApp }))).toBe(m.whatsAppAny);
        // Nothing can be sent without a day.
        await fill(user, dialog, locale);
        await send(user, dialog, locale);
        expect(document.activeElement).toBe(alert);
        expect(shop.sent()).toEqual([]);

        shop.answers.times = { status: 200, body: { days: daysWith() } };
        await user.click(within(dialog).getByRole("button", { name: m.tryAgain }));
        await within(dialog).findByRole("group", { name: m.time });
        expect(shop.asked()).toBe(2);
        expect(typed(dialog, locale)).toEqual(TYPED);
        // The button that had the focus is gone; the next Tab goes to the days.
        await user.tab();
        expect((document.activeElement as HTMLInputElement).value).toBe("2026-12-12");
        await send(user, dialog, locale);
        expect(
          await screen.findByRole("dialog", { name: m.thanks.replace("{name}", "Nour") }),
        ).toBeTruthy();
      },
    );

    it("offer no WhatsApp when the shop has no number", async () => {
      shop.answers.times = "down";
      const { dialog } = await openAtOnce("en", "");
      await within(dialog).findByRole("alert");
      expect(within(dialog).queryByRole("link")).toBeNull();
    });

    it("that come after the drawer was closed change nothing", async () => {
      const go = hold();
      const { user, m, dialog } = await openAtOnce();
      await user.click(within(dialog).getByRole("button", { name: m.close }));
      go();
      await openDrawerAgain(user);
      expect(shop.asked()).toBe(2);
    });
    const openDrawerAgain = async (user: User) => {
      const m = messages.en.booking;
      await user.click(nth(screen.getAllByRole("button", { name: m.open }), 0));
      await within(screen.getByRole("dialog")).findByRole("group", { name: m.time });
    };

    it.each([
      ["en", "Sunday 13 December, full", "3 pm, full", "Days and times crossed out are full."],
      [
        "ar",
        "الأحد 13 ديسمبر، محجوز بالكامل",
        "3 مساءً، محجوز بالكامل",
        "الأيام والأوقات المشطوبة محجوزة بالكامل.",
      ],
    ] as const)(
      "that are full can't be picked, and are said to be full (%s)",
      async (locale, day, time, note) => {
        shop.answers.times = {
          status: 200,
          body: { days: daysWith(["2026-12-13", "2026-12-14 15:00"]) },
        };
        const { user, dialog } = await openDrawer(locale);
        expect(within(dialog).getByText(note)).toBeTruthy();
        expect(radio(dialog, day).disabled).toBe(true);
        expect(pickedDays(dialog)).toEqual(["2026-12-12", "15:00"]);

        // On Monday 3 pm is full: no time is picked until the visitor picks one.
        await user.click(nth(within(dialog).getAllByRole("radio", { name: /14/ }), 0));
        expect(radio(dialog, time).disabled).toBe(true);
        expect(pickedDays(dialog)).toEqual(["2026-12-14"]);
      },
    );

    it.each([
      ["en", "Egypt time"],
      ["ar", "بتوقيت مصر"],
    ] as const)("are said to be Egypt's, to screen readers too (%s)", async (locale, words) => {
      const { m, dialog } = await openDrawer(locale);
      const note = within(dialog).getByText(words);
      const times = within(dialog).getByRole("group", { name: m.time });
      expect(times.getAttribute("aria-describedby")).toBe(note.id);
    });

    it("have a word about crossed out ones only while one is in sight", async () => {
      shop.answers.times = { status: 200, body: { days: daysWith(["2026-12-14 17:00"]) } };
      const { user, m, dialog } = await openDrawer();
      expect(within(dialog).queryByText(m.fullNote)).toBeNull();
      await user.click(radio(dialog, "Monday 14 December"));
      expect(within(dialog).getByText(m.fullNote)).toBeTruthy();
    });

    it.each(["en", "ar"] as const)(
      "must be picked before the request is sent (%s)",
      async (locale) => {
        shop.answers.times = { status: 200, body: { days: daysWith(["2026-12-14 15:00"]) } };
        const { user, m, dialog } = await openDrawer(locale);
        await fill(user, dialog, locale);
        await user.click(nth(within(dialog).getAllByRole("radio", { name: /14/ }), 0));
        await send(user, dialog, locale);
        expect(document.activeElement?.textContent).toBe(m.errors.time);
        expect(shop.sent()).toEqual([]);
        await user.click(nth(within(dialog).getAllByRole("radio", { name: /^5/ }), 0));
        expect(within(dialog).queryByText(m.errors.time)).toBeNull();
        await send(user, dialog, locale);
        await screen.findByRole("dialog", { name: m.thanks.replace("{name}", "Nour") });
        expect(shop.sent()[0]?.body).toMatchObject({ day: "2026-12-14", time: "17:00" });
      },
    );

    it("start on the next one open when the second day at 3 pm is full", async () => {
      shop.answers.times = {
        status: 200,
        body: { days: daysWith(["2026-12-12", "2026-12-13 15:00"]) },
      };
      const { dialog } = await openDrawer();
      expect(pickedDays(dialog)).toEqual(["2026-12-13", "11:00"]);
    });

    it("say so when every one is full, with WhatsApp, and send nothing", async () => {
      const all = daysWith().map(({ day }) => day);
      shop.answers.times = { status: 200, body: { days: daysWith(all) } };
      const { user, m, dialog } = await openDrawer();
      expect(within(dialog).getByText(m.allFull)).toBeTruthy();
      expect(pickedDays(dialog)).toEqual([]);
      expect(text(within(dialog).getByRole("link", { name: m.whatsApp }))).toBe(m.whatsAppAny);
      await fill(user, dialog);
      await send(user, dialog);
      expect(document.activeElement?.textContent).toBe(m.allFull);
      expect(shop.sent()).toEqual([]);
    });
  });

  describe("sending", () => {
    it.each(["en", "ar"] as const)(
      "says the time was just taken, shows what is open now, and keeps the rest (%s)",
      async (locale) => {
        const { user, m, dialog } = await openDrawer(locale);
        await user.click(radio(dialog, m.places.home));
        await user.click(radio(dialog, m.plans.room));
        await fill(user, dialog, locale);
        shop.answers.booking = {
          status: 409,
          body: { error: "full", days: daysWith(["2026-12-12 15:00"]) },
        };
        await send(user, dialog, locale);
        await waitFor(() => {
          expect(document.activeElement?.textContent).toBe(m.taken);
        });
        expect(screen.queryByRole("dialog", { name: m.title })).toBe(dialog);
        expect(typed(dialog, locale)).toEqual(TYPED);
        expect(radio(dialog, m.places.home).checked).toBe(true);
        expect(radio(dialog, m.plans.room).checked).toBe(true);
        expect(pickedDays(dialog)).toEqual(["2026-12-12"]);

        shop.answers.booking = { status: 201, body: {} };
        await user.click(nth(within(dialog).getAllByRole("radio", { name: /^7/ }), -1));
        await send(user, dialog, locale);
        await screen.findByRole("dialog", { name: m.thanks.replace("{name}", "Nour") });
        expect(shop.sent().map(({ body }) => (body as { time: string }).time)).toEqual([
          "15:00",
          "19:00",
        ]);
      },
    );

    it("asks for the days again when the one picked is no longer offered", async () => {
      const { user, m, dialog } = await openDrawer();
      await fill(user, dialog);
      await user.click(radio(dialog, "Friday 11 December"));
      shop.answers.booking = { status: 400, body: { error: "not_offered" } };
      shop.answers.times = { status: 200, body: { days: daysWith().slice(1) } };
      await send(user, dialog);
      await waitFor(() => {
        expect(document.activeElement?.textContent).toBe(m.notOffered);
      });
      expect(
        await within(dialog).findByRole("radio", { name: "Thursday 24 December" }),
      ).toBeTruthy();
      expect(within(dialog).queryByRole("radio", { name: "Friday 11 December" })).toBeNull();
      expect(pickedDays(dialog)).toEqual([]);
      expect(typed(dialog)).toEqual(TYPED);
      // A time picked first is on the first day shown.
      await user.click(radio(dialog, "11 am"));
      expect(pickedDays(dialog)).toEqual(["2026-12-12", "11:00"]);
    });

    it.each([
      ["en", "the shop out of reach", "down", "failed"],
      ["ar", "the shop out of reach", "down", "failed"],
      ["en", "the shop failing", { status: 503, body: { error: "try_again" } }, "failed"],
      ["en", "an answer that says nothing", { status: 500, body: {} }, "failed"],
      ["en", "a full time without the days", { status: 409, body: { error: "full" } }, "failed"],
      ["en", "too many requests", { status: 429, body: { error: "too_many" } }, "tooMany"],
      ["ar", "too many requests", { status: 429, body: { error: "too_many" } }, "tooMany"],
    ] as const)(
      "thanks nobody with %s %s, keeps everything, and offers WhatsApp",
      async (locale, _, answer, key) => {
        const { user, m, dialog } = await openDrawer(locale);
        await user.click(radio(dialog, m.places.home));
        await fill(user, dialog, locale);
        shop.answers.booking = answer;
        await send(user, dialog, locale);
        const alert = await within(dialog).findByRole("alert");
        expect(alert.textContent).toContain(m[key]);
        expect(typed(dialog, locale)).toEqual(TYPED);
        expect(pickedDays(dialog)).toEqual(["2026-12-12", "15:00"]);
        // The message has the request in it already.
        expect(text(within(alert).getByRole("link", { name: m.whatsApp }))).toBe(
          locale === "en"
            ? "Hello, I'd like to book a free consultation in my home on Saturday 12 December at 3 pm. My name is Nour Hassan."
            : "مرحبًا، أريد حجز استشارة مجانية في بيتي يوم السبت 12 ديسمبر الساعة 3 مساءً. اسمي Nour Hassan.",
        );

        // Pressed again, with the focus still on the button, it goes through.
        const button = within(dialog).getByRole("button", { name: m.submit });
        expect(document.activeElement).toBe(button);
        shop.answers.booking = { status: 201, body: {} };
        await user.keyboard("{Enter}");
        expect(
          await screen.findByRole("dialog", { name: m.thanks.replace("{name}", "Nour") }),
        ).toBeTruthy();
      },
    );

    it("has no WhatsApp link to offer when the shop has no number", async () => {
      const { user, m, dialog } = await openAtOnce("en", "");
      await within(dialog).findByRole("group", { name: m.time });
      await fill(user, dialog);
      shop.answers.booking = "down";
      await send(user, dialog);
      const alert = await within(dialog).findByRole("alert");
      expect(alert.textContent).toBe(m.failed);
    });

    it.each(["en", "ar"] as const)(
      "says it is sending, and sends once however often it is pressed (%s)",
      async (locale) => {
        const { user, m, dialog } = await openDrawer(locale);
        await fill(user, dialog, locale);
        const go = hold();
        const button = within(dialog).getByRole("button", { name: m.submit });
        await user.dblClick(button);
        expect(button.textContent).toBe(m.sending);
        expect(button.getAttribute("aria-disabled")).toBe("true");
        await user.click(button);
        go();
        await screen.findByRole("dialog", { name: m.thanks.replace("{name}", "Nour") });
        expect(shop.sent()).toHaveLength(1);
      },
    );

    it.each(["en", "ar"] as const)(
      "stays open until the answer comes, so a request that failed is heard of (%s)",
      async (locale) => {
        const { user, m, dialog } = await openDrawer(locale);
        await fill(user, dialog, locale);
        const go = hold();
        shop.answers.booking = "down";
        await send(user, dialog, locale);
        const close = within(dialog).getByRole("button", { name: m.close });
        expect(close.getAttribute("aria-disabled")).toBe("true");
        await user.keyboard("{Escape}");
        await user.click(nth([...document.querySelectorAll<HTMLElement>("[data-backdrop]")], 0));
        await user.click(close);
        expect(screen.getByRole("dialog", { name: m.title })).toBe(dialog);
        go();
        expect((await within(dialog).findByRole("alert")).textContent).toContain(m.failed);
        await user.click(close);
        expect(screen.queryByRole("dialog")).toBeNull();
      },
    );

    it("gives up on an answer that never comes", async () => {
      const wait = new AbortController();
      const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(wait.signal);
      const { user, m, dialog } = await openDrawer();
      await fill(user, dialog);
      shop.fetch.mockImplementationOnce(
        (_, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("It took too long", "TimeoutError"));
            });
          }),
      );
      await send(user, dialog);
      expect(within(dialog).getByRole("button", { name: m.sending })).toBeTruthy();
      wait.abort();
      expect((await within(dialog).findByRole("alert")).textContent).toContain(m.failed);
      expect(timeout).toHaveBeenCalledWith(15_000);
      timeout.mockRestore();
    });

    it("takes no more than the shop keeps of a name, an email and a note", async () => {
      const { m, dialog } = await openDrawer();
      expect(
        [m.name, m.email, m.note].map((label) => field(dialog, label).getAttribute("maxlength")),
      ).toEqual(["100", "254", "1000"]);
    });
  });
});

describe("BookButton", () => {
  it("needs the booking provider around it", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderIn("en", <BookButton />)).toThrow(
      "BookButton must be inside a BookingProvider",
    );
    vi.restoreAllMocks();
  });
});
