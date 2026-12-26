// One order to make (feature 005, FR-002, FR-005, contracts/admin-api.md "Lists"): its pieces large
// enough to read from the bench, the button to its next stage, and "Move back" for a mistake.
import { Container, Heading, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Moves, Stage } from "../../../../lib/order-stages";
import type { WorkshopOrder } from "../../../../lib/workshop";
import { DueDay, MoveButtons, StageBadge, useMove } from "../../../lib/order-stage";
import { call } from "../../../lib/request";
import { PieceToMake } from "../../../lib/workshop-piece";

type Opened = WorkshopOrder & Moves;

const WorkshopOrderPage = () => {
  const { id } = useParams();
  const [order, setOrder] = useState<Opened | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { sure, move } = useMove<Opened>();

  const read = async () => {
    try {
      setOrder(await call<Opened>(`/admin/workshop/${String(id)}`));
    } catch (error) {
      setFailed((error as Error).message);
    }
  };
  useEffect(() => {
    void read();
  }, [id]);

  const go = async (opened: Opened, to: Stage) => {
    if (!(await sure(opened, to))) return;
    setBusy(true);
    try {
      const after = await move(opened, to);
      if (after !== null) setOrder(after);
    } catch (error) {
      toast.error((error as Error).message);
      // It may have moved, or been cancelled, since it was opened.
      await read();
    }
    setBusy(false);
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Link to="/workshop" className="text-ui-fg-interactive txt-small">
          ← All orders to make
        </Link>
      </div>
      {failed !== null || order === null ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          {failed ?? "Loading the order…"}
        </Text>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Heading level="h1">{`Order ${String(order.number)}`}</Heading>
              <StageBadge stage={order.stage} />
              <DueDay {...order} />
            </div>
            <MoveButtons {...order} busy={busy} onMove={(to) => void go(order, to)} />
          </div>
          <ul className="flex flex-col gap-y-6 px-6 py-6">
            {order.pieces.map((piece, at) => (
              <PieceToMake key={at} piece={piece} large />
            ))}
          </ul>
        </>
      )}
    </Container>
  );
};

export default WorkshopOrderPage;
