/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ALT_MAX } from "../../../lib/alt-text";
import FabricPhotoWidget, { config } from "../fabric-photo";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T018, data-model D9: the fabric photo panel on the page of a value of the fabric library, the
// shared option the store remembers (Adel, 19 Dec 2026). The backend's store, value, upload and
// photo routes are played by a stand-in that keeps what was saved.
const OPTION = "opt_fabric";
const VALUE = "optval_velvet";
const velvet = {
  id: VALUE,
  value: "Velvet",
  option_id: OPTION,
} as HttpTypes.AdminProductOptionValue;
const SAVED = "Fabric photo saved";

interface Photo {
  id: string;
  url: string;
  file_id: string;
  alt_en: string;
  alt_ar: string;
}

const savedPhoto: Photo = {
  id: "catimg_velvet",
  url: "http://localhost:9000/static/f-velvet.jpg",
  file_id: "f-velvet.jpg",
  alt_en: "Moss green velvet",
  alt_ar: "قطيفة خضراء",
};

/** The store as the admin reads it: by default it remembers this value's option as its fabric
 * library, beside its other notes. */
const rememberingOption = [
  { id: "store", metadata: { seeded_at: "2026-12-15", fabric_option_id: OPTION } },
];

function backend(start: { photo?: Photo; stores?: unknown[] }) {
  const state = { photo: start.photo ?? null };
  const server = fakeBackend(({ method, path, body }) => {
    if (method === "GET" && path === "/admin/stores") {
      return { status: 200, body: { stores: start.stores ?? rememberingOption } };
    }
    if (method === "GET" && path === `/admin/product-options/${OPTION}/values/${VALUE}`) {
      return {
        status: 200,
        body: { product_option_value: { id: VALUE, category_image: state.photo } },
      };
    }
    if (method === "POST" && path === "/admin/uploads") {
      const file = (body as FormData).get("files") as File;
      return {
        status: 200,
        body: {
          files: [{ id: `new-${file.name}`, url: `http://localhost:9000/static/new-${file.name}` }],
        },
      };
    }
    if (method === "POST" && path === "/admin/category-images") {
      const { url, file_id, alt_en, alt_ar } = body as Photo;
      state.photo = { id: state.photo?.id ?? "catimg_new", url, file_id, alt_en, alt_ar };
      return { status: 200, body: { category_image: state.photo } };
    }
    if (method === "DELETE" && path === `/admin/category-images/${String(state.photo?.id)}`) {
      state.photo = null;
      return { status: 200, body: { deleted: true } };
    }
    if (method === "DELETE" && path.startsWith("/admin/uploads/")) {
      return { status: 200, body: { deleted: true } };
    }
    return undefined;
  });
  return { ...server, state };
}

const swatch = new File(["photo"], "boucle.jpg", { type: "image/jpeg" });
const createObjectURL = jest.fn(() => "blob:chosen-photo");
const revokeObjectURL = jest.fn();

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <FabricPhotoWidget data={velvet} />
    </>,
  );
  await screen.findByText("Fabric photo");
  return user;
}

const fileInput = () => screen.getByLabelText<HTMLInputElement>(/^(Upload|Replace) photo$/);
const shownPhoto = () => screen.getByRole<HTMLImageElement>("img", { name: "The fabric's photo" });
const saveButton = () => screen.getByRole("button", { name: "Save" });

describe("the fabric photo panel", () => {
  beforeAll(() => {
    browserShims({ create: createObjectURL, revoke: revokeObjectURL });
  });
  beforeEach(() => {
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
  });
  afterEach(dismissMessages);

  it("sits on an option value's page", () => {
    expect(config.zone).toBe("product_option_value.details.after");
  });

  it("says it is loading, then shows the fabric's photo and descriptions", async () => {
    const server = backend({ photo: savedPhoto });
    globalThis.fetch = server.fetch;
    render(<FabricPhotoWidget data={velvet} />);
    expect(screen.getByText("Loading the fabric's photo…")).toBeTruthy();

    expect((await screen.findByRole<HTMLImageElement>("img")).src).toBe(savedPhoto.url);
    // Which option is the fabric library, then the value's photo: only the fields shown.
    expect(server.calls.map((c) => c.search)).toEqual([
      "?fields=id,metadata",
      "?fields=id,*category_image",
    ]);
    expect(screen.getByLabelText<HTMLInputElement>("Description, English").value).toBe(
      savedPhoto.alt_en,
    );
    const arabic = screen.getByLabelText<HTMLInputElement>("Description, Arabic");
    expect([arabic.value, arabic.dir, arabic.lang, arabic.maxLength]).toEqual([
      savedPhoto.alt_ar,
      "rtl",
      "ar",
      ALT_MAX,
    ]);
    expect(ALT_MAX).toBe(300);
    expect(fileInput().accept).toBe("image/jpeg,image/png,image/webp");
  });

  it.each([
    ["another option's value", [{ id: "store", metadata: { fabric_option_id: "opt_size" } }]],
    ["a store that remembers no fabric library", [{ id: "store", metadata: null }]],
    ["a store with other notes only", [{ id: "store", metadata: { seeded_at: "2026-12-15" } }]],
    ["a backend with no store", []],
  ])("shows nothing on %s, asking only for the store", async (_, stores) => {
    const server = backend({ stores });
    globalThis.fetch = server.fetch;
    const { container } = render(<FabricPhotoWidget data={velvet} />);
    await waitFor(() => {
      expect(container.textContent).toBe("");
    });
    expect(server.calls).toHaveLength(1);
  });

  it("shows nothing for a value without its option", async () => {
    const server = backend({});
    globalThis.fetch = server.fetch;
    const { container } = render(<FabricPhotoWidget data={{ id: VALUE, value: "Velvet" }} />);
    await waitFor(() => {
      expect(container.textContent).toBe("");
    });
    expect(server.calls).toEqual([]);
  });

  it("uploads a first photo with its descriptions, owned by the fabric", async () => {
    const server = backend({});
    const user = await open(server);
    expect(screen.getByText("No photo")).toBeTruthy();
    expect(screen.queryByLabelText("Description, English")).toBeNull();

    await user.upload(fileInput(), swatch);
    expect(shownPhoto().src).toBe("blob:chosen-photo");
    await user.type(screen.getByLabelText("Description, English"), "Ivory bouclé");
    await user.type(screen.getByLabelText("Description, Arabic"), "بوكليه عاجي");
    await user.click(saveButton());
    await screen.findByText(SAVED);

    const [upload, set, ...more] = server.changes();
    expect((upload?.body as FormData).get("files")).toBe(swatch);
    expect(set?.body).toEqual({
      option_value_id: VALUE,
      url: "http://localhost:9000/static/new-boucle.jpg",
      file_id: "new-boucle.jpg",
      alt_en: "Ivory bouclé",
      alt_ar: "بوكليه عاجي",
    });
    expect(more).toEqual([]);
    expect(shownPhoto().src).toBe("http://localhost:9000/static/new-boucle.jpg");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:chosen-photo");
  });

  it("saves new descriptions for the same photo", async () => {
    const server = backend({ photo: savedPhoto });
    const user = await open(server);
    const english = screen.getByLabelText("Description, English");
    await user.clear(english);
    await user.type(english, "Deep green velvet");
    await user.click(saveButton());
    await screen.findByText(SAVED);

    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: "/admin/category-images",
        search: "",
        body: {
          option_value_id: VALUE,
          url: savedPhoto.url,
          file_id: savedPhoto.file_id,
          alt_en: "Deep green velvet",
          alt_ar: savedPhoto.alt_ar,
        },
      },
    ]);
  });

  it("removes the photo on Save", async () => {
    const server = backend({ photo: savedPhoto });
    const user = await open(server);
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText("No photo")).toBeTruthy();
    await user.click(saveButton());
    await screen.findByText(SAVED);

    expect(server.changes().map((c) => `${c.method} ${c.path}`)).toEqual([
      `DELETE /admin/category-images/${savedPhoto.id}`,
    ]);
    expect(screen.getByText("Upload photo")).toBeTruthy();
  });

  it("ignores a file choice that comes back empty, and sends nothing without a change", async () => {
    const server = backend({ photo: savedPhoto });
    const user = await open(server);
    fireEvent.change(fileInput());
    expect(shownPhoto().src).toBe(savedPhoto.url);
    await user.click(saveButton());
    await screen.findByText(SAVED);
    expect(server.changes()).toEqual([]);
  });

  it("uploads a file chosen after Remove was pressed", async () => {
    const server = backend({ photo: savedPhoto });
    const user = await open(server);
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.upload(fileInput(), swatch);
    await user.click(saveButton());
    await screen.findByText(SAVED);
    expect(server.changes().map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST /admin/uploads",
      "POST /admin/category-images",
    ]);
  });

  it("shows the server's message when it refuses, and deletes the new file again", async () => {
    const server = backend({});
    server.failing.push("POST /admin/category-images");
    const user = await open(server);
    await user.upload(fileInput(), swatch);
    await user.click(saveButton());

    expect(await screen.findByText(server.refusal.message)).toBeTruthy();
    expect(server.changes().map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST /admin/uploads",
      "POST /admin/category-images",
      "DELETE /admin/uploads/new-boucle.jpg",
    ]);
    expect(saveButton().hasAttribute("disabled")).toBe(false);
  });

  it("says so when the photo cannot be loaded", async () => {
    const server = backend({ photo: savedPhoto });
    server.failing.push(`GET /admin/product-options/${OPTION}/values/${VALUE}`);
    globalThis.fetch = server.fetch;
    render(<FabricPhotoWidget data={velvet} />);
    expect(
      await screen.findByText(
        "The fabric's photo could not be loaded. Reload the page to try again.",
      ),
    ).toBeTruthy();
  });
});
