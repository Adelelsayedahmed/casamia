// The shop filter panel (data-model D10), on a product tag's page in the admin: whether the tag
// is listed in the shop's colour filter, its material filter, or neither (as shown, Adel, 16 Dec
// 2026). Stored as the tag's metadata.kind; Medusa merges metadata on save and removes a key
// saved as "", so the tag's other metadata stays and "Not a filter" removes the kind.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Container, Heading, Label, Select, Text, toast } from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { call, send } from "../lib/request";

/** data-model D10, with the words the owner sees. "none" is stored as no kind. */
export const KINDS = [
  { value: "colour", label: "Colour" },
  { value: "material", label: "Material" },
  { value: "none", label: "Not a filter" },
] as const;

/** Where Medusa's own tag pages keep the tags they read (its dashboard's query key). */
const MEDUSA_TAGS = ["tags"];

const kindOf = (metadata: Record<string, unknown> | null | undefined): string =>
  KINDS.find((k) => k.value !== "none" && k.value === metadata?.kind)?.value ?? "none";

const TagKindWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProductTag>) => {
  const queryClient = useQueryClient();
  const stored = kindOf(data.metadata);
  const [kind, setKind] = useState(stored);
  const [saving, setSaving] = useState(false);

  // The page reads the tag again after a save here or in Medusa's own Metadata form.
  useEffect(() => {
    setKind(stored);
  }, [stored]);

  const save = async () => {
    setSaving(true);
    try {
      await call(
        `/admin/product-tags/${data.id}`,
        send({ metadata: { kind: kind === "none" ? "" : kind } }),
      );
      toast.success("Shop filter saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
      void queryClient.invalidateQueries({ queryKey: MEDUSA_TAGS });
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Shop filter</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Which filter in the shop lists this tag.
        </Text>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        <Label htmlFor={`kind-${data.id}`} size="small" weight="plus">
          Shows as
        </Label>
        <Select value={kind} onValueChange={setKind}>
          <Select.Trigger id={`kind-${data.id}`}>
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            {KINDS.map((k) => (
              <Select.Item key={k.value} value={k.value}>
                {k.label}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      </div>
      <div className="flex justify-end px-6 py-4">
        <Button size="small" isLoading={saving} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "product_tag.details.after" });

export default TagKindWidget;
