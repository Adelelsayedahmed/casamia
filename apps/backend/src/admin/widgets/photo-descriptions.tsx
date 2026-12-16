// The photo descriptions panel (data-model D8), on a product's page in the admin: one row per
// photo with its English and Arabic description (alt text), read aloud to people who cannot see
// the photo (option A, Adel, 16 Dec 2026). Medusa has no place directly under its Media card, so
// the panel is at the end of the page's main column. Left empty, the product's name is used.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { call, send } from "../lib/request";

/** The longest description the route takes (api/admin/products/[id]/image-texts/validators.ts). */
export const ALT_MAX = 300;

/** Where Medusa's own product pages keep the products they read (its dashboard's query key). */
const MEDUSA_PRODUCTS = ["products"];

interface Row {
  id: string;
  url: string;
  altEn: string;
  altAr: string;
}

const text = (metadata: Record<string, unknown> | null | undefined, key: string): string => {
  const value = metadata?.[key];
  return typeof value === "string" ? value : "";
};

async function load(productId: string): Promise<Row[]> {
  const { product } = await call<{ product: { images?: HttpTypes.AdminProductImage[] | null } }>(
    `/admin/products/${productId}?fields=id,*images`,
  );
  return [...(product.images ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .map((image) => ({
      id: image.id,
      url: image.url,
      altEn: text(image.metadata, "alt_en"),
      altAr: text(image.metadata, "alt_ar"),
    }));
}

const PhotoDescriptionsWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  // Photos added or removed in Medusa's Media card are read again when the product changes.
  const photos = (data.images ?? []).map((image) => image.id).join(",");

  useEffect(() => {
    void load(data.id).then(setRows, () => {
      setFailed(true);
    });
  }, [data.id, photos]);

  if (rows === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The photos could not be loaded. Reload the page to try again."
            : "Loading the photos…"}
        </Text>
      </Container>
    );
  }

  const edit = (id: string, change: Partial<Row>) => {
    setRows(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
  };

  const save = async () => {
    setSaving(true);
    try {
      await call(
        `/admin/products/${data.id}/image-texts`,
        send(rows.map((row) => ({ image_id: row.id, alt_en: row.altEn, alt_ar: row.altAr }))),
      );
      setRows(await load(data.id));
      toast.success("Photo descriptions saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
      void queryClient.invalidateQueries({ queryKey: MEDUSA_PRODUCTS });
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Photo descriptions</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Read aloud to people who cannot see the photo. Left empty, the product&apos;s name is
          used.
        </Text>
      </div>
      {rows.length === 0 ? (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Add photos in Media first.
          </Text>
        </div>
      ) : (
        <>
          {rows.map((row, index) => (
            <div key={row.id} className="flex gap-x-4 px-6 py-4">
              <img
                src={row.url}
                alt={`Photo ${String(index + 1)}`}
                className="h-16 w-16 shrink-0 rounded-md object-cover"
              />
              <div className="flex flex-1 flex-col gap-y-2">
                <Label htmlFor={`alt-en-${row.id}`} size="small" weight="plus">
                  {`Photo ${String(index + 1)}, English`}
                </Label>
                <Input
                  id={`alt-en-${row.id}`}
                  maxLength={ALT_MAX}
                  value={row.altEn}
                  onChange={(event) => {
                    edit(row.id, { altEn: event.target.value });
                  }}
                />
                <Label htmlFor={`alt-ar-${row.id}`} size="small" weight="plus">
                  {`Photo ${String(index + 1)}, Arabic`}
                </Label>
                <Input
                  id={`alt-ar-${row.id}`}
                  dir="rtl"
                  lang="ar"
                  maxLength={ALT_MAX}
                  value={row.altAr}
                  onChange={(event) => {
                    edit(row.id, { altAr: event.target.value });
                  }}
                />
              </div>
            </div>
          ))}
          <div className="flex justify-end px-6 py-4">
            <Button size="small" isLoading={saving} onClick={() => void save()}>
              Save
            </Button>
          </div>
        </>
      )}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "product.details.after" });

export default PhotoDescriptionsWidget;
