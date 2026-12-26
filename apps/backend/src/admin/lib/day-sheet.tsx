// One day's deliveries on paper, for the driver (feature 005, FR-010): each order with its hours, number,
// name, mobile, whole address, pieces, note and the cash to collect. It stands beside the back office,
// not in it, so that printing leaves everything else out and a long day runs over several pages; on
// the screen it is not seen. Black on white, also with the back office in its dark colours.
import { createPortal } from "react-dom";
import type { Deliveries, Stop } from "../../lib/deliveries";
import type { DeliveryPlan } from "../../lib/delivery-plan";
import { egp } from "./casamia-order";
import { broughtBy, hours, longDay } from "./order-delivery";
import { addressLines, cashOf, pieceLine, warnings } from "./stop-words";

const STYLE = `
@media screen { #day-sheet { display: none } }
@media print {
  @page { margin: 14mm }
  html, body { height: auto !important; overflow: visible !important; background: #fff !important }
  html { color-scheme: light !important }
  body > :not(#day-sheet) { display: none !important }
}
#day-sheet { color: #000; background: #fff; font: 11pt/1.45 Arial, sans-serif }
#day-sheet h1 { font-size: 16pt; margin: 0 }
#day-sheet h2 { font-size: 12.5pt; margin: 0 }
#day-sheet p { margin: 0 }
#day-sheet ol { list-style: none; margin: 5mm 0 0; padding: 0 }
#day-sheet li { border-top: 1px solid #000; padding: 4mm 0; break-inside: avoid }
#day-sheet .row { display: flex; justify-content: space-between; gap: 8mm }
#day-sheet .cash { font-weight: 700; white-space: nowrap }
#day-sheet .note { white-space: pre-line }
`;

const Sheet = ({ stop }: { stop: Stop }) => {
  // On a day's sheet, every stop has its plan.
  const plan = stop.plan as DeliveryPlan;
  const at = hours(plan);
  const order = `Order ${String(stop.number)}`;
  return (
    <li>
      <div className="row">
        <h2>{at === null ? order : `${at} · ${order}`}</h2>
        <p className="cash">
          {stop.toCollect === 0 ? "Nothing to collect" : `Collect ${egp(stop.toCollect)}`}
        </p>
      </div>
      {warnings(stop).map((line) => (
        <p key={line}>
          <strong>{line}</strong>
        </p>
      ))}
      <p>
        <strong>{stop.name}</strong> · <span dir="ltr">{stop.mobile}</span>
      </p>
      {addressLines(stop).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {stop.pieces.map((piece, index) => (
        <p key={index}>{pieceLine(piece)}</p>
      ))}
      {plan.note !== null && (
        <p className="note">
          {"Note: "}
          <bdi>{plan.note}</bdi>
        </p>
      )}
      {plan.carrier !== null && plan.carrier !== "casamia" && (
        <p>{`With: ${String(broughtBy(plan))}`}</p>
      )}
    </li>
  );
};

export const DaySheet = ({ day, stops }: Deliveries["days"][number]) =>
  createPortal(
    <section id="day-sheet" aria-label={`Deliveries on ${longDay(day)}`}>
      <style>{STYLE}</style>
      <h1>{`Casamia deliveries · ${longDay(day)}`}</h1>
      <p>{`${String(stops.length)} in all · ${egp(cashOf(stops))} to collect`}</p>
      <ol>
        {stops.map((stop) => (
          <Sheet key={stop.id} stop={stop} />
        ))}
      </ol>
    </section>,
    document.body,
  );
