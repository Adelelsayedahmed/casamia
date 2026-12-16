// The category photo panel (data-model D2, D3), at the top of the right column of a category's
// page in the admin, beside its details (option A, Adel, 12 Dec 2026). It sets the category's
// photo with its English and Arabic alt text, and the homepage section the category appears in.
// Nothing changes until Save.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Container, Heading, Label, Select, Text, toast } from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { type Photo, savePhoto } from "../lib/photo";
import { PhotoField, usePhotoDraft } from "../lib/photo-field";
import { call, send } from "../lib/request";

/** data-model D3, with the words the owner sees. "none" is stored as "" (not on the homepage). */
export const SECTIONS = [
  { value: "none", label: "None (not on the homepage)" },
  { value: "rooms", label: "Rooms" },
  { value: "storage", label: "Storage" },
  { value: "table", label: "For the table" },
  { value: "textiles_decor", label: "Textiles & Decor" },
  { value: "mattress_banner", label: "Mattresses banner" },
] as const;

/** Where Medusa's own category pages keep the categories they read (its dashboard's query key). */
const MEDUSA_CATEGORIES = ["categories"];

interface Saved {
  photo: Photo | null;
  metadata: Record<string, unknown>;
}

const FIELDS = [
  "id,metadata,category_image.id,category_image.url,category_image.file_id",
  "category_image.alt_en,category_image.alt_ar",
].join(",");

async function load(categoryId: string): Promise<Saved> {
  const { product_category: category } = await call<{
    product_category: { metadata: Record<string, unknown> | null; category_image?: Photo | null };
  }>(`/admin/product-categories/${categoryId}?fields=${FIELDS}`);
  return { photo: category.category_image ?? null, metadata: category.metadata ?? {} };
}

const sectionOf = (metadata: Record<string, unknown>): string =>
  SECTIONS.find((s) => s.value === metadata.home_section)?.value ?? "none";

const CategoryImageWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProductCategory>) => {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [failed, setFailed] = useState(false);
  const draft = usePhotoDraft(saved?.photo ?? null);
  const [section, setSection] = useState("none");
  const [saving, setSaving] = useState(false);

  const show = (next: Saved) => {
    setSaved(next);
    draft.reset(next.photo);
    setSection(sectionOf(next.metadata));
  };

  useEffect(() => {
    void load(data.id).then(show, () => {
      setFailed(true);
    });
  }, [data.id]);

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

  const save = async () => {
    setSaving(true);
    try {
      await savePhoto({ category_id: data.id }, saved.photo, draft);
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
        <PhotoField
          draft={draft}
          idPrefix={`${data.id}-`}
          photoAlt="The category's photo"
          textLabel="Alt text"
          frame="aspect-[4/3] w-full"
        />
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
