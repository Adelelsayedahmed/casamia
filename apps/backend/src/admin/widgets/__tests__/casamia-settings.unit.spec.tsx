/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CasamiaSettingsWidget, { config } from "../casamia-settings";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T045, D24: the "Casamia settings" panel on the Store page. The backend's route is played by a
// stand-in that keeps the address, trimmed and in lower case as the backend does.
// Feature 004 T070 (D34, Adel's pick A, 25 Dec 2026): the share a payment request offers and the
// days its link works. Feature 005 T070 (D40, FR-026): the consultations held at the same time; since
// the review of 26 Dec 2026, only what was changed here is sent.
const PATH = "/admin/casamia-settings";
interface Saved {
  ordersEmail: string | null;
  paymentSharePercent: number | null;
  paymentLinkDays: number | null;
  consultationsAtOnce: number | null;
}

function backend(start: string | null) {
  const state = {
    email: start,
    share: null as number | null,
    days: null as number | null,
    atOnce: null as number | null,
  };
  const server = fakeBackend(({ method, path, body }) => {
    if (path !== PATH) return undefined;
    if (method === "POST") {
      // As the backend: what is left out stays, and an address is a text, never null.
      const saved = body as Partial<Saved>;
      if (saved.ordersEmail === null) return { status: 400, body: { message: "Not a text" } };
      const sent = saved.ordersEmail?.trim().toLowerCase();
      if (sent !== undefined) state.email = sent === "" ? null : sent;
      if (saved.paymentSharePercent !== undefined) state.share = saved.paymentSharePercent;
      if (saved.paymentLinkDays !== undefined) state.days = saved.paymentLinkDays;
      if (saved.consultationsAtOnce !== undefined) state.atOnce = saved.consultationsAtOnce;
    }
    return {
      status: 200,
      body: {
        ordersEmail: state.email,
        paymentSharePercent: state.share,
        paymentLinkDays: state.days,
        consultationsAtOnce: state.atOnce,
      },
    };
  });
  return { ...server, state };
}

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <CasamiaSettingsWidget />
    </>,
  );
  await screen.findByLabelText("Email for orders");
  return user;
}

const field = () => screen.getByLabelText<HTMLInputElement>("Email for orders");

describe("the Casamia settings panel", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is on the Store page", () => {
    expect(config.zone).toBe("store.details.after");
  });

  it("says it is loading, then shows the address, empty when none is set", async () => {
    globalThis.fetch = backend(null).fetch;
    render(<CasamiaSettingsWidget />);
    expect(screen.getByText("Loading the settings…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" }).hasAttribute("disabled")).toBe(true);
    cleanup();
    await open(backend(null));
    expect(field().value).toBe("");
    expect(screen.getByText(/Empty: the owner's account email/)).toBeTruthy();
  });

  it("says when the settings could not be loaded", async () => {
    const server = backend(null);
    server.failing.push(`GET ${PATH}`);
    globalThis.fetch = server.fetch;
    render(<CasamiaSettingsWidget />);
    expect(
      await screen.findByText("The settings could not be loaded. Reload the page to try again."),
    ).toBeTruthy();
  });

  it("saves the address as the backend keeps it, and clears it when emptied", async () => {
    const server = backend("team@example.com");
    const user = await open(server);
    expect(field().value).toBe("team@example.com");
    await user.clear(field());
    await user.type(field(), " Orders@Casamia.example ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Settings saved")).toBeTruthy();
    expect(field().value).toBe("orders@casamia.example");

    await user.clear(field());
    await user.click(screen.getByRole("button", { name: "Save" }));
    // An email field drops the spaces around what is typed.
    expect(server.changes().map((c) => c.body)).toEqual([
      { ordersEmail: "Orders@Casamia.example" },
      { ordersEmail: "" },
    ]);
    expect(server.state.email).toBeNull();
  });

  it("shows and saves the share to ask for and the days a link works", async () => {
    const server = backend("team@example.com");
    server.state.share = 25;
    const user = await open(server);
    const share = screen.getByLabelText<HTMLInputElement>("Share to ask for (%)");
    const days = screen.getByLabelText<HTMLInputElement>("Days a payment link works");
    expect([share.value, days.value]).toEqual(["25", ""]);
    expect(screen.getByText(/1 to 100\. .* Empty: 30$/)).toBeTruthy();
    expect(screen.getByText("1 to 30. Empty: 7")).toBeTruthy();
    await user.clear(share);
    await user.type(days, " 3 ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Settings saved")).toBeTruthy();
    expect(days.value).toBe("3");
    expect(server.changes().map((c) => c.body)).toEqual([
      { paymentSharePercent: null, paymentLinkDays: 3 },
    ]);
  });

  it("leaves what someone else saved meanwhile, and shows it", async () => {
    const server = backend(null);
    const user = await open(server);
    server.state.email = "team@example.com";
    server.state.share = 40;
    const days = screen.getByLabelText<HTMLInputElement>("Days a payment link works");
    await user.type(days, "3");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Settings saved")).toBeTruthy();
    expect(server.state).toMatchObject({ email: "team@example.com", share: 40, days: 3 });
    expect(field().value).toBe("team@example.com");
    expect(screen.getByLabelText<HTMLInputElement>("Share to ask for (%)").value).toBe("40");
  });

  it("never sends an address that was never set, in a new shop", async () => {
    const server = backend(null);
    const user = await open(server);
    const save = screen.getByRole("button", { name: "Save" });
    await user.click(save);
    await user.type(screen.getByLabelText("Consultations at the same time"), "2");
    await user.click(save);
    // Typed and taken away again: as it was.
    await user.type(field(), "team@example.com");
    await user.clear(field());
    await user.click(save);
    expect(server.changes().map((c) => c.body)).toEqual([{}, { consultationsAtOnce: 2 }, {}]);
  });

  it("shows and saves how many consultations are held at the same time", async () => {
    const server = backend(null);
    server.state.atOnce = 2;
    const user = await open(server);
    const atOnce = screen.getByLabelText<HTMLInputElement>("Consultations at the same time");
    expect(atOnce.value).toBe("2");
    expect(
      screen.getByText(/1 to 20\. .* once that many are confirmed for it\. Empty: 1$/),
    ).toBeTruthy();
    await user.clear(atOnce);
    await user.type(atOnce, "3");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Settings saved")).toBeTruthy();
    expect(atOnce.value).toBe("3");
    expect(server.state).toMatchObject({ atOnce: 3, share: null, days: null });
  });

  it("sends what is not a number as typed, for the backend to refuse", async () => {
    const server = backend(null);
    const user = await open(server);
    server.failing.push(`POST ${PATH}`);
    await user.type(screen.getByLabelText("Share to ask for (%)"), "12.5");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(server.refusal.message)).toBeTruthy();
    expect(server.changes()[0]?.body).toMatchObject({ paymentSharePercent: "12.5" });
  });

  it("shows the backend's message when it refuses", async () => {
    const server = backend(null);
    const user = await open(server);
    server.failing.push(`POST ${PATH}`);
    await user.type(field(), "team.example.com");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(server.refusal.message)).toBeTruthy();
    expect(field().value).toBe("team.example.com");
  });
});
