/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GOVERNORATES, provinceCode } from "../../../scripts/seed-data/governorates";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import DeliveryFeesPage, { config, type FeeRow, feeOf } from "../delivery-fees/page";

// T045, D18: the "Delivery fees" page (option A, one table, one Save). The backend's route is
// played by a stand-in that keeps the fees it was sent.
const PATH = "/admin/delivery-fees";
const START: FeeRow[] = GOVERNORATES.map((g) => ({
  code: provinceCode(g.isoCode),
  nameEn: g.name,
  nameAr: g.nameAr,
  fee: { "EG-ALX": 1_500, "EG-GZ": 0 }[g.isoCode] ?? null,
}));

function backend(start: FeeRow[]) {
  const state = { rows: start };
  const server = fakeBackend(({ method, path, body }) => {
    if (path !== PATH) return undefined;
    if (method === "POST") {
      const sent = (body as { fees: { code: string; fee: number | null }[] }).fees;
      state.rows = state.rows.map((row) => ({
        ...row,
        fee: sent.find((s) => s.code === row.code)?.fee ?? null,
      }));
    }
    return { status: 200, body: { fees: state.rows } };
  });
  return { ...server, state };
}

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <DeliveryFeesPage />
    </>,
  );
  await screen.findByText("Delivery fees");
  return user;
}

const box = (name: string) => screen.getByLabelText<HTMLInputElement>(`Fee for ${name}`);

describe("the Delivery fees page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is in the admin menu as Delivery fees", () => {
    expect(config.label).toBe("Delivery fees");
  });

  it("says it is loading, then lists the 27 with their Arabic names and fees", async () => {
    globalThis.fetch = backend(START).fetch;
    render(<DeliveryFeesPage />);
    expect(screen.getByText("Loading the delivery fees…")).toBeTruthy();
    cleanup();
    await open(backend(START));
    expect(screen.getAllByRole("row")).toHaveLength(28);
    expect(screen.getByText("الإسكندرية").getAttribute("lang")).toBe("ar");
    expect(box("Alexandria").value).toBe("1500");
    expect(box("Giza").value).toBe("0");
    expect(box("Luxor").value).toBe("");
    expect(box("Luxor").placeholder).toBe("No fee");
    expect(screen.getByText("2 of 27 with a fee")).toBeTruthy();
    // 0 is free.
    expect(screen.getAllByText("Free")).toHaveLength(1);
  });

  it("says when the fees could not be loaded", async () => {
    const server = backend(START);
    server.failing.push(`GET ${PATH}`);
    globalThis.fetch = server.fetch;
    render(<DeliveryFeesPage />);
    expect(
      await screen.findByText(
        "The delivery fees could not be loaded. Reload the page to try again.",
      ),
    ).toBeTruthy();
  });

  it("keeps digits only, counts the fees as they are typed, and saves them all at once", async () => {
    const server = backend(START);
    const user = await open(server);
    await user.type(box("Luxor"), "1,8a00");
    expect(box("Luxor").value).toBe("1800");
    expect(screen.getByText("3 of 27 with a fee")).toBeTruthy();
    await user.clear(box("Alexandria"));
    expect(screen.getByText("2 of 27 with a fee")).toBeTruthy();
    expect(server.changes()).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Delivery fees saved")).toBeTruthy();
    const [saved] = server.changes();
    const fees = (saved?.body as { fees: { code: string; fee: number | null }[] }).fees;
    expect(fees).toHaveLength(27);
    expect(fees.filter((f) => f.fee !== null)).toEqual([
      { code: "eg-gz", fee: 0 },
      { code: "eg-lx", fee: 1_800 },
    ]);
  });

  it("shows the backend's message when it refuses, and keeps what was typed", async () => {
    const server = backend(START);
    const user = await open(server);
    server.failing.push(`POST ${PATH}`);
    await user.type(box("Luxor"), "100001");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(server.refusal.message)).toBeTruthy();
    expect(box("Luxor").value).toBe("100001");
  });
});

describe("feeOf", () => {
  it("reads an empty box as no fee, and digits as whole pounds", () => {
    expect(feeOf("")).toBeNull();
    expect(feeOf("0")).toBe(0);
    expect(feeOf("1500")).toBe(1_500);
  });
});
