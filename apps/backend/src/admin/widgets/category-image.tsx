// The category photo panel (data-model D2, D3), at the top of the right column of a category's
// page in the admin, beside its details (option A, Adel, 12 Dec 2026). It sets the category's
// photo with its English and Arabic alt text, and the homepage section the category appears in.
// Nothing changes until Save. The admin is served by the backend, so the calls go to its own
// /admin routes with the owner's session.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Container, Heading, Input, Label, Select, Text, toast } from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";

/** data-model D3, with the words the owner sees. "none" is stored as "" (not on the homepage). */
export const SECTIONS = [
  { value: "none", label: "None (not on the homepage)" },
  { value: "rooms", label: "Rooms" },
  { value: "storage", label: "Storage" },
  { value: "table", label: "For the table" },
  { value: "textiles_decor", label: "Textiles & Decor" },
  { value: "mattress_banner", label: "Mattresses banner" },
] as const;

/** The longest alt text the route takes (api/admin/category-images/validators.ts). */
export const ALT_MAX = 300;

/** Where Medusa's own category pages keep the categories they read (its dashboard's query key). */
const MEDUSA_CATEGORIES = ["categories"];

interface Photo {
  id: string;
  url: string;
  file_id: string;
  alt_en: string;
  alt_ar: string;
}

interface Saved {
  photo: Photo | null;
  metadata: Record<string, unknown>;
}

const FIELDS = [
  "id,metadata,category_image.id,category_image.url,category_image.file_id",
  "category_image.alt_en,category_image.alt_ar",
].join(",");

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { credentials: "include", ...init });
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${path}: ${String(response.status)}`);
  return (await response.json()) as T;
}

const send = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

async function load(categoryId: string): Promise<Saved> {
  const { product_category: category } = await call<{
    product_category: { metadata: Record<string, unknown> | null; category_image?: Photo | null };
  }>(`/admin/product-categories/${categoryId}?fields=${FIELDS}`);
  return { photo: category.category_image ?? null, metadata: category.metadata ?? {} };
}

const sectionOf = (metadata: Record<string, unknown>): string =>
  SECTIONS.find((s) => s.value === metadata.home_section)?.value ?? "none";

interface Change {
  file: File | null;
  removed: boolean;
  altEn: string;
  altAr: string;
}

/**
 * A new file replaces the photo (the route deletes the old file); Remove deletes it. A new file
 * whose photo cannot be saved is deleted again, so no file stays in storage without its photo.
 */
async function savePhoto(categoryId: string, current: Photo | null, change: Change) {
  const alt = { alt_en: change.altEn, alt_ar: change.altAr };
  if (change.file) {
    const form = new FormData();
    form.append("files", change.file);
    const { files } = await call<{ files: { id: string; url: string }[] }>("/admin/uploads", {
      method: "POST",
      body: form,
    });
    const [file] = files as [{ id: string; url: string }];
    try {
      await call(
        "/admin/category-images",
        send({ category_id: categoryId, url: file.url, file_id: file.id, ...alt }),
      );
    } catch (error) {
      // Settled, not awaited as is: a failed clean-up must not hide why the save failed.
      await Promise.allSettled([call(`/admin/uploads/${file.id}`, { method: "DELETE" })]);
      throw error;
    }
    return;
  }
  if (current === null) return;
  if (change.removed) {
    await call(`/admin/category-images/${current.id}`, { method: "DELETE" });
    return;
  }
  if (change.altEn !== current.alt_en || change.altAr !== current.alt_ar) {
    await call(
      "/admin/category-images",
      send({ category_id: categoryId, url: current.url, file_id: current.file_id, ...alt }),
    );
  }
}

const CategoryImageWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProductCategory>) => {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [failed, setFailed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [removed, setRemoved] = useState(false);
  const [altEn, setAltEn] = useState("");
  const [altAr, setAltAr] = useState("");
  const [section, setSection] = useState("none");
  const [saving, setSaving] = useState(false);

  const show = (next: Saved) => {
    setSaved(next);
    setFile(null);
    setRemoved(false);
    setAltEn(next.photo?.alt_en ?? "");
    setAltAr(next.photo?.alt_ar ?? "");
    setSection(sectionOf(next.metadata));
  };

  useEffect(() => {
    void load(data.id).then(show, () => {
      setFailed(true);
    });
  }, [data.id]);

  // A chosen file is shown before it is saved; its address is let go when it changes.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (preview !== null) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  if (saved === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The photo could not be loaded. Reload the page to try again."
            : "Loading the photo…"}
        </Text>
      </Container>
    );
  }

  const shown = file ? preview : removed ? null : (saved.photo?.url ?? null);

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = (event.target.files as FileList).item(0);
    if (chosen !== null) {
      setFile(chosen);
      setRemoved(false);
    }
  };

  const remove = () => {
    setFile(null);
    setRemoved(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await savePhoto(data.id, saved.photo, { file, removed, altEn, altAr });
      if (section !== sectionOf(saved.metadata)) {
        // Medusa replaces a category's whole metadata on save, so the section goes onto the
        // metadata stored now: it may have changed in Medusa's own Metadata form since the panel
        // opened, and those changes must stay.
        const { metadata: stored } = await load(data.id);
        const metadata = { ...stored, home_section: section === "none" ? "" : section };
        await call(`/admin/product-categories/${data.id}`, send({ metadata }));
      }
      show(await load(data.id));
      toast.success("Photo and homepage section saved");
    } catch {
      toast.error("Not saved. Check the connection and try again.");
    } finally {
      setSaving(false);
      // Medusa's own cards on this page (Metadata among them) read the category again, so they
      // show what was saved and its Metadata form does not write back an old section.
      void queryClient.invalidateQueries({ queryKey: MEDUSA_CATEGORIES });
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Photo and homepage</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          How this category shows on the storefront.
        </Text>
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        {shown === null ? (
          <div className="bg-ui-bg-subtle text-ui-fg-muted flex aspect-[4/3] items-center justify-center rounded-md">
            <Text size="small">No photo</Text>
          </div>
        ) : (
          <img
            src={shown}
            alt="The category's photo"
            className="aspect-[4/3] w-full rounded-md object-cover"
          />
        )}
        <div className="flex gap-x-2">
          <Button asChild variant="secondary" size="small">
            <label htmlFor={`photo-${data.id}`}>
              {shown === null ? "Upload photo" : "Replace photo"}
            </label>
          </Button>
          <input
            id={`photo-${data.id}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={choose}
          />
          {shown !== null && (
            <Button variant="secondary" size="small" onClick={remove}>
              Remove
            </Button>
          )}
        </div>
        {shown !== null && (
          <>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor={`alt-en-${data.id}`} size="small" weight="plus">
                Alt text, English
              </Label>
              <Input
                id={`alt-en-${data.id}`}
                maxLength={ALT_MAX}
                value={altEn}
                onChange={(event) => {
                  setAltEn(event.target.value);
                }}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor={`alt-ar-${data.id}`} size="small" weight="plus">
                Alt text, Arabic
              </Label>
              <Input
                id={`alt-ar-${data.id}`}
                dir="rtl"
                lang="ar"
                maxLength={ALT_MAX}
                value={altAr}
                onChange={(event) => {
                  setAltAr(event.target.value);
                }}
              />
            </div>
          </>
        )}
        <div className="flex flex-col gap-y-2">
          <Label htmlFor={`section-${data.id}`} size="small" weight="plus">
            Homepage section
          </Label>
          <Select value={section} onValueChange={setSection}>
            <Select.Trigger id={`section-${data.id}`}>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {SECTIONS.map((s) => (
                <Select.Item key={s.value} value={s.value}>
                  {s.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
      </div>
      <div className="flex justify-end px-6 py-4">
        <Button size="small" isLoading={saving} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "product_category.details.side.before" });

export default CategoryImageWidget;
