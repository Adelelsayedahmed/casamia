/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import type { CustomSizeRule } from "../../lib/custom-size-rules";
import CustomSizeRulesPage, { config } from "../custom-size-rules/page";

// T081, FR-012: the "Custom size rules" page (option A, a list with a side panel). The backend's
// routes are played by a stand-in that keeps what it was sent.
const PATH = "/admin/custom-size-rules";

const SOFA: CustomSizeRule = {
  id: "csrule_sofa",
  name: "Sofa",
  measure: "volume",
  price_method: "straight_line",
  length_min_cm: 130,
  length_max_cm: 320,
  width_min_cm: 75,
  width_max_cm: 120,
  height_min_cm: 65,
  height_max_cm: 100,
  product_count: 9,
};
const MATTRESS: CustomSizeRule = {
  ...SOFA,
  id: "csrule_mattress",
  name: "Mattress",
  measure: "area",
  price_method: "next_size_up",
  length_min_cm: 70,
  length_max_cm: 300,
  width_min_cm: 70,
  width_max_cm: 300,
  height_min_cm: null,
  height_max_cm: null,
  product_count: 1,
};
const SPARE: CustomSizeRule = { ...MATTRESS, id: "csrule_spare", name: "Topper", product_count: 0 };

function backend(start: CustomSizeRule[]) {
  const state = { rules: start };
  const server = fakeBackend(({ method, path, body }) => {
    const id = path.slice(PATH.length + 1);
    if (method === "GET") return { status: 200, body: { custom_size_rules: state.rules } };
    if (method === "DELETE") {
      state.rules = state.rules.filter((rule) => rule.id !== id);
      return { status: 200, body: { id, deleted: true } };
    }
    const sent = { height_min_cm: null, height_max_cm: null, ...(body as object) };
    const saved = { product_count: 0, id: "csrule_new", ...sent } as CustomSizeRule;
    state.rules = id
      ? state.rules.map((rule) => (rule.id === id ? { ...rule, ...sent } : rule))
      : [...state.rules, saved];
    return { status: 200, body: { custom_size_rule: saved } };
  });
  return { ...server, state };
}

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <CustomSizeRulesPage />
    </>,
  );
  await screen.findByText("Custom size rules");
  return user;
}
type User = Awaited<ReturnType<typeof open>>;

const rows = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .slice(0, 4)
        .map((cell) => [...cell.childNodes].map((n) => n.textContent).join(" | ")),
    );
const menu = async (user: User, name: string) => {
  await user.click(screen.getByRole("button", { name: `Edit or delete ${name}` }));
  return screen.findByRole("menu");
};
const edit = async (user: User, name: string) => {
  await user.click(within(await menu(user, name)).getByRole("menuitem", { name: "Edit" }));
  return screen.findByRole("dialog", { name: `Edit rule: ${name}` });
};
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const type = async (user: User, name: string, text: string) => {
  await user.clear(field(name));
  await user.type(field(name), text);
};
const choose = async (user: User, name: string, option: string) => {
  await user.click(screen.getByRole("combobox", { name }));
  await user.click(await screen.findByRole("option", { name: option }));
};
const press = (user: User, name: string) => user.click(screen.getByRole("button", { name }));
const closed = () =>
  waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });

describe("the Custom size rules page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is in the admin menu as Custom size rules", () => {
    expect(config.label).toBe("Custom size rules");
  });

  it("says it is loading, then lists each rule with its sizes, price and products", async () => {
    globalThis.fetch = backend([MATTRESS, SOFA]).fetch;
    render(<CustomSizeRulesPage />);
    expect(screen.getByText("Loading the rules…")).toBeTruthy();
    await screen.findByText("Custom size rules");
    expect(rows()).toEqual([
      ["Mattress", "Width 70–300 cm | Length 70–300 cm", "Next standard size up", "1 product"],
      [
        "Sofa",
        "Length 130–320 cm | Width (depth) 75–120 cm | Height 65–100 cm",
        "Straight line between sizes",
        "9 products",
      ],
    ]);
  });

  it("says when the rules cannot be loaded, and when there are none", async () => {
    const server = backend([]);
    server.failing.push(`GET ${PATH}`);
    globalThis.fetch = server.fetch;
    const { unmount } = render(<CustomSizeRulesPage />);
    await screen.findByText("The rules could not be loaded. Reload the page to try again.");
    unmount();
    await open(backend([]));
    expect(
      screen.getByText("No rules yet. Products are sold in their standard sizes only."),
    ).toBeTruthy();
  });

  it("opens a rule in the side panel, saves it, and shows the change", async () => {
    const server = backend([SOFA]);
    const user = await open(server);
    await edit(user, "Sofa");
    expect(field("Name").value).toBe("Sofa");
    expect(screen.getByRole("combobox", { name: "The customer sets" }).textContent).toBe(
      "Length, width and height",
    );
    expect(field("Smallest width, cm").value).toBe("75");
    expect(screen.getByText("Width (depth)")).toBeTruthy();
    expect([field("Biggest height, cm").min, field("Biggest height, cm").step]).toEqual(["1", "1"]);
    expect(screen.getByText("Used by 9 products. A change applies to them at once.")).toBeTruthy();

    await type(user, "Biggest length, cm", "400");
    await press(user, "Save");
    await screen.findByText("Sofa rule saved");
    await closed();
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: `${PATH}/csrule_sofa`,
        search: "",
        body: {
          name: "Sofa",
          measure: "volume",
          price_method: "straight_line",
          length_min_cm: 130,
          length_max_cm: 400,
          width_min_cm: 75,
          width_max_cm: 120,
          height_min_cm: 65,
          height_max_cm: 100,
        },
      },
    ]);
    expect(rows()[0]?.[1]).toContain("Length 130–400 cm");
  });

  it("adds a rule by area, which has no height", async () => {
    const server = backend([]);
    const user = await open(server);
    await press(user, "Add rule");
    await screen.findByRole("dialog", { name: "Add rule" });
    await type(user, "Name", "Topper");
    await type(user, "Smallest height, cm", "5");
    await choose(user, "The customer sets", "Width and length");
    expect(screen.queryByLabelText("Smallest height, cm")).toBeNull();
    await choose(user, "Price of a custom size", "Next standard size up");
    for (const [name, cm] of [
      ["Smallest width, cm", "70"],
      ["Biggest width, cm", "200"],
      ["Smallest length, cm", "150"],
      ["Biggest length, cm", "220"],
    ] as const) {
      await type(user, name, cm);
    }
    await press(user, "Save");
    await screen.findByText("Topper rule saved");
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: PATH,
        search: "",
        body: {
          name: "Topper",
          measure: "area",
          price_method: "next_size_up",
          width_min_cm: 70,
          width_max_cm: 200,
          length_min_cm: 150,
          length_max_cm: 220,
        },
      },
    ]);
    expect(rows()).toEqual([
      ["Topper", "Width 70–200 cm | Length 150–220 cm", "Next standard size up", "0 products"],
    ]);
  });

  it("does not save a rule with an empty limit", async () => {
    const server = backend([SOFA]);
    const user = await open(server);
    await edit(user, "Sofa");
    await user.clear(field("Biggest length, cm"));
    await press(user, "Save");
    expect(server.changes()).toEqual([]);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("keeps the panel open with what was typed when the backend refuses", async () => {
    const server = backend([SOFA]);
    server.refusal.message = "Invalid request: The smallest width is above the biggest";
    server.failing.push(`POST ${PATH}/csrule_sofa`);
    const user = await open(server);
    await edit(user, "Sofa");
    await type(user, "Smallest width, cm", "200");
    await press(user, "Save");
    await screen.findByText("Invalid request: The smallest width is above the biggest");
    expect(field("Smallest width, cm").value).toBe("200");
    await press(user, "Cancel");
    await closed();
    expect(rows()[0]?.[1]).toContain("Width (depth) 75–120 cm"); // nothing changed
  });

  it("deletes a rule no product uses, after asking", async () => {
    const server = backend([SOFA, SPARE]);
    const user = await open(server);
    const remove = async () => {
      await user.click(
        within(await menu(user, "Topper")).getByRole("menuitem", { name: "Delete" }),
      );
      await screen.findByText("Delete the Topper rule?");
    };
    await remove();
    await press(user, "Cancel");
    expect(server.changes()).toEqual([]);
    await remove();
    await press(user, "Delete");
    await screen.findByText("Topper rule deleted");
    expect(server.changes().map((c) => [c.method, c.path])).toEqual([
      ["DELETE", `${PATH}/csrule_spare`],
    ]);
    expect(rows().map(([name]) => name)).toEqual(["Sofa"]);
  });

  it("does not offer to delete a rule in use, and shows why when one was picked meanwhile", async () => {
    const server = backend([SOFA, SPARE]);
    const user = await open(server);
    const item = within(await menu(user, "Sofa")).getByRole("menuitem", { name: "Delete" });
    expect(item.getAttribute("aria-disabled")).toBe("true");
    await user.keyboard("{Escape}");

    server.refusal.message = "Used by 1 product";
    server.failing.push(`DELETE ${PATH}/csrule_spare`);
    await user.click(within(await menu(user, "Topper")).getByRole("menuitem", { name: "Delete" }));
    await screen.findByText("Delete the Topper rule?");
    await press(user, "Delete");
    await screen.findByText("Used by 1 product");
    expect(rows()).toHaveLength(2);
  });
});
