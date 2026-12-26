// The "Deliveries" page (feature 005, FR-009, FR-010, contracts/admin-api.md "Deliveries"; a pick taken
// while Adel was away, docs/decisions.md): the orders ready with no day, those whose day has passed,
// then the coming days, each with its deliveries by the hour and the cash to collect. "Print" gives
// the driver one day on paper. A day is set on the order, a press away.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Text, toast } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Deliveries, Stop } from "../../../lib/deliveries";
import { egp } from "../../lib/casamia-order";
import { DaySheet } from "../../lib/day-sheet";
import { broughtBy, hours, longDay } from "../../lib/order-delivery";
import { StageBadge } from "../../lib/order-stage";
import { call } from "../../lib/request";
import { addressLines, CANCEL_ASKED, cashOf, pieceLine } from "../../lib/stop-words";

const Delivery = ({ stop, passed = false }: { stop: Stop; passed?: boolean }) => {
  const { plan } = stop;
  const at = plan === null ? null : hours(plan);
  const by = plan === null ? null : broughtBy(plan);
  return (
    <li className="grid gap-x-6 gap-y-3 px-6 py-4 md:grid-cols-[1fr_1fr_1fr]">
      <div className="flex flex-col items-start gap-y-1">
        <Heading level="h3">
          <Link to={`/orders/${stop.id}`} className="underline">
            {`Order ${String(stop.number)}`}
          </Link>
        </Heading>
        {passed && plan !== null && (
          <Text size="small" weight="plus" className="text-ui-fg-error">
            {`Was for ${longDay(plan.day)}`}
          </Text>
        )}
        {at !== null && (
          <Text size="small" weight="plus">
            {at}
          </Text>
        )}
        {by !== null && <Text size="small">{by}</Text>}
        {/* A day can be agreed before the order is ready. */}
        {stop.stage !== "ready" && <StageBadge stage={stop.stage} />}
        {stop.cancelAsked && (
          <Text size="small" weight="plus" className="text-ui-fg-error">
            {CANCEL_ASKED}
          </Text>
        )}
      </div>
      <div className="flex flex-col gap-y-1">
        <Text size="small" weight="plus">
          {stop.name}
        </Text>
        <a
          href={`tel:${stop.mobile.replace(/\s/g, "")}`}
          dir="ltr"
          className="txt-small self-start"
        >
          {stop.mobile}
        </a>
        {addressLines(stop).map((line) => (
          <Text key={line} size="small" className="text-ui-fg-subtle">
            {line}
          </Text>
        ))}
      </div>
      <div className="flex flex-col gap-y-1">
        {stop.pieces.map((piece, index) => (
          <Text key={index} size="small">
            {pieceLine(piece)}
          </Text>
        ))}
        {plan !== null && plan.note !== null && (
          <Text size="small" className="text-ui-fg-subtle whitespace-pre-line">
            {"Note: "}
            <bdi>{plan.note}</bdi>
          </Text>
        )}
        <Text size="small" weight="plus">
          {stop.toCollect === 0 ? "Nothing to collect" : `${egp(stop.toCollect)} to collect`}
        </Text>
      </div>
    </li>
  );
};

const Part = ({
  title,
  says,
  stops,
  passed,
}: {
  title: string;
  says: string;
  stops: Stop[];
  passed?: boolean;
}) => (
  <Container className="divide-y p-0">
    <div className="px-6 py-4">
      <Heading level="h2">{title}</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        {says}
      </Text>
    </div>
    <ul className="divide-y">
      {stops.map((stop) => (
        <Delivery key={stop.id} stop={stop} passed={passed === true} />
      ))}
    </ul>
  </Container>
);

const DeliveriesPage = () => {
  const { data, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["casamia", "deliveries"],
    queryFn: () => call<Deliveries>("/admin/deliveries"),
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
  });
  // The day on paper, as it is when "Print" is pressed: what is paid, moved or cancelled elsewhere
  // since the page was read is on it. It stays on the page, unseen, as a phone may print a moment later.
  const [print, setPrint] = useState<{ day: string; readAt: number } | null>(null);
  const sheet = data?.days.find(({ day }) => day === print?.day);
  useEffect(() => {
    if (print?.readAt === dataUpdatedAt) window.print();
  }, [print, dataUpdatedAt]);
  const printDay = async (day: string) => {
    const now = await refetch();
    if (now.isError) {
      toast.error("The day could not be read again to print it. Try once more");
    } else if (now.data?.days.some((one) => one.day === day) === true) {
      setPrint({ day, readAt: now.dataUpdatedAt });
    } else {
      toast.info(`Nothing is left to deliver on ${longDay(day)}`);
    }
  };
  const nothing =
    data !== undefined && data.noDay.length + data.overdue.length + data.days.length === 0;
  return (
    <div className="flex flex-col gap-y-3">
      <Container className="px-6 py-4">
        <Heading level="h1">Deliveries</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          {data === undefined
            ? isError
              ? "The deliveries could not be loaded. Reload the page to try again."
              : "Loading the deliveries…"
            : nothing
              ? "Nothing to deliver yet. An order comes here once it is ready, or has a delivery day."
              : "Open an order to set its day, or to mark it delivered."}
        </Text>
      </Container>
      {data !== undefined && data.noDay.length > 0 && (
        <Part
          title="Ready, no day yet"
          says="Call the customer to agree on a day, then set it on the order."
          stops={data.noDay}
        />
      )}
      {data !== undefined && data.overdue.length > 0 && (
        <Part
          title="Day passed"
          says="Not marked delivered on their day."
          stops={data.overdue}
          passed
        />
      )}
      {data?.days.map((one) => {
        const count = one.stops.length;
        return (
          <Container key={one.day} className="divide-y p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <div>
                <Heading level="h2">{longDay(one.day)}</Heading>
                <Text size="small" className="text-ui-fg-subtle">
                  {`${String(count)} ${count === 1 ? "delivery" : "deliveries"} · ${egp(cashOf(one.stops))} to collect`}
                </Text>
              </div>
              <Button
                size="small"
                variant="secondary"
                aria-label={`Print ${longDay(one.day)}`}
                onClick={() => void printDay(one.day)}
              >
                Print
              </Button>
            </div>
            <ul className="divide-y">
              {one.stops.map((stop) => (
                <Delivery key={stop.id} stop={stop} />
              ))}
            </ul>
          </Container>
        );
      })}
      {sheet !== undefined && <DaySheet {...sheet} />}
    </div>
  );
};

export const config = defineRouteConfig({
  label: "Deliveries",
  rank: 2,
  permissions: ["casamia_deliveries:read"],
});

export default DeliveriesPage;
