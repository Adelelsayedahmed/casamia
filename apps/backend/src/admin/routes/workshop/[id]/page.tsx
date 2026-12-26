// One order to make (feature 005, FR-002, FR-005, contracts/admin-api.md "Lists"): its pieces large
// enough to read from the bench, the button to its next stage, and "Move back" for a mistake. Read
// again whenever the window is looked at, as someone else may have moved it.
import { Container, Heading, Text, toast } from "@medusajs/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Moves, Stage } from "../../../../lib/order-stages";
import type { WorkshopOrder } from "../../../../lib/workshop";
import { DueDay, MoveButtons, StageNow, useMove } from "../../../lib/order-stage";
import { call } from "../../../lib/request";
import { PieceToMake } from "../../../lib/workshop-piece";

type Opened = WorkshopOrder & Moves;

const WorkshopOrderPage = () => {
  const { id } = useParams();
  const queryKey = ["casamia", "workshop", id];
  const queryClient = useQueryClient();
  const {
    data: order,
    error,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => call<Opened>(`/admin/workshop/${String(id)}`),
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    // An order that left the workshop is said at once.
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const { sure, move } = useMove<Opened>();

  const go = async (opened: Opened, to: Stage) => {
    if (!(await sure(opened, to))) return;
    setBusy(true);
    try {
      const after = await move(opened, to);
      if (after !== null) queryClient.setQueryData(queryKey, after);
    } catch (refused) {
      toast.error((refused as Error).message);
      // It may have moved, or been cancelled, since it was opened.
      await refetch();
    }
    setBusy(false);
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Link to="/workshop" className="txt-small underline">
          ← All orders to make
        </Link>
      </div>
      {error !== null || order === undefined ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          {error?.message ?? "Loading the order…"}
        </Text>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Heading level="h1">{`Order ${String(order.number)}`}</Heading>
              <StageNow stage={order.stage} />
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
