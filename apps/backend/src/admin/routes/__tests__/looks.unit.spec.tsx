/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Look } from "../../lib/looks";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import LooksPage, { config } from "../looks/page";

// T115, data-model.md D14: the "Looks" page (option A, a full window, Adel, 17 Dec 2026). The
// backend's routes are played by a stand-in that keeps what it was sent.
const PRODUCTS = [
  ["sofa", "Nile sofa", "published"],
  ["table", "Dokki coffee table", "published"],
  ["set", "Sinai dining set", "published"],
  ["stool", "Old stool", "draft"],
].map(([id, title, status]) => ({
  id: id as string,
  title: title as string,
  status: status as string,
  thumbnail: id === "stool" ? null : `http://localhost:9000/static/${String(id)}.jpg`,
}));
const ROOMS = [
  { id: "living", name: "Living" },
  { id: "dining", name: "Dining" },
];
const pin = (x: number, y: number, product_id: string) => ({ x, y, product_id });
const photo = {
  id: "catimg_1",
  url: "http://localhost:9000/static/lake.jpg",
  file_id: "lake.jpg",
  alt_en: "A room by a lake",
  alt_ar: "غرفة على بحيرة",
};

type Body = Pick<Look, "name" | "name_ar" | "hidden" | "pins"> & { category_id: string | null };
const lookOf = (id: string, body: Body, kept: Look["photo"]): Look => ({
  id,
  name: body.name.trim(),
  name_ar: body.name_ar,
  hidden: body.hidden,
  category: ROOMS.find((room) => room.id === body.category_id) ?? null,
  photo: kept,
  pins: body.pins,
  products: PRODUCTS.filter((p) => body.pins.some((placed) => placed.product_id === p.id)),
});
const lake = lookOf(
  "look_lake",
  {
    name: "The lakeside living room",
    name_ar: "غرفة على البحيرة",
    hidden: false,
    category_id: "living",
    pins: [pin(495, 700, "sofa"), pin(605, 820, "table"), pin(700, 820, "table")],
  },
  photo,
);
const plain = lookOf(
  "look_plain",
  { name: "Plain", name_ar: "", hidden: true, category_id: null, pins: [pin(1, 1, "sofa")] },
  null,
);

function backend(start: Look[] = [lake, plain]) {
  const state = { looks: start };
  const server = fakeBackend(({ method, path, body }) => {
    if (path === "/admin/shop-order") return { status: 200, body: { products: PRODUCTS } };
    if (path === "/admin/product-categories") {
      return { status: 200, body: { product_categories: ROOMS } };
    }
    if (path === "/admin/look-order") {
      const { look_ids } = body as { look_ids: string[] };
      state.looks = look_ids.map((id) => state.looks.find((look) => look.id === id) as Look);
      return { status: 200, body: { looks: state.looks } };
    }
    if (path === "/admin/uploads" && method === "POST") {
      return { status: 200, body: { files: [{ id: "new.jpg", url: "http://localhost/new.jpg" }] } };
    }
    if (path === "/admin/category-images") {
      const { look_id, ...saved } = body as { look_id: string } & Omit<typeof photo, "id">;
      state.looks = state.looks.map((look) =>
        look.id === look_id ? { ...look, photo: { id: "catimg_2", ...saved } } : look,
      );
      return { status: 200, body: {} };
    }
    if (path === "/admin/looks" && method === "GET") {
      return { status: 200, body: { looks: state.looks } };
    }
    if (path === "/admin/looks") {
      const look = lookOf("look_new", body as Body, null);
      state.looks = [...state.looks, look];
      return { status: 200, body: { look } };
    }
    const id = path.replace("/admin/looks/", "");
    const found = state.looks.find((look) => look.id === id);
    if (found === undefined) return undefined;
    if (method === "DELETE") {
      state.looks = state.looks.filter((look) => look.id !== id);
      return { status: 200, body: { id, deleted: true } };
    }
    const look = lookOf(id, body as Body, found.photo);
    state.looks = state.looks.map((old) => (old.id === id ? look : old));
    return { status: 200, body: { look } };
  });
  return { ...server, state };
}

async function open(server = backend()) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <>
      <Toaster />
      <LooksPage />
    </>,
  );
  await screen.findByText("Looks");
  return { user, server };
}
/** The looks' rows; behind a window they are out of reach, so hidden ones are counted too. */
const rows = () =>
  within(screen.getByRole("list", { name: "Looks", hidden: true })).getAllByRole("listitem", {
    hidden: true,
  });
const names = () => rows().map((li) => within(li).getByText(/room|Plain|New/).textContent);

/** Opens a look's window, or a new one's. */
async function edit(name: string | null, server = backend()) {
  const page = await open(server);
  if (name === null) await page.user.click(screen.getByRole("button", { name: "Add a look" }));
  else {
    await page.user.click(screen.getByRole("button", { name: `Edit or delete ${name}` }));
    await page.user.click(await screen.findByRole("menuitem", { name: "Edit" }));
  }
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByLabelText("Room");
  return { ...page, dialog };
}
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const save = () => screen.getByRole("button", { name: "Save" });
const pins = () => screen.queryAllByRole("button", { name: /, pin \d of \d$/ });
const places = () => pins().map((p) => [p.getAttribute("aria-label"), p.style.left, p.style.top]);
const photoFrame = () => screen.getByTestId("look-photo");
/** jsdom has no pointer events, so a mouse event of that name stands in. */
const pointer = (on: HTMLElement | Window, name: string, clientX: number, clientY: number) =>
  fireEvent(on, new MouseEvent(name, { bubbles: true, clientX, clientY }));
const file = new File(["photo"], "new.jpg", { type: "image/jpeg" });

describe("the Looks page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:chosen", revoke: () => undefined });
    // A frame of 1600 × 900 at 100, 50: jsdom lays nothing out.
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 50,
      width: 1600,
      height: 900,
    } as DOMRect);
  });
  beforeEach(dismissMessages);
  afterEach(dismissMessages);

  it("is in the admin menu as Looks", () => {
    expect(config.label).toBe("Looks");
  });

  it("says it is loading, then lists the looks with their pieces, pins and whether they show", async () => {
    globalThis.fetch = backend().fetch;
    render(<LooksPage />);
    expect(screen.getByText("Loading the looks…")).toBeTruthy();
    await screen.findByText("Looks");
    expect(within(rows()[0] as HTMLElement).getByText("2 pieces, 3 pins")).toBeTruthy();
    expect(within(rows()[0] as HTMLElement).getByText("Shown")).toBeTruthy();
    expect(rows()[0]?.querySelector("img")?.src).toBe(photo.url);
    expect(within(rows()[1] as HTMLElement).getByText("1 piece, 1 pin")).toBeTruthy();
    expect(within(rows()[1] as HTMLElement).getByText("Hidden")).toBeTruthy();
    expect(within(rows()[1] as HTMLElement).getByText("No photo")).toBeTruthy();
  });

  it("says a shown look without a photo does not show yet", async () => {
    await open(backend([{ ...plain, hidden: false }]));
    expect(screen.getByText("Needs a photo")).toBeTruthy();
  });

  it("says so when there are none, and when they cannot be loaded", async () => {
    await open(backend([]));
    expect(screen.getByText("No looks yet.")).toBeTruthy();
    const server = backend();
    server.failing.push("GET /admin/looks");
    globalThis.fetch = server.fetch;
    render(<LooksPage />);
    await screen.findByText("The looks could not be loaded. Reload the page to try again.");
  });

  describe("the order", () => {
    it("is saved when a row is dropped in another place", async () => {
      const { server } = await open();
      const [first, second] = rows() as [HTMLElement, HTMLElement];
      const dataTransfer = { effectAllowed: "" };
      fireEvent.dragStart(second, { dataTransfer });
      fireEvent.dragOver(first);
      fireEvent.drop(first);
      fireEvent.dragEnd(second);
      await waitFor(() => {
        expect(names()).toEqual(["Plain", "The lakeside living room"]);
      });
      expect(server.changes()).toMatchObject([
        { path: "/admin/look-order", body: { look_ids: ["look_plain", "look_lake"] } },
      ]);
    });

    it("is not saved when a row is dropped where it was, or something else is dropped", async () => {
      const { server } = await open();
      const [first] = rows() as [HTMLElement];
      fireEvent.drop(first);
      fireEvent.dragStart(first, { dataTransfer: {} });
      fireEvent.drop(first);
      expect(server.changes()).toEqual([]);
    });

    it("changes by keyboard, from the row's menu", async () => {
      const { user, server } = await open();
      const menu = async (name: string) => {
        await user.click(screen.getByRole("button", { name: `Edit or delete ${name}` }));
        return screen.findAllByRole("menuitem");
      };
      const off = (items: HTMLElement[]) =>
        items.filter((i) => i.hasAttribute("data-disabled")).map((i) => i.textContent);
      expect(off(await menu("The lakeside living room"))).toEqual(["Move up"]);
      await user.click(screen.getByRole("menuitem", { name: "Move down" }));
      await waitFor(() => {
        expect(names()).toEqual(["Plain", "The lakeside living room"]);
      });
      expect(off(await menu("The lakeside living room"))).toEqual(["Move down"]);
      await user.click(screen.getByRole("menuitem", { name: "Move up" }));
      await waitFor(() => {
        expect(names()).toEqual(["The lakeside living room", "Plain"]);
      });
      expect(server.changes()).toHaveLength(2);
    });

    it("goes back when it cannot be saved", async () => {
      const server = backend();
      server.failing.push("POST /admin/look-order");
      const { user } = await open(server);
      await user.click(screen.getByRole("button", { name: "Edit or delete Plain" }));
      await user.click(await screen.findByRole("menuitem", { name: "Move up" }));
      await screen.findByText(server.refusal.message);
      expect(names()).toEqual(["The lakeside living room", "Plain"]);
    });
  });

  describe("deleting", () => {
    it("asks first, then deletes", async () => {
      const { user, server } = await open();
      const ask = async () => {
        await user.click(screen.getByRole("button", { name: "Edit or delete Plain" }));
        await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
        return screen.findByRole("alertdialog");
      };
      await user.click(within(await ask()).getByRole("button", { name: "Cancel" }));
      expect(server.changes()).toEqual([]);
      await user.click(within(await ask()).getByRole("button", { name: "Delete" }));
      await screen.findByText("Plain deleted");
      expect(names()).toEqual(["The lakeside living room"]);
    });

    it("says so when it cannot", async () => {
      const server = backend();
      server.failing.push("DELETE /admin/looks/look_plain");
      const { user } = await open(server);
      await user.click(screen.getByRole("button", { name: "Edit or delete Plain" }));
      await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
      await user.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
      );
      await screen.findByText(server.refusal.message);
      expect(names()).toHaveLength(2);
    });
  });

  describe("a look's window", () => {
    it("shows the look as it was saved", async () => {
      await edit("The lakeside living room");
      expect(field("Name, English").value).toBe("The lakeside living room");
      const arabic = field("Name, Arabic");
      expect([arabic.value, arabic.dir, arabic.lang]).toEqual(["غرفة على البحيرة", "rtl", "ar"]);
      expect(screen.getByRole("combobox", { name: "Room" }).textContent).toBe("Living");
      expect(field("Alt text, English").value).toBe("A room by a lake");
      expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
      expect(places()).toEqual([
        ["Nile sofa, pin 1 of 1", "49.5%", "70%"],
        ["Dokki coffee table, pin 1 of 2", "60.5%", "82%"],
        ["Dokki coffee table, pin 2 of 2", "70%", "82%"],
      ]);
      // Each piece once, with its pins; a line joins a product's pins.
      expect(screen.getByText("2 pins")).toBeTruthy();
      expect(photoFrame().querySelectorAll("path")).toHaveLength(1);
    });

    it("makes a new look: a photo, a pin where the photo is clicked, its names and room", async () => {
      const { user, server, dialog } = await edit(null);
      expect(screen.queryByTestId("look-photo")).toBeNull(); // nothing to pin yet
      expect(within(dialog).getByText("No photo")).toBeTruthy();
      await user.upload(field("Upload photo"), file);
      expect(photoFrame().querySelector("img")?.src).toBe("blob:chosen");

      fireEvent.click(photoFrame(), { clientX: 900, clientY: 680 });
      const search = screen.getByRole("searchbox", { name: "Search your products" });
      expect(document.activeElement).toBe(search);
      await user.type(search, "dining");
      expect(
        within(screen.getByRole("group", { name: "Pick a product" }))
          .getAllByRole("button")
          .map((b) => b.textContent),
      ).toEqual(["Sinai dining set"]);
      await user.keyboard("{Enter}"); // the first one found
      expect(places()).toEqual([["Sinai dining set, pin 1 of 1", "50%", "70%"]]);

      await user.type(field("Name, English"), "New room");
      await user.type(field("Name, Arabic"), "غرفة جديدة");
      await user.type(field("Alt text, English"), "A table");
      await user.click(screen.getByRole("combobox", { name: "Room" }));
      await user.click(await screen.findByRole("option", { name: "Dining" }));
      await user.click(save());
      await screen.findByText("New room saved");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(server.changes().map(({ path }) => path)).toEqual([
        "/admin/looks",
        "/admin/uploads",
        "/admin/category-images",
      ]);
      expect(server.changes()[0]?.body).toEqual({
        name: "New room",
        name_ar: "غرفة جديدة",
        category_id: "dining",
        hidden: false,
        pins: [pin(500, 700, "set")],
      });
      expect(server.changes()[2]?.body).toEqual({
        look_id: "look_new",
        url: "http://localhost/new.jpg",
        file_id: "new.jpg",
        alt_en: "A table",
        alt_ar: "",
      });
      expect(names()).toContain("New room");
    });

    it("offers the look's own pieces first, so a set's next pin is two clicks", async () => {
      const { user } = await edit("The lakeside living room");
      fireEvent.click(photoFrame(), { clientX: 260, clientY: 140 });
      const picker = screen.getByRole("group", { name: "Pick a product" });
      expect(
        within(picker)
          .getAllByRole("button")
          .map((b) => b.textContent),
      ).toEqual(["Nile sofa", "Dokki coffee table", "Sinai dining set", "Old stoolNot published"]);
      expect(within(picker).getByText("Already in this look")).toBeTruthy();
      await user.click(within(picker).getByRole("button", { name: "Dokki coffee table" }));
      expect(screen.queryByRole("group", { name: "Pick a product" })).toBeNull();
      expect(places().at(-1)).toEqual(["Dokki coffee table, pin 3 of 3", "10%", "10%"]);
      expect(document.activeElement).toBe(pins().at(-1));
    });

    it("says when no product matches, and closes the search on Escape or Cancel", async () => {
      const { user } = await edit("The lakeside living room");
      fireEvent.click(photoFrame(), { clientX: 1500, clientY: 800 });
      await user.keyboard("piano{Enter}");
      expect(screen.getByText("No product matches.")).toBeTruthy();
      expect(pins()).toHaveLength(3);
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("group", { name: "Pick a product" })).toBeNull();
      expect(screen.getByRole("dialog")).toBeTruthy(); // the window stays
    });

    it("places and moves a pin with the keyboard alone", async () => {
      const { user } = await edit("The lakeside living room");
      await user.click(screen.getByRole("button", { name: "Add a pin" }));
      await user.keyboard("nile{Enter}");
      const added = () => places().at(-1)?.slice(1);
      expect(added()).toEqual(["50%", "50%"]); // the middle of the photo
      await user.keyboard(
        "{ArrowRight}{ArrowRight}{ArrowDown}{Shift>}{ArrowLeft}{ArrowUp}{/Shift}",
      );
      expect(added()).toEqual(["51.9%", "50.9%"]);
      await user.keyboard("{Delete}");
      expect(pins()).toHaveLength(3);
    });

    it("keeps a pin on the photo", async () => {
      const { user } = await edit("Plain");
      await user.upload(field("Upload photo"), file);
      pins()[0]?.focus();
      await user.keyboard("{ArrowLeft}{ArrowUp}");
      expect(places()[0]?.slice(1)).toEqual(["0%", "0%"]);
      await user.keyboard("a"); // any other key does nothing
      expect(pins()).toHaveLength(1);
    });

    it("moves a pin by dragging it, and does not open it", async () => {
      await edit("The lakeside living room");
      const sofa = pins()[0] as HTMLElement;
      pointer(sofa, "pointerdown", 892, 680);
      pointer(window, "pointermove", 893, 681); // a hand is never quite still
      expect(places()[0]?.slice(1)).toEqual(["49.5%", "70%"]);
      pointer(window, "pointermove", 1700, 5);
      pointer(window, "pointerup", 1700, 5);
      fireEvent.click(sofa);
      expect(places()[0]?.slice(1)).toEqual(["100%", "0%"]);
      expect(screen.queryByRole("button", { name: "Remove pin" })).toBeNull();
      pointer(window, "pointermove", 500, 500); // let go
      expect(places()[0]?.slice(1)).toEqual(["100%", "0%"]);
    });

    it("removes one pin from the photo, or a piece with all of its pins", async () => {
      const { user } = await edit("The lakeside living room");
      const second = pins()[2] as HTMLElement;
      await user.click(second);
      await user.click(screen.getByRole("button", { name: "Remove pin" }));
      expect(places().map(([name]) => name)).toEqual([
        "Nile sofa, pin 1 of 1",
        "Dokki coffee table, pin 1 of 1",
      ]);
      await user.click(pins()[0] as HTMLElement);
      await user.click(pins()[0] as HTMLElement); // a second click closes it
      expect(screen.queryByRole("button", { name: "Remove pin" })).toBeNull();
      await user.click(screen.getByRole("button", { name: "Remove Dokki coffee table" }));
      expect(pins()).toHaveLength(1);
    });

    it("replaces the photo and keeps the pins", async () => {
      const { user, server } = await edit("The lakeside living room");
      await user.upload(field("Replace photo"), file);
      expect(pins()).toHaveLength(3);
      await user.click(screen.getByRole("switch", { name: "Hidden from the shop" }));
      await user.click(save());
      await screen.findByText("The lakeside living room saved");
      expect(server.state.looks[0]).toMatchObject({
        hidden: true,
        photo: { file_id: "new.jpg", alt_en: "A room by a lake" },
      });
    });

    it("takes the room away, and says which piece the shop does not show yet", async () => {
      const { user, server } = await edit("The lakeside living room");
      await user.click(screen.getByRole("combobox", { name: "Room" }));
      await user.click(await screen.findByRole("option", { name: "None" }));
      await user.click(screen.getByRole("button", { name: "Add a pin" }));
      await user.keyboard("stool{Enter}");
      expect(screen.getByText("1 pin, not published")).toBeTruthy();
      await user.click(save());
      await screen.findByText("The lakeside living room saved");
      expect(server.state.looks[0]?.category).toBeNull();
    });

    it("needs an English name", async () => {
      const { user, server } = await edit("Plain");
      await user.clear(field("Name, English"));
      expect((save() as HTMLButtonElement).disabled).toBe(true);
      await user.type(field("Name, English"), "  ");
      expect((save() as HTMLButtonElement).disabled).toBe(true);
      expect(server.changes()).toEqual([]);
    });

    it("keeps everything when it cannot be saved, and makes a new look only once", async () => {
      const server = backend([]);
      server.failing.push("POST /admin/category-images");
      const { user } = await edit(null, server);
      await user.upload(field("Upload photo"), file);
      await user.type(field("Name, English"), "New room");
      await user.click(save());
      await screen.findByText(server.refusal.message);
      expect(field("Name, English").value).toBe("New room");

      server.failing.length = 0;
      await user.click(save());
      await screen.findByText("New room saved");
      expect(server.state.looks).toHaveLength(1);
      expect(server.state.looks[0]?.photo?.url).toBe("http://localhost/new.jpg");
    });

    it("closes at once when nothing has changed, and asks before losing changes", async () => {
      const { user, server } = await edit("Plain");
      await user.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("dialog")).toBeNull();

      await user.click(screen.getByRole("button", { name: "Edit or delete Plain" }));
      await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
      await user.type(await screen.findByLabelText("Name, English"), "er");
      await user.keyboard("{Escape}");
      const leave = await screen.findByRole("alertdialog");
      await user.click(within(leave).getByRole("button", { name: "Keep editing" }));
      expect(field("Name, English").value).toBe("Plainer");
      await user.click(screen.getByRole("button", { name: "Cancel" }));
      await user.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Leave" }),
      );
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(server.changes()).toEqual([]);
    });

    it("says so when the products and rooms cannot be loaded", async () => {
      const server = backend();
      server.failing.push("GET /admin/shop-order");
      const { user } = await open(server);
      await user.click(screen.getByRole("button", { name: "Add a look" }));
      await screen.findByText("The products could not be loaded. Close this window to try again.");
    });
  });
});
