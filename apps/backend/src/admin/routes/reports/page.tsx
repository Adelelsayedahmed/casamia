// The "Reports" page (feature 005, FR-042 to FR-044, contracts/admin-api.md "Reports"; a pick taken
// while Adel was away, docs/decisions.md): this month, last month or any days, as four figures, the
// money by way of paying, the ten best sellers, and what is still to pay. The backend works every
// figure out; the days are in the page's address, so going back from an order finds them again. Read
// again whenever the window is looked at.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Input, Label, Table, Text } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { egyptDay, isDay } from "../../../lib/egypt-days";
import type { NamedOrder, Period, Report } from "../../../lib/reports";
import { WAY_NAMES } from "../../../lib/way-names";
import { day, egp } from "../../lib/casamia-order";
import { call } from "../../lib/request";

/** How many orders still to pay show before "Show all". */
const FIRST = 20;
/** The cells of a column of figures: on a phone the words beside them wrap, not the amounts. */
const AMOUNT = "text-end tabular-nums whitespace-nowrap";
/** A long name without a space, or an email, wraps too. */
const NAME = "[overflow-wrap:anywhere]";

/** This month up to today, so the days said are the days counted. */
const thisMonth = (today: string): Period => ({ from: `${today.slice(0, 7)}-01`, to: today });

function lastMonth(today: string): Period {
  const end = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  end.setUTCDate(0);
  const to = end.toISOString().slice(0, 10);
  return thisMonth(to);
}

/** A real day of this century, as the backend takes it. */
const isAsked = (day: string) => isDay(day) && day.startsWith("20");

/** The days in the page's address, if they are days in order. */
function asked(params: URLSearchParams): Period | null {
  const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
  return isAsked(from) && isAsked(to) && from <= to ? { from, to } : null;
}

const same = (a: Period, b: Period) => a.from === b.from && a.to === b.to;

const daysOf = ({ from, to }: Period) => (from === to ? day(from) : `${day(from)} to ${day(to)}`);

const orders = (count: number, what = "") =>
  `${count.toLocaleString("en-US")} ${what}${count === 1 ? "order" : "orders"}`;

/** One of the figures at the top. */
const Figure = ({ name, value, more }: { name: string; value: string; more: string }) => (
  <div className="flex flex-col gap-y-1 px-6 py-4">
    <dt className="txt-compact-small text-ui-fg-subtle">{name}</dt>
    <dd className="h1-core tabular-nums">{value}</dd>
    <dd className="txt-compact-small text-ui-fg-subtle tabular-nums">{more}</dd>
  </div>
);

const Part = ({
  title,
  about,
  children,
}: {
  title: string;
  about: string;
  children: ReactNode;
}) => (
  <Container className="divide-y p-0">
    <div className="px-6 py-4">
      <Heading level="h2">{title}</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        {about}
      </Text>
    </div>
    {children}
  </Container>
);

const Nothing = ({ children }: { children: string }) => (
  <Text size="small" className="text-ui-fg-subtle px-6 py-4">
    {children}
  </Text>
);

const Money = ({ report }: { report: Report }) => {
  const line = (name: string, amount: number, bold = false) => (
    <Table.Row key={name} className={bold ? "font-medium text-ui-fg-base" : undefined}>
      <Table.Cell>{name}</Table.Cell>
      <Table.Cell className={AMOUNT}>{egp(amount)}</Table.Cell>
    </Table.Row>
  );
  return (
    <Part title="Money collected" about="On the day it was paid, whenever the order was placed.">
      <Table aria-label="Money collected">
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Way of paying</Table.HeaderCell>
            <Table.HeaderCell className="text-end">Amount</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {report.collected.map(({ way, amount }) => line(WAY_NAMES[way], amount))}
          {line("Collected in all", report.net + report.refunded, true)}
          {line("Refunded", report.refunded)}
          {line("Net collected", report.net, true)}
        </Table.Body>
      </Table>
    </Part>
  );
};

const BestSellers = ({ pieces }: { pieces: Report["bestSellers"] }) => (
  <Part
    title="Best sellers"
    about="On the orders placed in these days, after codes, without delivery. Cancelled orders and returned pieces are left out."
  >
    {pieces.length === 0 ? (
      <Nothing>No pieces were sold in these days.</Nothing>
    ) : (
      <Table aria-label="Best sellers">
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Piece</Table.HeaderCell>
            <Table.HeaderCell className="text-end">Sold</Table.HeaderCell>
            <Table.HeaderCell className="text-end">Amount</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {pieces.map(({ productId, name, photo, pieces: sold, amount }) => (
            <Table.Row key={productId ?? name}>
              <Table.Cell>
                <div className="flex items-center gap-x-3 py-2">
                  {photo === null ? (
                    <div className="bg-ui-bg-component size-8 shrink-0 rounded" />
                  ) : (
                    <img src={photo} alt="" className="size-8 shrink-0 rounded object-cover" />
                  )}
                  <span className={NAME}>{name}</span>
                </div>
              </Table.Cell>
              <Table.Cell className={AMOUNT}>{sold.toLocaleString("en-US")}</Table.Cell>
              <Table.Cell className={AMOUNT}>{egp(amount)}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    )}
  </Part>
);

const StillToPay = ({ stillToPay }: { stillToPay: Report["stillToPay"] }) => {
  const [all, setAll] = useState(false);
  const count = stillToPay.orders.length;
  // The button goes once pressed: the keyboard goes on from the first order it brought.
  const next = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (all) next.current?.focus();
  }, [all]);
  return (
    <Part
      title="Still to pay"
      about="Cash-on-delivery orders not paid in full, the oldest first. As it stands now, whatever the days above."
    >
      {count === 0 ? (
        <Nothing>No cash-on-delivery order has anything left to pay.</Nothing>
      ) : (
        <Table aria-label="Still to pay">
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Order</Table.HeaderCell>
              <Table.HeaderCell>Customer</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Still to pay</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {stillToPay.orders
              .slice(0, all ? count : FIRST)
              .map(({ id, number, name, amount }, at) => (
                <Table.Row key={id}>
                  <Table.Cell>
                    <Link
                      ref={at === FIRST ? next : null}
                      to={`/orders/${id}`}
                      className="underline"
                    >{`#${String(number)}`}</Link>
                  </Table.Cell>
                  <Table.Cell className={NAME}>{name}</Table.Cell>
                  <Table.Cell className={AMOUNT}>{egp(amount)}</Table.Cell>
                </Table.Row>
              ))}
            <Table.Row className="font-medium text-ui-fg-base">
              <Table.Cell>In all</Table.Cell>
              <Table.Cell>{orders(count)}</Table.Cell>
              <Table.Cell className={AMOUNT}>{egp(stillToPay.total)}</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>
      )}
      {!all && count > FIRST && (
        <div className="px-6 py-3">
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              setAll(true);
            }}
          >
            {`Show all ${orders(count)}`}
          </Button>
        </div>
      )}
    </Part>
  );
};

/** Orders that are in none of the figures, so that none is missed. */
const NotCounted = ({ orders: left }: { orders: NamedOrder[] }) => (
  <Container className="px-6 py-4">
    <Heading level="h2">{`${orders(left.length)} not counted`}</Heading>
    <Text size="small" className="text-ui-fg-subtle">
      The amounts of these can&apos;t be worked out, so none of the figures has them, whatever the
      days: more than 99 of one piece, half a pound, or a code worth more than its pieces. Put them
      right with “Edit order”.
    </Text>
    <ul aria-label="Not counted" className="mt-2 flex flex-col gap-y-1">
      {left.map(({ id, number, name }) => (
        <li key={id} className={`txt-small ${NAME}`}>
          <Link to={`/orders/${id}`} className="underline">{`#${String(number)}`}</Link>
          {` ${name}`}
        </li>
      ))}
    </ul>
  </Container>
);

const ReportsPage = () => {
  const [params, setParams] = useSearchParams();
  /** The days typed and not shown yet. */
  const [typed, setTyped] = useState<Partial<Period>>({});
  // Read each time the page draws, so a page left open overnight counts the new day.
  const today = egyptDay(new Date());
  const period = asked(params) ?? thisMonth(today);
  const query = new URLSearchParams({ ...period }).toString();
  const { data, isError, isFetching } = useQuery({
    queryKey: ["casamia", "reports", query],
    queryFn: () => call<Report>(`/admin/reports?${query}`),
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
  });
  const show = (days: Period | Record<string, never>) => {
    setTyped({});
    setParams({ ...days });
  };
  return (
    <div className="flex flex-col gap-y-3" aria-busy={isFetching}>
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-4">
          <div>
            <Heading level="h1">Reports</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Orders, money and best sellers, in Egypt&apos;s days.
            </Text>
          </div>
          <Button size="small" variant="secondary" asChild>
            <a href={`/admin/reports/export?${query}`} download>
              Download CSV
            </a>
          </Button>
        </div>
        <form
          className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4"
          onSubmit={(event) => {
            event.preventDefault();
            const days = { ...period, ...typed };
            // The other way round means the same days.
            show(days.from <= days.to ? days : { from: days.to, to: days.from });
          }}
        >
          <div className="flex gap-x-2">
            {(
              [
                // Without days in the address, so it is still this month tomorrow.
                ["This month", thisMonth(today), {}],
                ["Last month", lastMonth(today), lastMonth(today)],
              ] as const
            ).map(([name, days, kept]) => (
              <Button
                key={name}
                type="button"
                size="small"
                variant={same(days, period) ? "primary" : "secondary"}
                aria-pressed={same(days, period)}
                onClick={() => {
                  show(kept);
                }}
              >
                {name}
              </Button>
            ))}
          </div>
          {(["from", "to"] as const).map((end) => (
            <div key={end} className="flex items-center gap-x-2">
              <Label htmlFor={`report-${end}`} size="small">
                {end === "from" ? "From" : "To"}
              </Label>
              <Input
                id={`report-${end}`}
                type="date"
                size="small"
                required
                min="2000-01-01"
                max="2099-12-31"
                value={typed[end] ?? period[end]}
                onChange={(event) => {
                  setTyped({ ...typed, [end]: event.target.value });
                }}
              />
            </div>
          ))}
          <Button type="submit" size="small" variant="secondary">
            Show
          </Button>
        </form>
        <div aria-live="polite" className="px-6 py-4">
          <Heading level="h2">{daysOf(period)}</Heading>
          {data === undefined && (
            <Text size="small" className="text-ui-fg-subtle">
              {isError
                ? "The report could not be worked out. Reload the page to try again."
                : "Working out the figures…"}
            </Text>
          )}
          {data !== undefined && isError && (
            <Text size="small" className="text-ui-fg-error">
              These figures could not be read again and may be old. Reload the page to try again.
            </Text>
          )}
        </div>
        {data !== undefined && (
          <dl className="grid divide-y sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4">
            <Figure
              name="Orders placed"
              value={egp(data.placed.total)}
              more={orders(data.placed.count)}
            />
            <Figure
              name="Orders cancelled"
              value={egp(data.cancelled.total)}
              more={orders(data.cancelled.count)}
            />
            <Figure
              name="Net collected"
              value={egp(data.net)}
              more={`${egp(data.net + data.refunded)} less ${egp(data.refunded)} refunded`}
            />
            <Figure
              name="Still to pay now"
              value={egp(data.stillToPay.total)}
              more={orders(data.stillToPay.orders.length, "cash-on-delivery ")}
            />
          </dl>
        )}
      </Container>
      {data !== undefined && (
        <>
          {data.notCounted.length > 0 && <NotCounted orders={data.notCounted} />}
          <Money report={data} />
          <BestSellers pieces={data.bestSellers} />
          <StillToPay stillToPay={data.stillToPay} />
        </>
      )}
    </div>
  );
};

export const config = defineRouteConfig({
  label: "Reports",
  rank: 18,
  permissions: ["casamia_reports:read"],
});

export default ReportsPage;
