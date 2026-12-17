/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { toast, Toaster } from "@medusajs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { ALT_MAX } from "../../../lib/alt-text";
import CategoryImageWidget, { config } from "../category-image";

// T151, data-model D2 and D3: the category photo panel in the admin. The backend's admin routes
// it calls (read the category, upload, set or delete the photo, save the metadata) are played by
// a small stand-in that keeps what was saved, so each test can look at the calls and the result.
const ID = "pcat_living";
const living = { id: ID } as HttpTypes.AdminProductCategory;
const SAVED = "Photo and homepage section saved";

interface Photo {
  id: string;
  url: string;
  file_id: string;
  alt_en: string;
  alt_ar: string;
}
interface Call {
  method: string;
  path: string;
  body: unknown;
}

const savedPhoto: Photo = {
  id: "catimg_1",
  url: "http://localhost:9000/static/1-v4-living.jpg",
  file_id: "1-v4-living.jpg",
  alt_en: "A living room in soft daylight",
  alt_ar: "غرفة معيشة في ضوء النهار الهادئ",
};

/** The backend's admin routes, as far as the panel uses them. */
function backend(start: { photo?: Photo; metadata?: Record<string, unknown> }) {
  const state = { photo: start.photo ?? null, metadata: start.metadata ?? null };
  const calls: Call[] = [];
  const failing: string[] = [];
  const reply = (status: number, body: unknown) =>
    Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) } as Response);

  const fetch = jest.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
    const { pathname } = new URL(input as string, "http://localhost:9000"); // the panel sends paths
    const method = init.method ?? "GET";
    const body: unknown =
      typeof init.body === "string" ? JSON.parse(init.body) : (init.body ?? null);
    calls.push({ method, path: pathname, body });
    if (failing.includes(`${method} ${pathname}`)) return reply(500, { message: "unavailable" });

    if (method === "GET" && pathname === `/admin/product-categories/${ID}`) {
      return reply(200, {
        product_category: { id: ID, metadata: state.metadata, category_image: state.photo },
      });
    }
    if (method === "POST" && pathname === "/admin/uploads") {
      const file = (body as FormData).get("files") as File;
      const id = `new-${file.name}`;
      return reply(200, { files: [{ id, url: `http://localhost:9000/static/${id}` }] });
    }
    if (method === "POST" && pathname === "/admin/category-images") {
      const { url, file_id, alt_en, alt_ar } = body as Omit<Photo, "id">;
      state.photo = { id: state.photo?.id ?? "catimg_2", url, file_id, alt_en, alt_ar };
      return reply(200, { category_image: state.photo });
    }
    if (method === "DELETE" && pathname === `/admin/category-images/${String(state.photo?.id)}`) {
      state.photo = null;
      return reply(200, { deleted: true });
    }
    if (method === "DELETE" && pathname.startsWith("/admin/uploads/")) {
      return reply(200, { id: pathname.split("/").at(-1), object: "file", deleted: true });
    }
    if (method === "POST" && pathname === `/admin/product-categories/${ID}`) {
      state.metadata = (body as { metadata: Record<string, unknown> }).metadata;
      return reply(200, { product_category: { id: ID } });
    }
    return reply(404, { message: `${method} ${pathname} is not a route` });
  });

  /** The calls that change something, in order. */
  const changes = () => calls.filter((c) => c.method !== "GET");
  return { state, fetch, failing, changes };
}

const photo = new File(["photo"], "study.jpg", { type: "image/jpeg" });
const createObjectURL = jest.fn(() => "blob:chosen-photo");
const revokeObjectURL = jest.fn();

/** Medusa's own page keeps what it reads in one query store, which every widget shares. */
let medusaQueries: QueryClient;
/** What Medusa's category page has read: the category itself, for its cards and Metadata form. */
const medusaCategory = ["categories", "detail", ID];

/** Draws the panel inside a category page of Medusa's admin. */
const inPage = (panel: ReactNode) =>
  render(<QueryClientProvider client={medusaQueries}>{panel}</QueryClientProvider>);

/** Opens the panel with the page's messages and waits for the saved photo to load. */
async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  inPage(
    <>
      <Toaster />
      <CategoryImageWidget data={living} />
    </>,
  );
  await screen.findByText("Photo and homepage");
  return user;
}

const fileInput = () => screen.getByLabelText<HTMLInputElement>(/^(Upload|Replace) photo$/);
const section = () => screen.getByRole("combobox", { name: "Homepage section" });
const shownPhoto = () =>
  screen.getByRole<HTMLImageElement>("img", { name: "The category's photo" });

describe("the category photo panel", () => {
  // jsdom lacks what the page's select list and messages use from a real browser.
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    globalThis.ResizeObserver = class {
      observe() {
        return undefined;
      }
      unobserve() {
        return undefined;
      }
      disconnect() {
        return undefined;
      }
    };
  });
  beforeEach(() => {
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    medusaQueries = new QueryClient();
  });
  // The messages live in one store for the whole file; each test starts without any.
  afterEach(() => {
    act(() => {
      toast.dismiss();
    });
  });

  it("sits at the top of the category page's right column, beside the details (option A)", () => {
    expect(config.zone).toBe("product_category.details.side.before");
  });

  it("says it is loading, then shows the saved photo, alt text and homepage section", async () => {
    globalThis.fetch = backend({ photo: savedPhoto, metadata: { home_section: "rooms" } }).fetch;
    inPage(<CategoryImageWidget data={living} />);
    expect(screen.getByText("Loading the photo…")).toBeTruthy();

    expect((await screen.findByRole<HTMLImageElement>("img")).src).toBe(savedPhoto.url);
    expect(screen.getByLabelText<HTMLInputElement>("Alt text, English").value).toBe(
      savedPhoto.alt_en,
    );
    const arabic = screen.getByLabelText<HTMLInputElement>("Alt text, Arabic");
    expect([arabic.value, arabic.dir, arabic.lang]).toEqual([savedPhoto.alt_ar, "rtl", "ar"]);
    expect(section().textContent).toBe("Rooms");
    expect(fileInput().accept).toBe("image/jpeg,image/png,image/webp");
    expect(screen.getByText("Replace photo")).toBeTruthy();
  });

  it("lists the homepage sections of data-model D3, and None", async () => {
    const user = await open(backend({}));
    expect(section().textContent).toBe("None (not on the homepage)");
    await user.click(section());
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "None (not on the homepage)",
      "Rooms",
      "Storage",
      "For the table",
      "Textiles & Decor",
      "Mattresses banner",
    ]);
    // A category's place and whether it shows are set in Medusa's own pages.
    expect(screen.queryByLabelText("Place in the order")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("shows None for a section it does not know", async () => {
    await open(backend({ metadata: { home_section: "garden" } }));
    expect(section().textContent).toBe("None (not on the homepage)");
  });

  it("uploads a first photo with its alt text, showing it before it is saved", async () => {
    const server = backend({});
    const user = await open(server);
    expect(screen.getByText("No photo")).toBeTruthy();
    expect(screen.queryByLabelText("Alt text, English")).toBeNull();

    await user.upload(fileInput(), photo);
    expect(shownPhoto().src).toBe("blob:chosen-photo");
    await user.type(screen.getByLabelText("Alt text, English"), "A desk by a window");
    await user.type(screen.getByLabelText("Alt text, Arabic"), "مكتب بجوار نافذة");
    expect(server.changes()).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);
    const [upload, set, ...more] = server.changes();
    expect((upload?.body as FormData).get("files")).toBe(photo);
    expect(set).toEqual({
      method: "POST",
      path: "/admin/category-images",
      body: {
        category_id: ID,
        url: "http://localhost:9000/static/new-study.jpg",
        file_id: "new-study.jpg",
        alt_en: "A desk by a window",
        alt_ar: "مكتب بجوار نافذة",
      },
    });
    expect(more).toEqual([]);
    expect(shownPhoto().src).toBe("http://localhost:9000/static/new-study.jpg");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:chosen-photo");
  });

  it("replaces the photo with a new file and keeps the alt text", async () => {
    const server = backend({ photo: savedPhoto });
    const user = await open(server);
    await user.upload(fileInput(), photo);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);

    expect(server.changes().map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST /admin/uploads",
      "POST /admin/category-images",
    ]);
    expect(server.state.photo).toEqual({
      ...savedPhoto,
      url: "http://localhost:9000/static/new-study.jpg",
      file_id: "new-study.jpg",
    });
  });

  it("ignores a file choice that comes back empty, as when the choice is cancelled", async () => {
    const server = backend({ photo: savedPhoto });
    await open(server);
    fireEvent.change(fileInput()); // the browser's own empty file list
    expect(shownPhoto().src).toBe(savedPhoto.url);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("removes the photo on Save", async () => {
    const server = backend({ photo: savedPhoto, metadata: { home_section: "rooms" } });
    const user = await open(server);
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText("No photo")).toBeTruthy();
    expect(screen.queryByLabelText("Alt text, English")).toBeNull();
    expect(screen.getByText("Upload photo")).toBeTruthy();
    expect(server.changes()).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);
    expect(server.changes()).toEqual([
      { method: "DELETE", path: `/admin/category-images/${savedPhoto.id}`, body: null },
    ]);
    expect(server.state.photo).toBeNull();
    expect(server.state.metadata).toEqual({ home_section: "rooms" });
  });

  it("uploads a chosen file after Remove was pressed", async () => {
    const server = backend({ photo: savedPhoto });
    const user = await open(server);
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.upload(fileInput(), photo);
    expect(shownPhoto().src).toBe("blob:chosen-photo");

    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);
    expect(server.changes().map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST /admin/uploads",
      "POST /admin/category-images",
    ]);
  });

  it.each([
    ["English", { alt_en: "A sofa in daylight" }],
    ["Arabic", { alt_ar: "كنبة في ضوء النهار" }],
  ])("saves new %s alt text for the same photo", async (language, alt) => {
    const server = backend({ photo: savedPhoto });
    const user = await open(server);
    const input = screen.getByLabelText(`Alt text, ${language}`);
    await user.clear(input);
    await user.type(input, Object.values(alt).join(""));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);

    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: "/admin/category-images",
        body: {
          category_id: ID,
          url: savedPhoto.url,
          file_id: savedPhoto.file_id,
          alt_en: savedPhoto.alt_en,
          alt_ar: savedPhoto.alt_ar,
          ...alt,
        },
      },
    ]);
  });

  it.each([
    [
      "Storage",
      { photo: savedPhoto, metadata: { home_section: "rooms", note: "kept" } },
      "storage",
    ],
    ["None (not on the homepage)", { metadata: { home_section: "storage", note: "kept" } }, ""],
  ])(
    "saves the homepage section %s and keeps the rest of the metadata",
    async (label, start, stored) => {
      const server = backend(start);
      const user = await open(server);
      await user.click(section());
      await user.click(await screen.findByRole("option", { name: label }));
      await user.click(screen.getByRole("button", { name: "Save" }));
      await screen.findByText(SAVED);

      expect(server.changes()).toEqual([
        {
          method: "POST",
          path: `/admin/product-categories/${ID}`,
          body: { metadata: { home_section: stored, note: "kept" } },
        },
      ]);
      expect(section().textContent).toBe(label);
    },
  );

  it("keeps metadata changed in Medusa's own Metadata form while the panel was open", async () => {
    const server = backend({ photo: savedPhoto, metadata: { home_section: "rooms" } });
    const user = await open(server);
    // The owner saves Medusa's Metadata form; Medusa replaces the whole metadata.
    server.state.metadata = { home_section: "rooms", hidden: true };
    await user.click(section());
    await user.click(await screen.findByRole("option", { name: "Storage" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);

    expect(server.state.metadata).toEqual({ home_section: "storage", hidden: true });
  });

  it("makes Medusa's own cards on the page read the category again after Save", async () => {
    medusaQueries.setQueryData(medusaCategory, { product_category: { id: ID, metadata: {} } });
    const server = backend({ photo: savedPhoto, metadata: { home_section: "rooms" } });
    const user = await open(server);
    expect(medusaQueries.getQueryState(medusaCategory)?.isInvalidated).toBe(false);
    await user.click(section());
    await user.click(await screen.findByRole("option", { name: "Storage" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);

    expect(medusaQueries.getQueryState(medusaCategory)?.isInvalidated).toBe(true);
  });

  it(`takes alt text up to the backend's ${String(ALT_MAX)} characters`, async () => {
    await open(backend({ photo: savedPhoto }));
    expect(ALT_MAX).toBe(300);
    for (const language of ["English", "Arabic"]) {
      expect(screen.getByLabelText<HTMLInputElement>(`Alt text, ${language}`).maxLength).toBe(300);
    }
  });

  it("sends nothing when Save is pressed without a change", async () => {
    const server = backend({ photo: savedPhoto, metadata: { home_section: "rooms" } });
    const user = await open(server);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(SAVED);
    expect(server.changes()).toEqual([]);
  });

  it("says so when the photo cannot be loaded", async () => {
    const server = backend({ photo: savedPhoto });
    server.failing.push(`GET /admin/product-categories/${ID}`);
    globalThis.fetch = server.fetch;
    inPage(<CategoryImageWidget data={living} />);
    expect(
      await screen.findByText("The photo could not be loaded. Reload the page to try again."),
    ).toBeTruthy();
  });

  it("deletes the new file again when its photo cannot be saved", async () => {
    const server = backend({});
    server.failing.push("POST /admin/category-images");
    const user = await open(server);
    await user.upload(fileInput(), photo);
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Not saved. Check the connection and try again.")).toBeTruthy();
    expect(server.changes().map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST /admin/uploads",
      "POST /admin/category-images",
      "DELETE /admin/uploads/new-study.jpg",
    ]);
  });

  it("still says the save failed when the new file cannot be deleted either", async () => {
    const server = backend({});
    server.failing.push("POST /admin/category-images", "DELETE /admin/uploads/new-study.jpg");
    const user = await open(server);
    await user.upload(fileInput(), photo);
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Not saved. Check the connection and try again.")).toBeTruthy();
    expect(server.changes().at(-1)).toMatchObject({ method: "DELETE" });
  });

  it("says so when saving fails, and keeps what was typed", async () => {
    medusaQueries.setQueryData(medusaCategory, { product_category: { id: ID, metadata: {} } });
    const server = backend({ photo: savedPhoto });
    server.failing.push("POST /admin/category-images");
    const user = await open(server);
    const english = screen.getByLabelText<HTMLInputElement>("Alt text, English");
    await user.type(english, " by a window");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Not saved. Check the connection and try again.")).toBeTruthy();
    expect(english.value).toBe(`${savedPhoto.alt_en} by a window`);
    expect(server.state.photo).toEqual(savedPhoto);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(false);
    // Part of a save may have gone through, so Medusa's own cards read the category again too.
    expect(medusaQueries.getQueryState(medusaCategory)?.isInvalidated).toBe(true);
  });
});
