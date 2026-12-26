// The Casamia details panel (data-model D7), in the right column of a product's page in the admin
// (option A, Adel, 16 Dec 2026): how the piece is sold (Adel, 25 Dec 2026), its lead time, how it
// is delivered and its care notes. A piece sold from stock has no lead time to show.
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
  RadioGroup,
  Select,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui";
import { useEffect, useState } from "react";
import { IfMay } from "../lib/if-may";
import { call, send } from "../lib/request";

/** data-model D7, with the words the owner sees. */
const SALES = [
  {
    value: "made_to_order",
    label: "Made to order",
    hint: "Can always be ordered; our workshop makes it",
  },
  {
    value: "from_stock",
    label: "Sold from stock",
    hint: "Shows “Sold out” when the stock reaches 0",
  },
] as const;

export const DELIVERIES = [
  { value: "team", label: "Furniture: delivered and installed by Casamia's team" },
  { value: "parcel", label: "Parcel: delivered by courier" },
] as const;

const DETAIL_FIELDS = [
  "product_detail.sold_as",
  "product_detail.lead_time_weeks",
  "product_detail.delivery_class",
  "product_detail.care_notes",
].join(",");

interface Detail {
  sold_as: string;
  lead_time_weeks: number;
  delivery_class: string;
  care_notes: string;
}

const ProductDetailPanel = ({ data }: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const path = `/admin/products/${data.id}/detail`;
  /** Medusa's own product route gives the linked details (code review of 16 Dec 2026). */
  const read = `/admin/products/${data.id}?fields=id,${DETAIL_FIELDS}`;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [soldAs, setSoldAs] = useState<string>("made_to_order");
  const [leadTime, setLeadTime] = useState("");
  const [delivery, setDelivery] = useState<string>("team");
  const [care, setCare] = useState("");
  const [saving, setSaving] = useState(false);

  const show = (detail: Detail | null) => {
    setSoldAs(detail?.sold_as ?? "made_to_order");
    // A piece that never had a lead time is kept with 0: back to made to order, it is asked for.
    const none = detail === null || (detail.sold_as === "from_stock" && !detail.lead_time_weeks);
    setLeadTime(none ? "" : String(detail.lead_time_weeks));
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

  const fromStock = soldAs === "from_stock";

  const save = async () => {
    setSaving(true);
    try {
      // An empty lead time is left out, so the backend says it is needed; one sold from stock
      // keeps the lead time it had.
      const weeks =
        fromStock || leadTime.trim() === "" ? {} : { lead_time_weeks: Number(leadTime) };
      const { product_detail } = await call<{ product_detail: Detail }>(
        path,
        send({ sold_as: soldAs, ...weeks, delivery_class: delivery, care_notes: care }),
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
          <Text id={`sold-as-${data.id}`} size="small" weight="plus">
            How it is sold
          </Text>
          <RadioGroup
            aria-labelledby={`sold-as-${data.id}`}
            value={soldAs}
            onValueChange={setSoldAs}
          >
            {SALES.map(({ value, label, hint }) => (
              <RadioGroup.ChoiceBox key={value} value={value} label={label} description={hint} />
            ))}
          </RadioGroup>
          {fromStock && (
            <Text size="xsmall" className="text-ui-fg-subtle">
              Type each size&apos;s or colour&apos;s stock on Medusa&apos;s Inventory page.
            </Text>
          )}
        </div>
        {!fromStock && (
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
        )}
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

const ProductDetailWidget = (props: DetailWidgetProps<HttpTypes.AdminProduct>) => (
  <IfMay what="product:update">
    <ProductDetailPanel {...props} />
  </IfMay>
);

export const config = defineWidgetConfig({ zone: "product.details.side.after" });

export default ProductDetailWidget;
