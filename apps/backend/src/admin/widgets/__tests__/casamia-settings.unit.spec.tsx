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
const PATH = "/admin/casamia-settings";

function backend(start: string | null) {
  const state = { email: start };
  const server = fakeBackend(({ method, path, body }) => {
    if (path !== PATH) return undefined;
    if (method === "POST") {
      const sent = (body as { ordersEmail: string }).ordersEmail.trim().toLowerCase();
      state.email = sent === "" ? null : sent;
    }
    return { status: 200, body: { ordersEmail: state.email } };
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
    expect(await screen.findByText("Email for orders saved")).toBeTruthy();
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
