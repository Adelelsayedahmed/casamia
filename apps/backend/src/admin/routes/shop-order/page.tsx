// The "Shop order" page (data-model D11, option A "a list", Adel, 16 Dec 2026): one row per
// piece with its place, photo, name, category and status. The owner drags a row, or uses Move up
// and Move down (keyboard), then Saves; Reset goes back to the saved order. Every shop page lists
// its pieces in this order; pieces added later go to the end until they are placed here.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, StatusBadge, Table, Text, toast } from "@medusajs/ui";
import { type DragEvent, useEffect, useState } from "react";
import { call, send } from "../../lib/request";

export interface ShopOrderRow {
  id: string;
  title: string;
  thumbnail: string | null;
  status: string;
  category: string | null;
  rank: number | null;
}

const PATH = "/admin/shop-order";

/** The list with the row at `from` moved to `to`. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row as T);
  return next;
}

const STATUS: Record<string, { label: string; color: "green" | "grey" | "orange" | "red" }> = {
  published: { label: "Published", color: "green" },
  draft: { label: "Draft", color: "grey" },
  proposed: { label: "Proposed", color: "orange" },
  rejected: { label: "Rejected", color: "red" },
};

const ShopOrderPage = () => {
  const [saved, setSaved] = useState<ShopOrderRow[] | null>(null);
  const [rows, setRows] = useState<ShopOrderRow[]>([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragged, setDragged] = useState<number | null>(null);
  /** The button to focus after a move, so the keyboard stays on the piece that moved. */
  const [focus, setFocus] = useState<string | null>(null);
  const [said, setSaid] = useState("");

  const show = (products: ShopOrderRow[]) => {
    setSaved(products);
    setRows(products);
  };

  useEffect(() => {
    void call<{ products: ShopOrderRow[] }>(PATH).then(
      ({ products }) => {
        show(products);
      },
      () => {
        setFailed(true);
      },
    );
  }, []);

  useEffect(() => {
    if (focus !== null) (document.getElementById(focus) as HTMLElement).focus();
  }, [focus, rows]);

  if (saved === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The shop order could not be loaded. Reload the page to try again."
            : "Loading the shop order…"}
        </Text>
      </Container>
    );
  }

  const changed = rows.some((row, index) => row.id !== saved[index]?.id);

  /**
   * Moves a row. From a Move button the focus stays on the moved piece's button, or on its other
   * button once it reaches the top or the bottom (where this one is turned off).
   */
  const move = (from: number, to: number, byButton = false) => {
    const row = rows[from] as ShopOrderRow;
    setRows(moved(rows, from, to));
    setSaid(`${row.title} moved to place ${String(to + 1)}`);
    if (byButton) {
      const up = to < from ? to > 0 : to === rows.length - 1;
      setFocus(`${up ? "up" : "down"}-${row.id}`);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const { products } = await call<{ products: ShopOrderRow[] }>(
        PATH,
        send({ product_ids: rows.map((row) => row.id) }),
      );
      show(products);
      toast.success("Shop order saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const drop = (event: DragEvent, to: number) => {
    event.preventDefault();
    if (dragged !== null && dragged !== to) move(dragged, to);
    setDragged(null);
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Shop order</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Every shop page lists its pieces in this order: All pieces, categories, collections, the
            sale, and ties in search. New pieces go to the end.
          </Text>
        </div>
        <div className="flex gap-2">
          <Button
            size="small"
            variant="secondary"
            disabled={!changed || saving}
            onClick={() => {
              setRows(saved);
              setSaid("Back to the saved order");
            }}
          >
            Reset
          </Button>
          <Button size="small" disabled={!changed} isLoading={saving} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
      {rows.length === 0 ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          No pieces yet.
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>#</Table.HeaderCell>
              <Table.HeaderCell>Piece</Table.HeaderCell>
              <Table.HeaderCell>Category</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Move</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map((row, index) => {
              const status = STATUS[row.status] ?? { label: row.status, color: "grey" as const };
              return (
                <Table.Row
                  key={row.id}
                  draggable
                  data-dragging={dragged === index ? "" : undefined}
                  className="cursor-grab data-[dragging]:opacity-50"
                  onDragStart={(event: DragEvent) => {
                    event.dataTransfer.effectAllowed = "move";
                    setDragged(index);
                  }}
                  onDragOver={(event: DragEvent) => {
                    event.preventDefault();
                  }}
                  onDrop={(event: DragEvent) => {
                    drop(event, index);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                  }}
                >
                  <Table.Cell>
                    <span aria-hidden="true" className="text-ui-fg-muted me-2">
                      ⠿
                    </span>
                    {index + 1}
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center gap-3">
                      {row.thumbnail === null ? (
                        <span className="bg-ui-bg-component h-8 w-8 rounded" />
                      ) : (
                        <img
                          src={row.thumbnail}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-8 w-8 rounded object-cover"
                        />
                      )}
                      <span>{row.title}</span>
                    </div>
                  </Table.Cell>
                  <Table.Cell>{row.category ?? "–"}</Table.Cell>
                  <Table.Cell>
                    <StatusBadge color={status.color}>{status.label}</StatusBadge>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex gap-2">
                      <Button
                        id={`up-${row.id}`}
                        size="small"
                        variant="transparent"
                        aria-label={`Move ${row.title} up`}
                        disabled={index === 0}
                        onClick={() => {
                          move(index, index - 1, true);
                        }}
                      >
                        ↑ Up
                      </Button>
                      <Button
                        id={`down-${row.id}`}
                        size="small"
                        variant="transparent"
                        aria-label={`Move ${row.title} down`}
                        disabled={index === rows.length - 1}
                        onClick={() => {
                          move(index, index + 1, true);
                        }}
                      >
                        ↓ Down
                      </Button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table>
      )}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Shop order",
  rank: 19,
  permissions: ["casamia_shop:read"],
});

export default ShopOrderPage;
