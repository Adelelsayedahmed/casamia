import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { ownAddress } from "./account";
import { signIn } from "./admin";
import { type Box, contrastBehind, expect, type Locale, test, widths } from "./fixtures";

// T127, FR-032 to FR-038, SC-004, SC-007, SC-012 (Adel, 11 Dec 2026): the second half of the
// homepage. A consultation is booked in at most 4 steps with only the required answers; the drawer
// opens from the reading direction's end and closes again; the header's Made to measure and
// Showroom links scroll to their sections; a keyboard alone reaches every link and button, with
// visible focus; with reduced motion nothing moves anywhere; each new section looks as Adel
// approved it (snapshots at 375 and 1440 px); the days show at once as two weeks of seven (Adel,
// 13 Dec 2026). The accessibility check with the drawer open was
// removed (Adel, 12 Dec 2026): it failed now and then when it ran during the top bar's fade.
// Since feature 005 (T072) the request is really sent and the days are the backend's; what happens
// to a request after that, and the drawer with axe: consultations.spec.ts.
const copy = {
  en: {
    book: "Book a free consultation",
    title: "Book a free consultation",
    name: "Full name",
    mobile: "Mobile",
    country: "Country code",
    otherCountries: "Other countries",
    email: "Email, optional",
    submit: "Request appointment",
    close: "Close",
    thanks: "Thank you, Nour.",
    nameError: "Please enter your name.",
    mobileError: "Please enter a valid mobile number.",
    madeToMeasure: "Made to measure",
    showroom: "Showroom",
    menu: "Menu",
  },
  ar: {
    book: "احجز استشارة مجانية",
    title: "احجز استشارة مجانية",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    country: "رمز الدولة",
    otherCountries: "دول أخرى",
    email: "البريد الإلكتروني، اختياري",
    submit: "اطلب الموعد",
    close: "إغلاق",
    thanks: "شكرًا، Nour.",
    nameError: "من فضلك اكتب اسمك.",
    mobileError: "من فضلك اكتب رقم موبايل صحيحًا.",
    madeToMeasure: "حسب المقاس",
    showroom: "المعرض",
    menu: "القائمة",
  },
} satisfies Record<Locale, Record<string, string>>;

const sections = ["made_to_measure", "designer", "showroom", "reviews"] as const;

/** The stylesheet that leaves the pinned header out of the section pictures. */
const hideHeader = fileURLToPath(new URL("./hide-header.css", import.meta.url));

/** Thursday 10 December 2026, 12:00 in Egypt: the drawer's days stay the same in every run. */
const fixedNow = new Date("2026-12-10T10:00:00Z");

/**
 * The days offered are the backend's, by its own clock: where the picture or the names of the days
 * matter, those of `fixedNow` are given, all of them open, so they stay the same too.
 */
const fixDays = (page: Page) =>
  page.route("**/api/booking/times?*", (route) =>
    route.fulfill({
      json: {
        days: Array.from({ length: 14 }, (_, n) => ({
          day: `2026-12-${String(11 + n)}`,
          times: ["11:00", "13:00", "15:00", "17:00", "19:00"].map((time) => ({
            time,
            full: false,
          })),
        })),
      },
    }),
  );

// An internet address of their own: the shop takes 10 bookings an hour from one.
test.use({ extraHTTPHeaders: ownAddress() });

/** The mobiles the tests book with: those bookings are cancelled after. */
const MOBILES = ["+201012345678", "+905321234567"];
test.afterAll(async ({ playwright }) => {
  const admin = await signIn(playwright);
  const answer = await admin.api.get("/admin/consultations?status=waiting", admin.owner);
  const { consultations } = (await answer.json()) as {
    consultations: { id: string; version: string; name: string; mobile: string }[];
  };
  for (const { id, version, name, mobile } of consultations) {
    if (!name.startsWith("Nour") || !MOBILES.includes(mobile)) continue;
    await admin.api.post(`/admin/consultations/${id}/cancel`, {
      ...admin.owner,
      data: { version },
    });
  }
  await admin.api.dispose();
});

/** Opens the drawer and waits until it has slid in, with its days, and the page behind is dimmed. */
async function openDrawer(page: Page, locale: Locale) {
  await page.getByRole("button", { name: copy[locale].book }).click();
  const dialog = page.getByRole("dialog", { name: copy[locale].title });
  await expect(dialog).toBeVisible();
  // The days first: the chips that hold their place pulse without end, until they are taken away.
  await expect(dialog.locator("input[name='day']")).toHaveCount(14);
  await dialog.evaluate((panel) =>
    Promise.all(
      (panel.parentElement ?? panel).getAnimations({ subtree: true }).map((a) => a.finished),
    ).then(() => true),
  );
  return dialog;
}

test("a phone visitor books a consultation in 4 steps, typing only a name and a mobile", async ({
  page,
  siteLocale,
}) => {
  const c = copy[siteLocale];
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/${siteLocale}`);
  const steps: string[] = [];
  await page.getByRole("button", { name: c.book }).click();
  steps.push("open the drawer");
  const dialog = page.getByRole("dialog", { name: c.title });
  await dialog.getByLabel(c.name).fill("Nour Hassan");
  steps.push("type a name");
  await dialog.getByLabel(c.mobile).fill("010 1234 5678");
  steps.push("type a mobile");
  await dialog.getByRole("button", { name: c.submit }).click();
  steps.push("request the appointment");
  await expect(page.getByRole("dialog", { name: c.thanks })).toBeVisible();
  await expect(page.getByText("+20 10 1234 5678")).toBeVisible();
  expect(steps.length).toBeLessThanOrEqual(4);
});

// Adel, 12 Dec 2026: a visitor abroad picks their country's code before the mobile, from the
// short list or from "Other countries", which loads every other country on demand.
test("a visitor abroad books with a number from another country", async ({ page, siteLocale }) => {
  const c = copy[siteLocale];
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/${siteLocale}`);
  const dialog = await openDrawer(page, siteLocale);
  await dialog.getByLabel(c.name).fill("Nour Hassan");
  const codes = dialog.getByRole("combobox", { name: c.country });
  await expect(codes).toHaveValue("EG");
  // The field takes no more digits than a number can have: 11 for Egypt, with the 0 people dial.
  await dialog.getByLabel(c.mobile).fill("010123456789122111");
  await expect(dialog.getByLabel(c.mobile)).toHaveValue("01012345678");
  await codes.selectOption("SA");
  await expect(dialog.getByText("+966", { exact: true })).toBeVisible();
  // Saudi Arabia's longest number has 10 digits; the length is asked for when it is picked.
  await expect(async () => {
    await dialog.getByLabel(c.mobile).fill("512345678999999");
    await expect(dialog.getByLabel(c.mobile)).toHaveValue("5123456789", { timeout: 500 });
  }).toPass();
  // A number must have a length its country uses: 5 digits is too short for Saudi Arabia.
  await dialog.getByLabel(c.mobile).fill("51234");
  await dialog.getByRole("button", { name: c.submit }).click();
  await expect(dialog.getByText(c.mobileError)).toBeVisible();
  await expect(dialog.getByLabel(c.mobile)).toBeFocused();
  // The other countries are not in the list until the visitor asks for them.
  await expect(codes.locator("option")).toHaveCount(16);
  await expect(codes.locator("optgroup")).toHaveCount(0);
  await codes.selectOption({ label: c.otherCountries });
  await expect(codes.locator("optgroup option[value='TR']")).toBeAttached();
  await expect(codes).toHaveValue("SA");
  await codes.selectOption("TR");
  await expect(dialog.getByText("+90", { exact: true })).toBeVisible();
  // The field keeps digits only.
  await dialog.getByLabel(c.mobile).fill("+0532 123-4567x");
  await expect(dialog.getByLabel(c.mobile)).toHaveValue("05321234567");
  await dialog.getByRole("button", { name: c.submit }).click();
  await expect(page.getByRole("dialog", { name: c.thanks })).toBeVisible();
  await expect(page.getByText("+90 5321234567")).toBeVisible();
});

// Adel, 13 Dec 2026 (option B): the 14 days show at once as two full weeks of seven, so each
// column is one weekday; no day hides off the side and no weekday name is cut, even on a phone.
for (const width of [375, 1440]) {
  test(`the days show at once as two weeks of seven at ${String(width)} px`, async ({
    page,
    siteLocale,
  }) => {
    await page.clock.setFixedTime(fixedNow);
    await fixDays(page);
    await page.setViewportSize({ width, height: width > 1000 ? 900 : 812 });
    await page.goto(`/${siteLocale}`);
    const dialog = await openDrawer(page, siteLocale);
    const panel = await dialog.boundingBox();
    const days = await dialog.locator("label:has(input[name='day'])").evaluateAll((labels) =>
      labels.map((label) => {
        const box = label.getBoundingClientRect();
        const words = [...(label.lastElementChild?.children ?? [])];
        return {
          left: Math.round(box.left),
          right: Math.round(box.right),
          top: Math.round(box.top),
          cut: words.some((word) => word.scrollWidth > word.clientWidth),
        };
      }),
    );
    expect(days).toHaveLength(14);
    expect(days.filter((day) => day.cut)).toEqual([]);
    expect(Math.min(...days.map((day) => day.left))).toBeGreaterThanOrEqual(panel?.x ?? Infinity);
    expect(Math.max(...days.map((day) => day.right))).toBeLessThanOrEqual(
      (panel?.x ?? 0) + (panel?.width ?? 0),
    );
    expect(new Set(days.map((day) => day.top)).size).toBe(2);
    expect(days.slice(7).map((day) => day.left)).toEqual(days.slice(0, 7).map((day) => day.left));
  });
}

test("the drawer explains a missing name or wrong mobile, then thanks, and closes", async ({
  page,
  siteLocale,
}) => {
  const c = copy[siteLocale];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  const book = page.getByRole("button", { name: c.book });
  const dialog = await openDrawer(page, siteLocale);

  // It covers the window's height on the reading direction's end side.
  const box = await dialog.boundingBox();
  expect(box?.height).toBe(900);
  if (siteLocale === "en") expect((box?.x ?? 0) + (box?.width ?? 0)).toBe(1440);
  else expect(box?.x).toBe(0);
  await expect(dialog.getByRole("button", { name: c.close }).first()).toBeFocused();

  await dialog.getByRole("button", { name: c.submit }).click();
  await expect(dialog.getByText(c.nameError)).toBeVisible();
  await expect(dialog.getByLabel(c.name)).toBeFocused();
  await dialog.getByLabel(c.name).fill("Nour");
  await dialog.getByLabel(c.mobile).fill("13 1234 5678");
  await dialog.getByRole("button", { name: c.submit }).click();
  await expect(dialog.getByText(c.mobileError)).toBeVisible();
  await expect(dialog.getByLabel(c.mobile)).toBeFocused();
  await dialog.getByLabel(c.mobile).fill("01012345678");
  await dialog.getByRole("button", { name: c.submit }).click();
  const thanks = page.getByRole("dialog", { name: c.thanks });
  await expect(thanks).toBeVisible();

  // Escape closes it and gives focus back to the button that opened it; so do the dimmed
  // background and Close.
  await page.keyboard.press("Escape");
  await expect(thanks).toBeHidden();
  await expect(book).toBeFocused();
  await openDrawer(page, siteLocale);
  await page.mouse.click(siteLocale === "en" ? 100 : 1340, 450);
  await expect(page.getByRole("dialog")).toBeHidden();
  await openDrawer(page, siteLocale);
  await page.getByRole("dialog").getByRole("button", { name: c.close }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});

for (const [width, start] of [
  [1440, "header"],
  [375, "phone menu"],
] as const) {
  test(`the ${start}'s Made to measure and Showroom links scroll to their sections (${String(width)} px)`, async ({
    page,
    siteLocale,
  }) => {
    const c = copy[siteLocale];
    await page.setViewportSize({ width, height: width > 1000 ? 900 : 812 });
    await page.goto(`/${siteLocale}`);
    for (const [name, id] of [
      [c.madeToMeasure, "made-to-measure"],
      [c.showroom, "showroom"],
    ] as const) {
      if (width < 1000) {
        await page.getByRole("button", { name: c.menu }).click();
        await page.getByRole("dialog").getByRole("link", { name, exact: true }).click();
      } else {
        await page.getByRole("banner").getByRole("link", { name, exact: true }).click();
      }
      await expect(page).toHaveURL(new RegExp(`/${siteLocale}#${id}$`));
      // The section starts just below the solid header, not under it.
      await expect
        .poll(() =>
          page.evaluate((target) => {
            const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
            const top = document.getElementById(target)?.getBoundingClientRect().top ?? -1;
            return top >= header - 1 && top <= header + 4;
          }, id),
        )
        .toBe(true);
    }
  });
}

test("Escape closes the drawer after a click on its text", async ({ page, siteLocale }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  const dialog = await openDrawer(page, siteLocale);
  await dialog.getByRole("heading", { name: copy[siteLocale].title }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("a keyboard alone reaches every link and button, each with visible focus", async ({
  page,
  siteLocale,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  // Every link and button on show, numbered.
  const total = await page.evaluate(() => {
    const shown = [...document.querySelectorAll<HTMLElement>("a[href], button")].filter((el) => {
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
    });
    shown.forEach((el, i) => {
      el.dataset.walk = String(i);
    });
    return shown.length;
  });
  expect(total).toBeGreaterThan(30);
  const reached = new Set<string>();
  const unseen: string[] = [];
  // The desktop menu panel opens on focus and adds its own links, so allow extra presses.
  for (let press = 0; press < total + 80 && reached.size < total; press++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const style = getComputedStyle(el);
      return {
        walk: el.dataset.walk ?? "",
        label: `${el.tagName} ${el.textContent.trim().slice(0, 40)}`,
        visible:
          style.outlineStyle !== "none" &&
          parseFloat(style.outlineWidth) > 0 &&
          style.outlineColor !== "rgba(0, 0, 0, 0)",
      };
    });
    if (focused.walk !== "") reached.add(focused.walk);
    if (!focused.visible) unseen.push(focused.label);
  }
  expect(reached.size, "links and buttons reached").toBe(total);
  expect(unseen, "focused without a visible outline").toEqual([]);
});

test("the drawer's answers, fields and buttons are reached by keyboard, with visible focus", async ({
  page,
  siteLocale,
}) => {
  const c = copy[siteLocale];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  await page.getByRole("button", { name: c.book }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: c.title });
  await expect(dialog.getByRole("button", { name: c.close })).toBeFocused();
  await expect(dialog.locator("input[name='day']")).toHaveCount(14);
  // Close, then one radio button per question (place, plan, day, time), the name, the mobile's
  // country code list and the other three fields, and the button; then round to Close again.
  const order: string[] = [];
  for (let press = 0; press < 11; press++) {
    await page.keyboard.press("Tab");
    order.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const marked = (node: Element) => {
          const style = getComputedStyle(node);
          const outline =
            style.outlineStyle !== "none" &&
            parseFloat(style.outlineWidth) > 0 &&
            style.outlineColor !== "rgba(0, 0, 0, 0)";
          return outline || style.textDecorationLine.includes("underline");
        };
        // A radio button is hidden; its chip, or its photo's name, shows the focus. The country
        // code list lies unseen over its code and arrow; the box around them shows the focus.
        const box = el.matches("input[type=radio]")
          ? el.closest("label")
          : el.matches("select")
            ? el.parentElement
            : null;
        const visible =
          box === null
            ? marked(el)
            : [box, ...box.querySelectorAll("*")].some((node) => node !== el && marked(node));
        return `${el.tagName.toLowerCase()}:${el.getAttribute("name") ?? ""}:${String(visible)}`;
      }),
    );
  }
  expect(order).toEqual([
    "input:place:true",
    "input:plan:true",
    "input:day:true",
    "input:time:true",
    "input:name:true",
    "select:country:true",
    "input:mobile:true",
    "input:email:true",
    "textarea:note:true",
    "button::true",
    "button::true", // Close, round again
  ]);
  await expect(dialog.getByRole("button", { name: c.close })).toBeFocused();
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing moves anywhere, the drawer included", async ({ page, siteLocale }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${siteLocale}`);
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await openDrawer(page, siteLocale);
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .map((el) => [el, getComputedStyle(el)] as const)
        .filter(
          ([, style]) =>
            (style.animationName !== "none" && parseFloat(style.animationDuration) > 0.001) ||
            parseFloat(style.transitionDuration) > 0.001,
        )
        .map(([el]) => `${el.tagName.toLowerCase()} ${el.getAttribute("class") ?? ""}`),
    );
    expect(moving).toEqual([]);
  });

  for (const width of [375, 1440]) {
    test(`each new section and the drawer look as approved at ${String(width)} px`, async ({
      page,
      siteLocale,
    }) => {
      await page.clock.setFixedTime(fixedNow);
      await fixDays(page);
      await page.setViewportSize({ width, height: width > 1000 ? 900 : 812 });
      await page.goto(`/${siteLocale}`);
      for (const key of sections) {
        const section = page.locator(`[data-section='${key}']`);
        await section.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            section.evaluate((el) =>
              [...el.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0),
            ),
          )
          .toBe(true);
        await expect(section).toHaveScreenshot(`${key}-${String(width)}.png`, {
          animations: "disabled",
          caret: "hide",
          stylePath: hideHeader,
        });
      }
      const dialog = await openDrawer(page, siteLocale);
      await expect
        .poll(() =>
          dialog.evaluate((el) =>
            [...el.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0),
          ),
        )
        .toBe(true);
      await expect(page).toHaveScreenshot(`drawer-${String(width)}.png`, {
        animations: "disabled",
        caret: "hide",
      });
    });
  }
});

// T105, FR-037, FR-038: the homepage shows the real catalogue.
test("each number of pieces is what that category's page lists", async ({ page, siteLocale }) => {
  /** Every link in a part of the page that shows a number, with that number. */
  const numbers = (part: string) =>
    page.locator(`${part} a`).evaluateAll((links) =>
      links.flatMap((a) => {
        // "7 pieces" on a card, "2" in the row; Arabic writes one and two pieces as words.
        const count = [...a.querySelectorAll("span")]
          .filter((span) => span.children.length === 0)
          .map((span) => span.textContent.trim())
          .map((text) => {
            if (text === "قطعة واحدة") return 1;
            if (text === "قطعتان") return 2;
            return Number(/^(\d+)( pieces?| قطعة| قطع)?$/.exec(text)?.[1] ?? 0);
          })
          .find((n) => n > 0);
        return count === undefined ? [] : [{ href: a.getAttribute("href") ?? "", count }];
      }),
    );
  await page.goto(`/${siteLocale}`);
  const home = [
    ...(await numbers("[data-section='rooms']")),
    ...(await numbers("[data-section='corners']")),
  ];
  expect(home.length).toBeGreaterThan(8);
  await page.goto(`/${siteLocale}/shop/furniture`);
  const row = await numbers("main section[data-photo-top] nav");
  expect(row.length).toBeGreaterThan(4);
  for (const { href, count } of [...home, ...row]) {
    await page.goto(`${href}?shown=240`, { waitUntil: "domcontentloaded" });
    expect(await page.locator("main ul[aria-label] > li:has(.bg-tile)").count(), href).toBe(count);
  }
});

test("Picked for you shows the first four pieces of its collection, and leads to it", async ({
  page,
  siteLocale,
}) => {
  const names = (list: string) =>
    page.locator(`${list} li .font-serif`).evaluateAll((all) => all.map((el) => el.textContent));
  await page.goto(`/${siteLocale}`);
  const shown = await names("[data-section='picked']");
  expect(shown).toHaveLength(4);
  await page
    .locator("[data-section='picked']")
    .getByRole("link", { name: siteLocale === "en" ? "View all" : "عرض الكل" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/collections/picked-for-you$`));
  expect((await names("main")).slice(0, 4)).toEqual(shown);
});

// The collections' large photos (Adel, 17 Dec 2026, A): the whole photo leads to the collection,
// and the white words stay readable on any photo the owner may choose. axe cannot check words over
// a photo, so they are measured on a plain white one, as on the shop pages (listing.spec.ts).
test("a collection's large photo leads to its page", async ({ page, siteLocale }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  const first = page.locator("[data-section='collections'] section").first();
  const name = (await first.getByRole("heading").textContent()) ?? "";
  await first.scrollIntoViewIfNeeded();
  await first.click({ position: { x: 40, y: 200 } }); // the photo, far from the words
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/collections/`));
});

for (const width of widths) {
  test(`the words over a collection's photo are readable at ${String(width)} px`, async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/${siteLocale}`);
    const photos = page.locator("[data-section='collections'] section");
    await page.addStyleTag({
      content: `[data-section='collections'] img { filter: brightness(0) invert(1); }
        header { visibility: hidden; }`,
    });
    const low: string[] = [];
    for (const photo of await photos.all()) {
      await photo.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          photo
            .locator("img")
            .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
        )
        .toBe(true);
      const words = await photo.locator("h2, a").evaluateAll((all) =>
        all.map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return {
            name: el.textContent,
            least: el.tagName === "H2" ? 3 : 4.5,
            box: [x, y, width, height] as Box,
            text: [255, 255, 255] as [number, number, number],
          };
        }),
      );
      const hide = await page.addStyleTag({
        content: `[data-section='collections'] :is(h2, a) { color: transparent !important; border-color: transparent !important; }`,
      });
      const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
      await hide.evaluate((style) => {
        (style as Element).remove();
      });
      const ratios = await contrastBehind(page, png, words);
      words.forEach(({ name, least }, k) => {
        const ratio = ratios[k] as number;
        if (ratio < least) low.push(`"${name}": ${ratio.toFixed(2)}, needs ${String(least)}`);
      });
    }
    expect(low).toEqual([]);
  });
}
