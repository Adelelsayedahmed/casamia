// The "Delivery fees" page (feature 003 D18, option A "one table, one Save", Adel, 22 Dec 2026):
// the 27 governorates with their English and Arabic names and one box each for the fee, in EGP
// including VAT. Empty: delivery there can't be booked online. 0: free. Nothing changes until
// Save; a fee the backend refuses is shown with its own message.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Input, Table, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { call, send } from "../../lib/request";

export interface FeeRow {
  code: string;
  nameEn: string;
  nameAr: string;
  fee: number | null;
}

const PATH = "/admin/delivery-fees";

/** A box's text as a fee: whole pounds, or null when empty. */
export const feeOf = (text: string): number | null => (text === "" ? null : Number(text));

const DeliveryFeesPage = () => {
  const [rows, setRows] = useState<FeeRow[] | null>(null);
  const [boxes, setBoxes] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const show = (fees: FeeRow[]) => {
    setRows(fees);
    setBoxes(
      Object.fromEntries(fees.map((row) => [row.code, row.fee === null ? "" : String(row.fee)])),
    );
  };

  useEffect(() => {
    void call<{ fees: FeeRow[] }>(PATH).then(
      ({ fees }) => {
        show(fees);
      },
      () => {
        setFailed(true);
      },
    );
  }, []);

  if (rows === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The delivery fees could not be loaded. Reload the page to try again."
            : "Loading the delivery fees…"}
        </Text>
      </Container>
    );
  }

  const withFee = rows.filter((row) => boxes[row.code] !== "").length;

  const save = async () => {
    setSaving(true);
    try {
      const { fees } = await call<{ fees: FeeRow[] }>(
        PATH,
        send({
          fees: rows.map((row) => ({ code: row.code, fee: feeOf(boxes[row.code] as string) })),
        }),
      );
      show(fees);
      toast.success("Delivery fees saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div className="max-w-xl">
          <Heading level="h1">Delivery fees</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            One fee for each order, in EGP, VAT included. Empty: delivery there can&apos;t be booked
            online, and checkout offers WhatsApp. 0: free.
          </Text>
        </div>
        <div className="flex items-center gap-x-3">
          <Text size="small" className="text-ui-fg-subtle" aria-live="polite">
            {`${String(withFee)} of ${String(rows.length)} with a fee`}
          </Text>
          <Button size="small" isLoading={saving} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Governorate</Table.HeaderCell>
            <Table.HeaderCell>Arabic</Table.HeaderCell>
            <Table.HeaderCell>Fee</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map((row) => (
            <Table.Row key={row.code}>
              <Table.Cell>{row.nameEn}</Table.Cell>
              <Table.Cell>
                <span lang="ar" dir="rtl">
                  {row.nameAr}
                </span>
              </Table.Cell>
              <Table.Cell>
                <div className="flex items-center gap-x-2">
                  <span className="text-ui-fg-subtle txt-compact-small">EGP</span>
                  <Input
                    size="small"
                    className="w-32"
                    inputMode="numeric"
                    aria-label={`Fee for ${row.nameEn}`}
                    placeholder="No fee"
                    value={boxes[row.code]}
                    onChange={(event) => {
                      // Whole pounds: digits only.
                      const digits = event.target.value.replace(/\D/g, "");
                      setBoxes((current) => ({ ...current, [row.code]: digits }));
                    }}
                  />
                  {boxes[row.code] === "0" ? (
                    <Text size="small" className="text-ui-fg-subtle">
                      Free
                    </Text>
                  ) : null}
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Delivery fees",
  rank: 13,
  permissions: ["casamia_shop:read"],
});

export default DeliveryFeesPage;
