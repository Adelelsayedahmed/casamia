import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";
import { shopper } from "./account";
import {
  type Admin,
  type Fee,
  feesOf,
  markDelivered,
  nileSofa,
  openAdmin,
  setFees,
  signIn,
} from "./admin";
import { expect, fits, test } from "./fixtures";
import { addToBag, askFor, placeBag, placeSofa } from "./orders";
import { standInUrl } from "./paymob";

// T118 (feature 005, US7, quickstart Phase 7): the Owner's figures in the admin's own page. The shop
// already has orders, so what is checked is how much each figure moves with three more: one paid on
// delivery, one paid in part at the showroom, one paid online then cancelled with its money back.
// The file has the same figures. Alexandria's fee is set to EGP 1,500 and put back after: the Nile
// sofa (EGP 68,000) comes to EGP 69,500. Who may not read the reports is in staff.spec.ts.
test.describe.configure({ mode: "serial", timeout: 180_000 });

let admin: Admin;
let feesBefore: Fee[];

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
});

test.afterAll(async () => {
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

/** The number a text of the page starts with: "EGP 1,204,500", "12 cash-on-delivery orders". */
const number = (text: string) => Number(/[\d,]+/.exec(text)?.[0].replaceAll(",", ""));

/** The figures the page shows, once it has worked them out: each name, then its numbers. */
async function figures(team: Page): Promise<Record<string, number[]>> {
  await expect(team.getByRole("table", { name: "Money collected" })).toBeVisible();
  await expect(team.locator("[aria-busy='true']")).toHaveCount(0);
  const all: Record<string, number[]> = {};
  const read = async (rows: Locator, part = "") => {
    for (const row of await rows.all()) {
      const [name = "", ...rest] = await row.locator("dt, dd, td").allTextContents();
      all[part + name] = rest.map(number);
    }
  };
  await read(team.locator("dl > div"));
  await read(team.getByRole("table", { name: "Money collected" }).locator("tbody tr"));
  await read(team.getByRole("table", { name: "Best sellers" }).locator("tbody tr"), "Sold: ");
  return all;
}

test("the month's figures follow the orders to the pound, and the file has the same", async ({
  browser,
}) => {
  const { office, team } = await openAdmin(browser, "/reports");
  await expect(team.getByRole("heading", { name: "Reports", level: 1 })).toBeVisible();
  await expect(team.getByRole("button", { name: "This month" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const before = await figures(team);
  const today = await team.getByLabel("To", { exact: true }).inputValue();

  const { variant } = await nileSofa(admin);
  const { context: customer, page } = await shopper(browser);
  const delivered = await placeSofa(page, admin, variant, "en", "report1");
  await markDelivered(admin, delivered.id, 69_500);
  // A name as long as an email, without a space: it wraps on a phone, and the amounts stay.
  await addToBag(page, "ar", [variant]);
  const longName = "mohamed.abdelrahman.elsayed1987@example.com";
  const inPart = await placeBag(page, admin, "ar", "report2", 69_500, longName);
  const recorded = await admin.api.post(`/admin/orders/${inPart.id}/payments`, {
    ...admin.owner,
    data: { way: "cash_showroom", amount: 30_000, paidOn: today },
  });
  expect(recorded.status()).toBe(201);
  const cancelled = await placeSofa(page, admin, variant, "en", "report3");
  await page.goto(await askFor(admin, cancelled, 69_500));
  await page.getByRole("button", { name: /^Pay / }).click();
  await expect(page).toHaveURL(new RegExp(`^${standInUrl()}/unifiedcheckout/`));
  await page.getByRole("button", { name: "Pay", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Thank you, Mona" })).toBeVisible({
    timeout: 30_000,
  });
  const back = await admin.api.post(`/admin/orders/${cancelled.id}/cancel-paid`, {
    ...admin.owner,
    data: { kept: 0 },
  });
  expect(back.status()).toBe(200);
  await customer.close();

  await team.reload();
  const after = await figures(team);
  const moved = Object.fromEntries(
    Object.entries(after).map(([name, values]) => [
      name,
      values.map((value, i) => value - (before[name]?.[i] ?? 0)),
    ]),
  );
  expect(moved).toMatchObject({
    "Orders placed": [208_500, 3],
    "Orders cancelled": [69_500, 1],
    "Still to pay now": [39_500, 1],
    Online: [69_500],
    "Cash at the showroom": [30_000],
    "Card machine at the showroom": [0],
    "Cash on delivery": [69_500],
    "Bank transfer": [0],
    "Collected in all": [169_000],
    Refunded: [69_500],
    "Net collected": [99_500],
    "Sold: Nile sofa": [2, 136_000],
  });

  // Every order still to pay, with a link to its page; one paid in full or cancelled is not there.
  const owing = team.getByRole("table", { name: "Still to pay" });
  const showAll = team.getByRole("button", { name: /^Show all / });
  if (await showAll.isVisible()) await showAll.click();
  await expect(owing.getByRole("row").filter({ hasText: `#${inPart.number}` })).toContainText(
    "EGP 39,500",
  );
  await expect(owing).toContainText(longName);
  for (const { number: paid } of [delivered, cancelled]) {
    await expect(owing.getByRole("link", { name: `#${paid}`, exact: true })).toHaveCount(0);
  }
  await fits(team, "the month's report");

  const downloading = team.waitForEvent("download");
  await team.getByRole("link", { name: "Download CSV" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe(
    `casamia-report-${today.slice(0, 7)}-01-to-${today}.csv`,
  );
  const file = await readFile(await download.path(), "utf8");
  expect(file.startsWith("\uFEFFPart,Name,Order,How many,Amount (EGP)\r\n")).toBe(true);
  const rows = file.split("\r\n").map((line) => line.split(","));
  const inFile = (part: string, name: string) =>
    rows
      .filter((row) => row[0] === part && row[1] === name)
      .map((row) => row.slice(-2).map(Number));
  const [placedTotal, placedCount] = after["Orders placed"] as [number, number];
  const [cancelledTotal, cancelledCount] = after["Orders cancelled"] as [number, number];
  const [owedTotal, owedCount] = after["Still to pay now"] as [number, number];
  expect(inFile("Orders", "Placed")).toEqual([[placedCount, placedTotal]]);
  expect(inFile("Orders", "Cancelled")).toEqual([[cancelledCount, cancelledTotal]]);
  for (const way of ["Online", "Cash at the showroom", "Cash on delivery"]) {
    expect(inFile("Money collected", way), way).toEqual([[0, ...(after[way] ?? [])]]);
  }
  expect(inFile("Money refunded", "In all")).toEqual([[0, ...(after.Refunded ?? [])]]);
  expect(inFile("Net collected", "In all")).toEqual([[0, ...(after["Net collected"] ?? [])]]);
  expect(inFile("Best sellers", "Nile sofa")).toEqual([after["Sold: Nile sofa"]]);
  expect(inFile("Still to pay now", "In all")).toEqual([[owedCount, owedTotal]]);
  expect(rows.filter((row) => row[0] === "Still to pay now" && row[2] !== "")).toHaveLength(
    owedCount,
  );

  // From the report to the order.
  await owing.getByRole("link", { name: `#${inPart.number}`, exact: true }).click();
  await expect(team.getByRole("heading", { name: "Casamia order" })).toBeVisible();
  await office.close();
});

test("last month and any days show as asked, and days without orders say so", async ({
  browser,
}) => {
  const { office, team } = await openAdmin(browser, "/reports");
  await figures(team);
  const [from, to] = [
    team.getByLabel("From", { exact: true }),
    team.getByLabel("To", { exact: true }),
  ];
  const month = (await from.inputValue()).slice(0, 7);
  await team.getByRole("button", { name: "Last month" }).click();
  await figures(team);
  await expect(team.getByRole("button", { name: "Last month" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect((await from.inputValue()) < month).toBe(true);
  expect(await from.inputValue()).toMatch(/-01$/);
  expect((await to.inputValue()).slice(0, 7)).toBe((await from.inputValue()).slice(0, 7));

  await from.fill("2020-02-29");
  await to.fill("2020-02-01");
  await team.getByRole("button", { name: "Show", exact: true }).click();
  await expect(team.getByRole("heading", { name: "1 Feb 2020 to 29 Feb 2020" })).toBeVisible();
  expect(await figures(team)).toMatchObject({
    "Orders placed": [0, 0],
    "Collected in all": [0],
    "Net collected": [0],
  });
  await expect(team.getByText("No pieces were sold in these days.")).toBeVisible();
  await fits(team, "an empty report");

  // The days are in the address: a page opened again, or come back to, keeps them.
  await team.reload();
  await expect(team.getByRole("heading", { name: "1 Feb 2020 to 29 Feb 2020" })).toBeVisible();
  await office.close();
});
