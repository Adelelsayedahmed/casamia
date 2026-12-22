// The "Casamia order" panel (feature 003 D17, D25, option A "in the main column", Adel, 22 Dec
// 2026), under Medusa's order summary: what Medusa's own page does not show. Every part of the
// address, the mobile, the checkout's language, each custom size with the rule that priced it, and
// what to collect on delivery.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Badge, Container, Heading, Text } from "@medusajs/ui";
import { type ReactNode, useEffect, useState } from "react";
import { call } from "../lib/request";
import { sizeText } from "../../lib/size-text";

export interface CasamiaOrder {
  name: string;
  mobile: string;
  address: {
    governorate: string;
    governorateName: string;
    city: string;
    street: string;
    building: string;
    floor: string | null;
    apartment: string | null;
    landmark: string | null;
  };
  locale: "en" | "ar";
  customSizes: {
    title: string;
    lengthCm: number;
    widthCm: number;
    heightCm: number | null;
    rule: string;
  }[];
  toCollect: number;
}

const LANGUAGES = { en: "English", ar: "Arabic" } as const;
const egp = (amount: number) => `EGP ${amount.toLocaleString("en-US")}`;

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[160px_1fr] gap-x-4 px-6 py-3">
    <Text size="small" className="text-ui-fg-subtle">
      {label}
    </Text>
    <Text size="small" as="div">
      {children}
    </Text>
  </div>
);

const CasamiaOrderWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const [order, setOrder] = useState<CasamiaOrder | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void call<CasamiaOrder>(`/admin/orders/${data.id}/casamia`).then(setOrder, () => {
      setFailed(true);
    });
  }, [data.id]);

  if (order === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The Casamia details could not be loaded. Reload the page to try again."
            : "Loading the Casamia details…"}
        </Text>
      </Container>
    );
  }

  const a = order.address;
  const street = [
    a.street,
    `building ${a.building}`,
    ...(a.floor === null ? [] : [`floor ${a.floor}`]),
    ...(a.apartment === null ? [] : [`apartment ${a.apartment}`]),
  ].join(", ");
  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Casamia order</Heading>
        <Badge size="2xsmall">{`Language: ${LANGUAGES[order.locale]}`}</Badge>
      </div>
      <Row label="Delivery address">
        {order.name}
        <br />
        {street}
        <br />
        {`${a.city}, ${a.governorateName}`}
        {a.landmark === null ? null : (
          <>
            <br />
            {`Landmark: ${a.landmark}`}
          </>
        )}
      </Row>
      <Row label="Mobile">
        <span dir="ltr">{order.mobile}</span>
      </Row>
      <Row label="Custom sizes">
        {order.customSizes.length === 0
          ? "None"
          : order.customSizes.map((size, at) => (
              <div key={at}>
                {`${size.title}: ${sizeText(size)} cm, priced by the rule "${size.rule}"`}
              </div>
            ))}
      </Row>
      <Row label="Payment">{`Cash on delivery: ${egp(order.toCollect)} to collect`}</Row>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "order.details.after" });

export default CasamiaOrderWidget;
