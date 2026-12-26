// The "Casamia settings" panel on the Store page (feature 003 D24, as shown to Adel, 22 Dec 2026):
// the address new orders, cancellation requests and requested payments are emailed to. And, for a
// payment the team asks for (feature 004 D34, Adel's pick A, 25 Dec 2026), the share offered and
// the days its link works. And how many consultations the team can hold at the same time (feature 005
// D40, FR-026). Nothing changes until Save, which sends only the settings changed here: one that
// someone else set meanwhile stays theirs. What the backend refuses shows its message.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { call, send } from "../lib/request";

const PATH = "/admin/casamia-settings";

/** As the backend keeps them; null for one left empty. */
interface Settings {
  ordersEmail: string | null;
  paymentSharePercent: number | null;
  paymentLinkDays: number | null;
  consultationsAtOnce: number | null;
}
type Fields = Record<keyof Settings, string>;

const FIELDS: { name: keyof Settings; id: string; label: string; hint: string }[] = [
  {
    name: "ordersEmail",
    id: "orders-email",
    label: "Email for orders",
    hint: "New orders, cancellation requests, requested payments and consultations are emailed here. Empty: the owner's account email",
  },
  {
    name: "paymentSharePercent",
    id: "payment-share",
    label: "Share to ask for (%)",
    hint: "Offered when the team requests a payment, 1 to 100. The team can change the amount on each order. Empty: 30",
  },
  {
    name: "paymentLinkDays",
    id: "payment-link-days",
    label: "Days a payment link works",
    hint: "1 to 30. Empty: 7",
  },
  {
    name: "consultationsAtOnce",
    id: "consultations-at-once",
    label: "Consultations at the same time",
    hint: "How many the team can hold at one time, 1 to 20. A time closes on the site once that many are confirmed for it. Empty: 1",
  },
];

const typed = (settings: Settings): Fields => ({
  ordersEmail: settings.ordersEmail ?? "",
  paymentSharePercent: String(settings.paymentSharePercent ?? ""),
  paymentLinkDays: String(settings.paymentLinkDays ?? ""),
  consultationsAtOnce: String(settings.consultationsAtOnce ?? ""),
});

/** Digits as a number and empty as none; anything else as typed, for the backend to refuse. */
function numberIn(value: string): number | string | null {
  const given = value.trim();
  if (given === "") return null;
  return /^\d+$/.test(given) ? Number(given) : given;
}

/** The fields as they are typed, and as they were read or last saved. */
interface Form {
  fields: Fields;
  kept: Fields;
}
const formOf = (settings: Settings): Form => ({ fields: typed(settings), kept: typed(settings) });

/** What Save sends: the settings that were changed here. */
const changesOf = ({ fields, kept }: Form) =>
  Object.fromEntries(
    FIELDS.filter(({ name }) => fields[name] !== kept[name]).map(({ name }) => [
      name,
      name === "ordersEmail" ? fields[name] : numberIn(fields[name]),
    ]),
  );

const CasamiaSettingsWidget = () => {
  const [form, setForm] = useState<Form | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void call<Settings>(PATH).then(
      (settings) => {
        setForm(formOf(settings));
      },
      () => {
        setFailed(true);
      },
    );
  }, []);

  const save = async (given: Form) => {
    setSaving(true);
    try {
      setForm(formOf(await call<Settings>(PATH, send(changesOf(given)))));
      toast.success("Settings saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <Heading level="h2">Casamia settings</Heading>
        <Button
          size="small"
          isLoading={saving}
          disabled={form === null}
          onClick={() => {
            if (form !== null) void save(form);
          }}
        >
          Save
        </Button>
      </div>
      <div className="flex flex-col gap-y-5 px-6 py-4">
        {form === null ? (
          <Text size="small" className="text-ui-fg-subtle">
            {failed
              ? "The settings could not be loaded. Reload the page to try again."
              : "Loading the settings…"}
          </Text>
        ) : (
          FIELDS.map(({ name, id, label, hint }) => (
            <div key={name} className="flex flex-col gap-y-2">
              <Label htmlFor={id} size="small" weight="plus">
                {label}
              </Label>
              <Input
                id={id}
                type={name === "ordersEmail" ? "email" : "text"}
                inputMode={name === "ordersEmail" ? "email" : "numeric"}
                aria-describedby={`${id}-hint`}
                value={form.fields[name]}
                onChange={(event) => {
                  setForm({ ...form, fields: { ...form.fields, [name]: event.target.value } });
                }}
              />
              <Text id={`${id}-hint`} size="xsmall" className="text-ui-fg-subtle">
                {hint}
              </Text>
            </div>
          ))
        )}
      </div>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "store.details.after" });

export default CasamiaSettingsWidget;
