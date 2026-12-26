/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CustomSizeRuleWidget, { config } from "../product-size-rule";
import { browserShims, dismissMessages, fakeBackend, InMedusa } from "./jsdom";

// T081, FR-014: the "Custom size rule" panel on a product's page. The backend's routes are played
// by a stand-in that keeps the rule picked.
const ID = "prod_nile";
const nile = { id: ID } as HttpTypes.AdminProduct;
const PATH = `/admin/products/${ID}/custom-size-rule`;
const RULES = [
  {
    id: "csrule_mattress",
    name: "Mattress",
    measure: "area",
    price_method: "next_size_up",
    width_min_cm: 70,
    width_max_cm: 300,
    length_min_cm: 70,
    length_max_cm: 300,
    height_min_cm: null,
    height_max_cm: null,
  },
  {
    id: "csrule_sofa",
    name: "Sofa",
    measure: "volume",
    price_method: "straight_line",
    width_min_cm: 75,
    width_max_cm: 120,
    length_min_cm: 130,
    length_max_cm: 320,
    height_min_cm: 65,
    height_max_cm: 100,
  },
];
const size = (title: string, sides: (number | null)[]) => ({
  title,
  length: sides[0] ?? null,
  width: sides[1] ?? null,
  height: sides[2] ?? null,
});
const SIZES = [size("220 cm", [220, 95, 80]), size("260 cm", [260, 95, 80])];

function backend(rule: string | null, variants = SIZES) {
  const state = { rule };
  const server = fakeBackend(({ method, path, body }) => {
    if (path === "/admin/custom-size-rules") {
      return { status: 200, body: { custom_size_rules: RULES } };
    }
    if (path === `/admin/products/${ID}`) {
      const custom_size_rule = state.rule === null ? null : { id: state.rule };
      return { status: 200, body: { product: { id: ID, custom_size_rule, variants } } };
    }
    if (method !== "POST" || path !== PATH) return undefined;
    state.rule = (body as { rule_id: string | null }).rule_id;
    return { status: 200, body: { rule_id: state.rule } };
  });
  return { ...server, state };
}

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <InMedusa>
      <Toaster />
      <CustomSizeRuleWidget data={nile} />
    </InMedusa>,
  );
  await screen.findByText("Custom size rule");
  return user;
}
const rule = () => screen.getByRole("combobox", { name: "Rule" });
const pick = async (user: Awaited<ReturnType<typeof open>>, name: string) => {
  await user.click(rule());
  await user.click(await screen.findByRole("option", { name }));
};
const save = (user: Awaited<ReturnType<typeof open>>) =>
  user.click(screen.getByRole("button", { name: "Save" }));

describe("the Custom size rule panel", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("sits in the right column of a product's page", () => {
    expect(config.zone).toBe("product.details.side.after");
  });

  it("says it is loading, then shows None for a product without a rule", async () => {
    globalThis.fetch = backend(null).fetch;
    render(<CustomSizeRuleWidget data={nile} />, { wrapper: InMedusa });
    expect(await screen.findByText("Loading the custom size rule…")).toBeTruthy();
    await screen.findByText("Custom size rule");
    expect(rule().textContent).toBe("None");
    expect(screen.getByText("Customers can buy only the standard sizes.")).toBeTruthy();
  });

  it("says when it cannot be loaded", async () => {
    const server = backend(null);
    server.failing.push(`GET /admin/products/${ID}`);
    globalThis.fetch = server.fetch;
    render(<CustomSizeRuleWidget data={nile} />, { wrapper: InMedusa });
    await screen.findByText(
      "The custom size rule could not be loaded. Reload the page to try again.",
    );
  });

  it("picks a rule, saying what it lets customers set, and goes back to None", async () => {
    const server = backend(null);
    const user = await open(server);
    await pick(user, "Sofa");
    expect(
      screen.getByText(
        "Customers can set: Length 130–320 cm, Width (depth) 75–120 cm, Height 65–100 cm. " +
          "The price moves in a straight line between this product's sizes.",
      ),
    ).toBeTruthy();
    expect(server.changes()).toEqual([]); // nothing until Save
    await save(user);
    await screen.findByText("Custom size rule saved");
    await pick(user, "None");
    await save(user);
    expect(server.changes().map((c) => c.body)).toEqual([
      { rule_id: "csrule_sofa" },
      { rule_id: null },
    ]);
  });

  it("shows why a product cannot take a rule, until another is picked", async () => {
    const server = backend("csrule_mattress", [size("220 cm", [220, 95, null])]);
    const user = await open(server);
    expect(screen.getByText(/The price is that of this product's next size up\.$/)).toBeTruthy();
    const why = 'Not saved: The Sofa rule needs a height on every size. Missing on "220 cm".';
    server.refusal.message = why;
    server.failing.push(`POST ${PATH}`);
    await pick(user, "Sofa");
    await save(user);
    expect((await screen.findByText(why)).closest("[role=alert]")).not.toBeNull();
    await pick(user, "Mattress");
    expect(screen.queryByText(why)).toBeNull();
    expect(server.state.rule).toBe("csrule_mattress");
  });

  it("names the sizes added since that still have no measurements", async () => {
    const waiting = [size("300 cm", []), size("340 cm", [])];
    const user = await open(backend("csrule_sofa", [...SIZES, ...waiting]));
    expect(
      screen.getByText("Not counted yet, until you type their measurements: 300 cm, 340 cm."),
    ).toBeTruthy();
    await pick(user, "None");
    expect(screen.queryByText(/Not counted yet/)).toBeNull();
  });
});
