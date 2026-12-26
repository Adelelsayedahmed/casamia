// The "Custom size rules" page (FR-012; Adel, 17 Dec 2026, option A): every rule with the sizes it
// allows, how it prices them and how many products use it. Add rule and Edit open a side panel; a
// rule in use cannot be deleted. Nothing changes until Save, and a rule the backend refuses is
// shown with the backend's own message.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import {
  Button,
  Container,
  Drawer,
  DropdownMenu,
  Heading,
  IconButton,
  Input,
  Label,
  Select,
  Table,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { type SyntheticEvent, useEffect, useState } from "react";
import {
  allowed,
  type CustomSizeRule,
  MEASURES,
  PRICE_METHODS,
  productCount,
  RULES_PATH,
  sideLabel,
  sidesOf,
} from "../../lib/custom-size-rules";
import { call, send } from "../../lib/request";

const LIMITS = [
  "length_min_cm",
  "length_max_cm",
  "width_min_cm",
  "width_max_cm",
  "height_min_cm",
  "height_max_cm",
] as const;
type Limit = (typeof LIMITS)[number];

/** What the side panel holds while it is open: the limits as typed. */
interface Draft {
  /** Null for a new rule. */
  rule: CustomSizeRule | null;
  name: string;
  measure: string;
  price_method: string;
  limits: Record<Limit, string>;
}

const draftOf = (rule: CustomSizeRule | null): Draft => ({
  rule,
  name: rule?.name ?? "",
  measure: rule?.measure ?? MEASURES[0].value,
  price_method: rule?.price_method ?? PRICE_METHODS[0].value,
  limits: Object.fromEntries(
    LIMITS.map((limit) => [limit, String(rule?.[limit] ?? "")]),
  ) as Draft["limits"],
});

/** The rule to save: the limits of the sides it uses, and no height for a rule by area. */
const bodyOf = ({ name, measure, price_method, limits }: Draft) => ({
  name,
  measure,
  price_method,
  ...Object.fromEntries(
    sidesOf(measure).flatMap((side) =>
      ([`${side}_min_cm`, `${side}_max_cm`] as const).map((limit) => [
        limit,
        Number(limits[limit]),
      ]),
    ),
  ),
});

function Choice({
  id,
  label,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-y-2">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <Select.Trigger id={id}>
          <Select.Value />
        </Select.Trigger>
        <Select.Content>
          {options.map((option) => (
            <Select.Item key={option.value} value={option.value}>
              {option.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select>
    </div>
  );
}

const CustomSizeRulesPage = () => {
  const [rules, setRules] = useState<CustomSizeRule[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const confirm = usePrompt();

  const load = async () => {
    const { custom_size_rules } = await call<{ custom_size_rules: CustomSizeRule[] }>(RULES_PATH);
    setRules(custom_size_rules);
  };
  useEffect(() => {
    load().catch(() => {
      setFailed(true);
    });
  }, []);

  if (rules === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The rules could not be loaded. Reload the page to try again."
            : "Loading the rules…"}
        </Text>
      </Container>
    );
  }

  const save = async (event: SyntheticEvent, saved: Draft) => {
    event.preventDefault();
    setSaving(true);
    try {
      const path = saved.rule === null ? RULES_PATH : `${RULES_PATH}/${saved.rule.id}`;
      await call(path, send(bodyOf(saved)));
      await load();
      setDraft(null);
      toast.success(`${saved.name.trim()} rule saved`);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (rule: CustomSizeRule) => {
    const sure = await confirm({
      title: `Delete the ${rule.name} rule?`,
      description: "No product uses it. This cannot be undone.",
      confirmText: "Delete",
      cancelText: "Cancel",
    });
    if (!sure) return;
    try {
      await call(`${RULES_PATH}/${rule.id}`, { method: "DELETE" });
      await load();
      toast.success(`${rule.name} rule deleted`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const change = (changes: Partial<Draft>) => {
    setDraft((now) => now && { ...now, ...changes });
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Custom size rules</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Each product picks one rule, or none, on its own page.
          </Text>
        </div>
        <Button
          size="small"
          variant="secondary"
          onClick={() => {
            setDraft(draftOf(null));
          }}
        >
          Add rule
        </Button>
      </div>
      {rules.length === 0 ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          No rules yet. Products are sold in their standard sizes only.
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Name</Table.HeaderCell>
              <Table.HeaderCell>Sizes allowed</Table.HeaderCell>
              <Table.HeaderCell>Price of a custom size</Table.HeaderCell>
              <Table.HeaderCell>Used by</Table.HeaderCell>
              <Table.HeaderCell>
                <span className="sr-only">Actions</span>
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rules.map((rule) => (
              <Table.Row key={rule.id} className="[&_td]:py-3 [&_td]:align-top">
                <Table.Cell className="text-ui-fg-base font-medium">{rule.name}</Table.Cell>
                <Table.Cell>
                  {allowed(rule).map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </Table.Cell>
                <Table.Cell>
                  {PRICE_METHODS.find((m) => m.value === rule.price_method)?.label}
                </Table.Cell>
                <Table.Cell>{productCount(rule.product_count)}</Table.Cell>
                <Table.Cell className="text-end">
                  <DropdownMenu>
                    <DropdownMenu.Trigger asChild>
                      <IconButton
                        size="small"
                        variant="transparent"
                        aria-label={`Edit or delete ${rule.name}`}
                      >
                        ⋯
                      </IconButton>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      <DropdownMenu.Item
                        onSelect={() => {
                          setDraft(draftOf(rule));
                        }}
                      >
                        Edit
                      </DropdownMenu.Item>
                      <DropdownMenu.Item
                        disabled={rule.product_count > 0}
                        onSelect={() => void remove(rule)}
                      >
                        Delete
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
      <Drawer
        open={draft !== null}
        onOpenChange={() => {
          setDraft(null);
        }}
      >
        <Drawer.Content aria-describedby={undefined}>
          {draft !== null && (
            <form className="flex flex-1 flex-col" onSubmit={(event) => void save(event, draft)}>
              <Drawer.Header>
                <Drawer.Title>
                  {draft.rule === null ? "Add rule" : `Edit rule: ${draft.rule.name}`}
                </Drawer.Title>
              </Drawer.Header>
              <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="rule-name" size="small" weight="plus">
                    Name
                  </Label>
                  <Input
                    id="rule-name"
                    required
                    maxLength={60}
                    value={draft.name}
                    onChange={(event) => {
                      change({ name: event.target.value });
                    }}
                  />
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Only you see it.
                  </Text>
                </div>
                <Choice
                  id="rule-measure"
                  label="The customer sets"
                  options={MEASURES}
                  value={draft.measure}
                  onChange={(measure) => {
                    change({ measure });
                  }}
                />
                <Choice
                  id="rule-price"
                  label="Price of a custom size"
                  options={PRICE_METHODS}
                  value={draft.price_method}
                  onChange={(price_method) => {
                    change({ price_method });
                  }}
                />
                <fieldset>
                  <legend className="txt-compact-small-plus mb-2">Sizes allowed, in cm</legend>
                  <div className="text-ui-fg-subtle txt-compact-small grid grid-cols-3 items-center gap-x-3 gap-y-2">
                    <span />
                    <span aria-hidden="true">Smallest</span>
                    <span aria-hidden="true">Biggest</span>
                    {sidesOf(draft.measure).map((side) => (
                      <div key={side} className="contents">
                        <span aria-hidden="true">{sideLabel(draft.measure, side)}</span>
                        {(["min", "max"] as const).map((end) => {
                          const limit = `${side}_${end}_cm` as const;
                          return (
                            <Input
                              key={limit}
                              type="number"
                              required
                              min={1}
                              max={1000}
                              step={1}
                              aria-label={`${end === "min" ? "Smallest" : "Biggest"} ${side}, cm`}
                              value={draft.limits[limit]}
                              onChange={(event) => {
                                change({
                                  limits: { ...draft.limits, [limit]: event.target.value },
                                });
                              }}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </fieldset>
                {draft.rule !== null && draft.rule.product_count > 0 && (
                  <Text size="small" className="text-ui-fg-subtle">
                    Used by {productCount(draft.rule.product_count)}. A change applies to them at
                    once.
                  </Text>
                )}
              </Drawer.Body>
              <Drawer.Footer>
                <Drawer.Close asChild>
                  <Button size="small" variant="secondary">
                    Cancel
                  </Button>
                </Drawer.Close>
                <Button size="small" type="submit" isLoading={saving}>
                  Save
                </Button>
              </Drawer.Footer>
            </form>
          )}
        </Drawer.Content>
      </Drawer>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Custom size rules",
  rank: 12,
  permissions: ["casamia_shop:read"],
});

export default CustomSizeRulesPage;
