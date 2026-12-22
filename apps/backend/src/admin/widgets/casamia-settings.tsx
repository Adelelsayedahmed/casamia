// The "Casamia settings" panel on the Store page (feature 003 D24, as shown to Adel, 22 Dec 2026):
// the address new orders, and later cancellation requests, are emailed to. Empty: the owner's
// account email. Nothing changes until Save; an address the backend refuses shows its message.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { call, send } from "../lib/request";

const PATH = "/admin/casamia-settings";

const CasamiaSettingsWidget = () => {
  const [email, setEmail] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void call<{ ordersEmail: string | null }>(PATH).then(
      ({ ordersEmail }) => {
        setEmail(ordersEmail ?? "");
      },
      () => {
        setFailed(true);
      },
    );
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const { ordersEmail } = await call<{ ordersEmail: string | null }>(
        PATH,
        send({ ordersEmail: email }),
      );
      setEmail(ordersEmail ?? "");
      toast.success("Email for orders saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Casamia settings</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            New orders, and later cancellation requests, are emailed to this address. Empty: the
            owner&apos;s account email.
          </Text>
        </div>
        <Button
          size="small"
          isLoading={saving}
          disabled={email === null}
          onClick={() => void save()}
        >
          Save
        </Button>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        {email === null ? (
          <Text size="small" className="text-ui-fg-subtle">
            {failed
              ? "The settings could not be loaded. Reload the page to try again."
              : "Loading the settings…"}
          </Text>
        ) : (
          <>
            <Label htmlFor="orders-email" size="small" weight="plus">
              Email for orders
            </Label>
            <Input
              id="orders-email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          </>
        )}
      </div>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "store.details.after" });

export default CasamiaSettingsWidget;
