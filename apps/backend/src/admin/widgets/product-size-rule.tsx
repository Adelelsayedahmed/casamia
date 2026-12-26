// The "Custom size rule" panel (FR-014; Adel, 17 Dec 2026), in the right column of a product's
// page: the rule that prices its custom sizes, or None. A product that cannot take a rule keeps
// the one it has, and the panel says which sizes are the reason. A size added later, still without
// its measurements, is named too: custom prices leave it out until they are typed. The admin orders
// panels by file name; this one comes under "Casamia details" (product-detail.tsx).
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Container, Heading, Label, Select, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import {
  allowed,
  type CustomSizeRule,
  PRICE_METHODS,
  RULES_PATH,
  sidesOf,
} from "../lib/custom-size-rules";
import { IfMay } from "../lib/if-may";
import { call, send } from "../lib/request";

/** The select list needs a value for "None". */
const NONE = "none";

interface Product {
  custom_size_rule?: { id: string } | null;
  variants: { title: string; length: number | null; width: number | null; height: number | null }[];
}

/** What customers can set with a rule, in one line. */
const explain = (rule: CustomSizeRule | undefined) =>
  rule === undefined
    ? "Customers can buy only the standard sizes."
    : [
        `Customers can set: ${allowed(rule).join(", ")}.`,
        ...PRICE_METHODS.filter((m) => m.value === rule.price_method).map((m) => m.note),
      ].join(" ");

const CustomSizeRulePanel = ({ data }: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const read =
    `/admin/products/${data.id}?fields=id,custom_size_rule.id,` +
    "variants.title,variants.length,variants.width,variants.height";
  const [rules, setRules] = useState<CustomSizeRule[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState(NONE);
  const [refused, setRefused] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void Promise.all([
      call<{ custom_size_rules: CustomSizeRule[] }>(RULES_PATH),
      call<{ product: Product }>(read),
    ]).then(
      ([list, answer]) => {
        setRules(list.custom_size_rules);
        setProduct(answer.product);
        setPicked(answer.product.custom_size_rule?.id ?? NONE);
      },
      () => {
        setFailed(true);
      },
    );
  }, [read]);

  if (product === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The custom size rule could not be loaded. Reload the page to try again."
            : "Loading the custom size rule…"}
        </Text>
      </Container>
    );
  }

  const save = async () => {
    setSaving(true);
    setRefused(null);
    const rule_id = picked === NONE ? null : picked;
    try {
      await call(`/admin/products/${data.id}/custom-size-rule`, send({ rule_id }));
      setProduct({ ...product, custom_size_rule: rule_id === null ? null : { id: rule_id } });
      toast.success("Custom size rule saved");
    } catch (error) {
      setRefused((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const rule = rules.find(({ id }) => id === picked);
  const saved = rule !== undefined && product.custom_size_rule?.id === rule.id;
  const waiting = saved
    ? product.variants.filter((variant) =>
        sidesOf(rule.measure).every((side) => variant[side] === null),
      )
    : [];

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Custom size rule</Heading>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        <Label htmlFor={`size-rule-${data.id}`} size="small" weight="plus">
          Rule
        </Label>
        <Select
          value={picked}
          onValueChange={(value) => {
            setPicked(value);
            setRefused(null);
          }}
        >
          <Select.Trigger id={`size-rule-${data.id}`}>
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={NONE}>None</Select.Item>
            {rules.map(({ id, name }) => (
              <Select.Item key={id} value={id}>
                {name}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
        <Text size="xsmall" className="text-ui-fg-subtle">
          {explain(rule)}
        </Text>
        {waiting.length > 0 && (
          <Text size="xsmall" className="text-ui-fg-subtle">
            Not counted yet, until you type their measurements:{" "}
            {waiting.map(({ title }) => title).join(", ")}.
          </Text>
        )}
        <div role="alert">
          {refused !== null && (
            <Text size="small" className="text-ui-fg-error">
              {refused}
            </Text>
          )}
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

const CustomSizeRuleWidget = (props: DetailWidgetProps<HttpTypes.AdminProduct>) => (
  <IfMay what="product:update">
    <CustomSizeRulePanel {...props} />
  </IfMay>
);

export const config = defineWidgetConfig({ zone: "product.details.side.after" });

export default CustomSizeRuleWidget;
