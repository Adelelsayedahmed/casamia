// The Casamia details panel (data-model D7), in the right column of a product's page in the admin
// (option A, Adel, 16 Dec 2026): the lead time, how the piece is delivered and its care notes.
// Arabic care notes are typed in Medusa's translation editor, like the name. Nothing changes
// until Save; a value the backend refuses is shown with the backend's own message.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui";
import { useEffect, useState } from "react";
import { call, send } from "../lib/request";

/** data-model D7, with the words the owner sees. */
export const DELIVERIES = [
  { value: "team", label: "Furniture: delivered and installed by Casamia's team" },
  { value: "parcel", label: "Parcel: delivered by courier" },
] as const;

const DETAIL_FIELDS = [
  "product_detail.lead_time_weeks",
  "product_detail.delivery_class",
  "product_detail.care_notes",
].join(",");

interface Detail {
  lead_time_weeks: number;
  delivery_class: string;
  care_notes: string;
}

const ProductDetailWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const path = `/admin/products/${data.id}/detail`;
  /** Medusa's own product route gives the linked details (code review of 16 Dec 2026). */
  const read = `/admin/products/${data.id}?fields=id,${DETAIL_FIELDS}`;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [leadTime, setLeadTime] = useState("");
  const [delivery, setDelivery] = useState<string>("team");
  const [care, setCare] = useState("");
  const [saving, setSaving] = useState(false);

  const show = (detail: Detail | null) => {
    setLeadTime(detail === null ? "" : String(detail.lead_time_weeks));
    setDelivery(detail?.delivery_class ?? "team");
    setCare(detail?.care_notes ?? "");
    setLoaded(true);
  };

  useEffect(() => {
    void call<{ product: { product_detail?: Detail | null } }>(read).then(
      ({ product }) => {
        show(product.product_detail ?? null);
      },
      () => {
        setFailed(true);
      },
    );
  }, [read]);

  if (!loaded) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The details could not be loaded. Reload the page to try again."
            : "Loading the details…"}
        </Text>
      </Container>
    );
  }

  const save = async () => {
    setSaving(true);
    try {
      // An empty lead time is left out, so the backend says it is needed.
      const weeks = leadTime.trim() === "" ? {} : { lead_time_weeks: Number(leadTime) };
      const { product_detail } = await call<{ product_detail: Detail }>(
        path,
        send({ ...weeks, delivery_class: delivery, care_notes: care }),
      );
      show(product_detail);
      toast.success("Casamia details saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Casamia details</Heading>
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor={`lead-time-${data.id}`} size="small" weight="plus">
            Lead time, weeks
          </Label>
          <Input
            id={`lead-time-${data.id}`}
            type="number"
            min={0}
            max={52}
            step={1}
            value={leadTime}
            onChange={(event) => {
              setLeadTime(event.target.value);
            }}
          />
          <Text size="xsmall" className="text-ui-fg-subtle">
            0 to 52. Shown while the piece is not ready to ship.
          </Text>
        </div>
        <div className="flex flex-col gap-y-2">
          <Label htmlFor={`delivery-${data.id}`} size="small" weight="plus">
            Delivery
          </Label>
          <Select value={delivery} onValueChange={setDelivery}>
            <Select.Trigger id={`delivery-${data.id}`}>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {DELIVERIES.map((d) => (
                <Select.Item key={d.value} value={d.value}>
                  {d.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
        <div className="flex flex-col gap-y-2">
          <Label htmlFor={`care-${data.id}`} size="small" weight="plus">
            Care notes, English
          </Label>
          <Textarea
            id={`care-${data.id}`}
            rows={4}
            value={care}
            onChange={(event) => {
              setCare(event.target.value);
            }}
          />
          <Text size="xsmall" className="text-ui-fg-subtle">
            Arabic: in Translations, like the name.
          </Text>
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

export const config = defineWidgetConfig({ zone: "product.details.side.after" });

export default ProductDetailWidget;
