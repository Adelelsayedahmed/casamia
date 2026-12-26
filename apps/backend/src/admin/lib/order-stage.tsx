// An order's stage in the back office (feature 005, FR-001 to FR-006, contracts/admin-api.md
// "Stages"; picks taken while Adel was away, docs/decisions.md): what each stage is called and its
// colour, the due day, the button to the next stage with "Move back" beside it, and the timeline.
// Shared by the "Casamia order" panel, the Workshop's pages and the list above Medusa's orders.
import { Button, DropdownMenu, Heading, StatusBadge, Text, usePrompt } from "@medusajs/ui";
import { type ReactNode, useEffect, useRef } from "react";
import { DAY_SET } from "../../lib/delivery-plan";
import { isForward, type ShownStage, type Stage } from "../../lib/order-stages";
import type { TimelineLine } from "../../lib/order-timeline";
import { day, egp } from "./casamia-order";
import { slotName } from "./order-delivery";
import { call, type Refused, send } from "./request";

/** As the panel gets it (`progress`); the due day is YYYY-MM-DD. */
export interface Progress {
  stage: ShownStage;
  dueDay: string | null;
  late: boolean;
  next: Stage | null;
  back: Stage[];
  timeline: TimelineLine[];
}

export const STAGE_NAMES: Record<ShownStage, string> = {
  placed: "Placed",
  in_production: "In production",
  quality_check: "Quality check",
  ready: "Ready",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const COLOURS = {
  placed: "grey",
  in_production: "blue",
  quality_check: "purple",
  ready: "green",
  delivered: "green",
  cancelled: "red",
} as const;

export const StageBadge = ({ stage }: { stage: ShownStage }) => (
  <StatusBadge color={COLOURS[stage]}>{STAGE_NAMES[stage]}</StatusBadge>
);

/**
 * Where something stands, read out when it changes. The button that changed it may be gone by then: the
 * keyboard goes on from here, not from the top of the page.
 */
export const Now = ({ value, children }: { value: string; children: ReactNode }) => {
  const place = useRef<HTMLDivElement>(null);
  const before = useRef(value);
  useEffect(() => {
    if (before.current === value) return;
    before.current = value;
    if (document.activeElement === document.body) place.current?.focus();
  }, [value]);
  return (
    <div ref={place} tabIndex={-1} aria-live="polite" className="outline-none">
      {children}
    </div>
  );
};

/** The stage of the order on the page. */
export const StageNow = ({ stage }: { stage: ShownStage }) => (
  <Now value={stage}>
    <StageBadge stage={stage} />
  </Now>
);

/** "Due 2 Feb 2027", in red with "late" once it has passed; nothing without a due day. */
export const DueDay = ({ dueDay, late }: { dueDay: string | null; late: boolean }) =>
  dueDay === null ? null : (
    <Text
      size="small"
      weight={late ? "plus" : "regular"}
      className={late ? "text-ui-fg-error" : "text-ui-fg-subtle"}
    >
      {`${late ? "Late: due" : "Due"} ${day(dueDay)}`}
    </Text>
  );

const START = "Start production";
/** The button to each next stage, and what it asks first. */
const NEXT: Record<Exclude<Stage, "placed">, { button: string; says: string }> = {
  in_production: {
    button: START,
    says: "The customer's page says so, and they are emailed that we are making it, once per order.",
  },
  quality_check: {
    button: "To quality check",
    says: "The customer still sees “In production”, and isn't emailed.",
  },
  ready: {
    button: "Mark ready",
    says: "The customer's page says so, and they are emailed that it is ready, once per order.",
  },
};

/** The order a move is asked for, as it is on the page. */
export interface Movable {
  id: string;
  number: number | string;
  stage: ShownStage;
  next: Stage | null;
  back: Stage[];
}

/**
 * Moving an order: `sure` asks first; `move` does it, and asks once more while a payment the team
 * asked for is unpaid (FR-004). It answers what the backend did, or null when that was left alone;
 * a refusal is thrown.
 */
export function useMove<T>() {
  const confirm = usePrompt();
  const ask = (words: { title: string; description: string; confirmText: string }) =>
    confirm({ ...words, variant: "confirmation", cancelText: "Cancel" });

  const sure = ({ number, next }: Movable, to: Stage): Promise<boolean> => {
    if (to !== next) {
      return ask({
        title: `Move order ${String(number)} back to ${STAGE_NAMES[to]}?`,
        description:
          "Only to correct a mistake. The customer's page changes with it; nobody is emailed.",
        confirmText: "Move back",
      });
    }
    const { button, says } = NEXT[to as keyof typeof NEXT];
    return ask({
      title: `${button} · order ${String(number)}?`,
      description: says,
      confirmText: button,
    });
  };

  const move = async ({ id, stage }: Movable, to: Stage): Promise<T | null> => {
    const go = (more = {}) =>
      call<T>(`/admin/orders/${id}/stage`, send({ from: stage, to, ...more }));
    try {
      return await go();
    } catch (error) {
      // The amount comes only to who may go on without it.
      const { code, amount } = (error as Partial<Refused>).answer ?? {};
      if (code !== "payment_waiting" || typeof amount !== "number") throw error;
      const anyway = await ask({
        title: `${egp(amount)} is not paid yet`,
        description: "The customer was asked for it before this order goes on. Start anyway?",
        confirmText: "Start anyway",
      });
      return anyway ? await go({ confirmUnpaid: true }) : null;
    }
  };
  return { sure, move };
}

/** The next stage as the main button, and the earlier ones under "Move back". */
export const MoveButtons = ({
  next,
  back,
  busy,
  onMove,
}: Pick<Movable, "next" | "back"> & { busy: boolean; onMove: (to: Stage) => void }) => (
  <div className="flex flex-wrap items-center gap-2">
    {back.length > 0 && (
      <DropdownMenu>
        <DropdownMenu.Trigger asChild>
          <Button size="small" variant="secondary" disabled={busy}>
            Move back
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end">
          {/* The nearest first: most mistakes are one step. */}
          {back.toReversed().map((stage) => (
            <DropdownMenu.Item
              key={stage}
              onClick={() => {
                onMove(stage);
              }}
            >
              {`To ${STAGE_NAMES[stage]}`}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu>
    )}
    {next !== null && (
      <Button
        size="small"
        variant="primary"
        disabled={busy}
        onClick={() => {
          onMove(next);
        }}
      >
        {NEXT[next as keyof typeof NEXT].button}
      </Button>
    )}
  </div>
);

/** "2 Feb 2027, 14:05", in Egypt. "Africa/Cairo" is only the time zone's identifier. */
const MOMENT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

/** "In production", "Back to Placed", "Delivery day: Wednesday 6 January 2027", … */
function happened({ from, to, slot }: TimelineLine): string {
  if (to === DAY_SET) {
    return slot ? `Delivery day: ${slotName(slot)}` : "Delivery day removed";
  }
  const stage = STAGE_NAMES[to as ShownStage];
  return from === null || isForward(from, to) ? stage : `Back to ${stage}`;
}

/** Every move with when, who, and whether the customer was emailed, the latest first. */
const Timeline = ({ timeline }: Pick<Progress, "timeline">) => (
  <ol aria-label="Timeline, latest first" className="flex flex-col gap-y-2">
    {timeline.toReversed().map((line, index) => (
      <li key={timeline.length - index}>
        <Text size="small">{happened(line)}</Text>
        <Text size="xsmall" className="text-ui-fg-subtle">
          {[
            MOMENT.format(new Date(line.at)),
            ...(line.by === null ? [] : [`by ${line.by}`]),
            ...(line.told ? ["the customer was emailed"] : []),
          ].join(" · ")}
        </Text>
      </li>
    ))}
  </ol>
);

/** The stage's part of the "Casamia order" panel. */
export const StagePart = ({
  progress,
  busy,
  onMove,
}: {
  progress: Progress;
  busy: boolean;
  onMove: (to: Stage) => void;
}) => (
  <div className="flex flex-col gap-y-3 px-6 py-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Heading level="h3">Stage</Heading>
        <StageNow stage={progress.stage} />
        <DueDay {...progress} />
      </div>
      <MoveButtons {...progress} busy={busy} onMove={onMove} />
    </div>
    <Timeline timeline={progress.timeline} />
  </div>
);
