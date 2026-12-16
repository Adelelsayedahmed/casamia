// The "% off" panel (data-model D13, option A, Adel, 16 Dec 2026), on a sale price list's page:
// the owner types a percentage, ticks the pieces on sale (the panel lists every piece, with a
// search) and applies it. Every size and fabric of the ticked pieces gets its sale price: the
// regular price less the percentage, rounded to the pound by the backend. Medusa adds a piece to a
// price list only once it has a price there, so the pieces are chosen here, not from the list.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Button, Checkbox, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { call, send } from "../lib/request";

interface Piece {
  id: string;
  title: string;
  thumbnail: string | null;
  variants: { id: string }[] | null;
}

interface Applied {
  created: number;
  updated: number;
}

const PIECES = "/admin/products?fields=id,title,thumbnail,variants.id&limit=1000&order=title";

/** Where Medusa's own pages keep the price lists and products they read (its query keys). */
const MEDUSA_KEYS = [["price-lists"], ["products"]];

const choices = (piece: Piece) => {
  const count = piece.variants?.length ?? 0;
  return `${String(count)} ${count === 1 ? "choice" : "choices"}`;
};

const PercentOffPanel = ({ list }: { list: HttpTypes.AdminPriceList }) => {
  const queryClient = useQueryClient();
  const [pieces, setPieces] = useState<Piece[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [percent, setPercent] = useState("");
  const [search, setSearch] = useState("");
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [applying, setApplying] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    void call<{ products: Piece[] }>(PIECES).then(
      ({ products }) => {
        setPieces(products);
      },
      () => {
        setFailed(true);
      },
    );
  }, []);

  if (pieces === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The pieces could not be loaded. Reload the page to try again."
            : "Loading the pieces…"}
        </Text>
      </Container>
    );
  }

  const shown = pieces.filter((piece) =>
    piece.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const count = ticked.size;
  const label = `Apply ${percent === "" ? "…" : percent}% off to ${String(count)} ${
    count === 1 ? "piece" : "pieces"
  }`;

  const tick = (id: string, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(id);
    else next.delete(id);
    setTicked(next);
  };

  const apply = async () => {
    setApplying(true);
    setDone("");
    try {
      const variant_ids = pieces
        .filter((piece) => ticked.has(piece.id))
        .flatMap((piece) => (piece.variants ?? []).map((variant) => variant.id));
      const answer = await call<Applied>(
        `/admin/price-lists/${list.id}/percent-off`,
        send({ percent: Number(percent), variant_ids }),
      );
      const total = answer.created + answer.updated;
      setDone(
        `Done: ${String(total)} sale ${total === 1 ? "price" : "prices"} set, ${percent}% off.`,
      );
      for (const queryKey of MEDUSA_KEYS) void queryClient.invalidateQueries({ queryKey });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setApplying(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">% off</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Sets the sale price of every size and fabric of the pieces you tick: the regular price
          less the percentage, rounded to the pound. You can still change any price under Prices.
        </Text>
      </div>
      <div className="flex flex-wrap gap-4 px-6 py-4">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor={`percent-${list.id}`} size="small" weight="plus">
            Percent off
          </Label>
          <Input
            id={`percent-${list.id}`}
            type="number"
            min={1}
            max={90}
            step={1}
            value={percent}
            onChange={(event) => {
              setPercent(event.target.value);
            }}
          />
          <Text size="xsmall" className="text-ui-fg-subtle">
            A whole number from 1 to 90.
          </Text>
        </div>
        <div className="flex grow flex-col gap-y-2">
          <Label htmlFor={`search-${list.id}`} size="small" weight="plus">
            Find a piece
          </Label>
          <Input
            id={`search-${list.id}`}
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
        </div>
      </div>
      <ul className="max-h-96 overflow-y-auto px-6 py-2">
        {shown.length === 0 && (
          <li>
            <Text size="small" className="text-ui-fg-subtle py-2">
              No piece matches.
            </Text>
          </li>
        )}
        {shown.map((piece) => (
          <li key={piece.id} className="flex items-center gap-3 border-b py-2 last:border-b-0">
            <Checkbox
              id={`piece-${piece.id}`}
              checked={ticked.has(piece.id)}
              onCheckedChange={(state) => {
                tick(piece.id, state === true);
              }}
            />
            {piece.thumbnail === null ? (
              <span className="bg-ui-bg-component h-8 w-8 rounded" />
            ) : (
              <img
                src={piece.thumbnail}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-8 w-8 rounded object-cover"
              />
            )}
            <Label htmlFor={`piece-${piece.id}`} size="small" className="grow">
              {piece.title}
            </Label>
            <Text size="small" className="text-ui-fg-subtle">
              {choices(piece)}
            </Text>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Text size="small" role="status" className="text-ui-fg-interactive">
          {done}
        </Text>
        <Button
          size="small"
          disabled={count === 0 || percent === ""}
          isLoading={applying}
          onClick={() => void apply()}
        >
          {label}
        </Button>
      </div>
    </Container>
  );
};

/** Shown on sale price lists only; an override list sets prices without a sale. */
const PercentOffWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminPriceList>) =>
  data.type === "sale" ? <PercentOffPanel list={data} /> : null;

export const config = defineWidgetConfig({ zone: "price_list.details.after" });

export default PercentOffWidget;
