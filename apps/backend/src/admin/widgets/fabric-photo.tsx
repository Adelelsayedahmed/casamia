// The fabric photo panel (data-model D9), on the page of a value of the fabric library in the
// admin: the fabric's photo with its English and Arabic description, shown on product pages beside
// the fabric's name (as shown, Adel, 16 Dec 2026). The fabric library is the shared option the
// store remembers, whatever its name (Adel, 19 Dec 2026); values of other options get no panel.
// Nothing changes until Save; a refusal is shown with the backend's own message.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Container, Heading, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { FABRIC_OPTION_KEY } from "../../lib/fabric-option";
import { type Photo, savePhoto } from "../lib/photo";
import { PhotoField, usePhotoDraft } from "../lib/photo-field";
import { call } from "../lib/request";

/** The value's photo, or undefined when the value is not a fabric of the fabric library. */
async function load(optionId: string, valueId: string): Promise<Photo | null | undefined> {
  if (optionId === "") return undefined;
  const { stores } = await call<{ stores: { metadata?: Record<string, unknown> | null }[] }>(
    "/admin/stores?fields=id,metadata",
  );
  if (stores[0]?.metadata?.[FABRIC_OPTION_KEY] !== optionId) return undefined;
  const { product_option_value: value } = await call<{
    product_option_value: { category_image?: Photo | null };
  }>(`/admin/product-options/${optionId}/values/${valueId}?fields=id,*category_image`);
  return value.category_image ?? null;
}

const FabricPhotoWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProductOptionValue>) => {
  const optionId = data.option_id ?? "";
  const [saved, setSaved] = useState<Photo | null | undefined>(undefined);
  const [state, setState] = useState<"loading" | "failed" | "other" | "fabric">("loading");
  const draft = usePhotoDraft(saved ?? null);
  const [saving, setSaving] = useState(false);

  const show = (photo: Photo | null | undefined) => {
    setSaved(photo);
    setState(photo === undefined ? "other" : "fabric");
    draft.reset(photo ?? null);
  };

  useEffect(() => {
    void load(optionId, data.id).then(show, () => {
      setState("failed");
    });
  }, [optionId, data.id]);

  if (state === "other") return null;
  if (state !== "fabric") {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {state === "failed"
            ? "The fabric's photo could not be loaded. Reload the page to try again."
            : "Loading the fabric's photo…"}
        </Text>
      </Container>
    );
  }

  const photo = saved ?? null;

  const save = async () => {
    setSaving(true);
    try {
      await savePhoto({ option_value_id: data.id }, photo, draft);
      show(await load(optionId, data.id));
      toast.success("Fabric photo saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Fabric photo</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Shown on product pages beside the fabric&apos;s name.
        </Text>
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        <PhotoField
          draft={draft}
          idPrefix={`fabric-${data.id}-`}
          photoAlt="The fabric's photo"
          textLabel="Description"
          frame="h-40 w-40"
        />
      </div>
      <div className="flex justify-end px-6 py-4">
        <Button size="small" isLoading={saving} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "product_option_value.details.after" });

export default FabricPhotoWidget;
