// The fabric photo panel (data-model D9), on the page of a value of the shared "Fabric" option in
// the admin: the fabric's photo with its English and Arabic description, shown on product pages
// beside the fabric's name (as shown, Adel, 16 Dec 2026). Values of other options get no panel.
// Nothing changes until Save; a refusal is shown with the backend's own message.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { FABRIC_OPTION } from "../../lib/fabric-option";
import { type Photo, savePhoto } from "../lib/photo";
import { call } from "../lib/request";

/** The longest description the route takes (api/admin/category-images/validators.ts). */
export const ALT_MAX = 300;

/** The value's photo, or undefined when the value is not a fabric of the shared option. */
async function load(optionId: string, valueId: string): Promise<Photo | null | undefined> {
  if (optionId === "") return undefined;
  const { product_option: option } = await call<{
    product_option: { title: string; is_exclusive?: boolean };
  }>(`/admin/product-options/${optionId}?fields=id,title,is_exclusive`);
  if (option.title !== FABRIC_OPTION || option.is_exclusive === true) return undefined;
  const { product_option_value: value } = await call<{
    product_option_value: { category_image?: Photo | null };
  }>(`/admin/product-options/${optionId}/values/${valueId}?fields=id,*category_image`);
  return value.category_image ?? null;
}

const FabricPhotoWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProductOptionValue>) => {
  const optionId = data.option_id ?? "";
  const [saved, setSaved] = useState<Photo | null | undefined>(undefined);
  const [state, setState] = useState<"loading" | "failed" | "other" | "fabric">("loading");
  const [file, setFile] = useState<File | null>(null);
  const [removed, setRemoved] = useState(false);
  const [altEn, setAltEn] = useState("");
  const [altAr, setAltAr] = useState("");
  const [saving, setSaving] = useState(false);

  const show = (photo: Photo | null | undefined) => {
    setSaved(photo);
    setState(photo === undefined ? "other" : "fabric");
    setFile(null);
    setRemoved(false);
    setAltEn(photo?.alt_en ?? "");
    setAltAr(photo?.alt_ar ?? "");
  };

  useEffect(() => {
    void load(optionId, data.id).then(show, () => {
      setState("failed");
    });
  }, [optionId, data.id]);

  // A chosen file is shown before it is saved; its address is let go when it changes.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (preview !== null) URL.revokeObjectURL(preview);
    },
    [preview],
  );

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
  const shown = file ? preview : removed ? null : (photo?.url ?? null);

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = (event.target.files as FileList).item(0);
    if (chosen !== null) {
      setFile(chosen);
      setRemoved(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await savePhoto({ option_value_id: data.id }, photo, { file, removed, altEn, altAr });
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
        {shown === null ? (
          <div className="bg-ui-bg-subtle text-ui-fg-muted flex h-40 w-40 items-center justify-center rounded-md">
            <Text size="small">No photo</Text>
          </div>
        ) : (
          <img src={shown} alt="The fabric's photo" className="h-40 w-40 rounded-md object-cover" />
        )}
        <div className="flex gap-x-2">
          <Button asChild variant="secondary" size="small">
            <label htmlFor={`fabric-photo-${data.id}`}>
              {shown === null ? "Upload photo" : "Replace photo"}
            </label>
          </Button>
          <input
            id={`fabric-photo-${data.id}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={choose}
          />
          {shown !== null && (
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                setFile(null);
                setRemoved(true);
              }}
            >
              Remove
            </Button>
          )}
        </div>
        {shown !== null && (
          <>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor={`fabric-alt-en-${data.id}`} size="small" weight="plus">
                Description, English
              </Label>
              <Input
                id={`fabric-alt-en-${data.id}`}
                maxLength={ALT_MAX}
                value={altEn}
                onChange={(event) => {
                  setAltEn(event.target.value);
                }}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor={`fabric-alt-ar-${data.id}`} size="small" weight="plus">
                Description, Arabic
              </Label>
              <Input
                id={`fabric-alt-ar-${data.id}`}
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
