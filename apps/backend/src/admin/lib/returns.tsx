// The words of a return in the back office (feature 005 phase 6, FR-037, FR-040), on the "Casamia
// order" panel and on the Returns page.
import { Text } from "@medusajs/ui";
import { egyptDay } from "../../lib/egypt-days";
import type { PanelReturn } from "../../lib/order-returns";
import type { ReturnStatus, BackBy, Reason } from "../../modules/return-request/values";
import { day } from "./casamia-order";

export const REASON_NAMES: Record<Reason, string> = {
  changed_mind: "Changed their mind",
  faulty: "Faulty or damaged",
  wrong_piece: "Not what they ordered",
};

export const BACK_BY_NAMES: Record<BackBy, string> = {
  collected: "We collect it",
  showroom: "They bring it to the showroom",
};

interface ShownStatus {
  name: string;
  color: "orange" | "blue" | "purple" | "green" | "red";
}

const STATUS: Record<ReturnStatus, ShownStatus> = {
  sent: { name: "Waiting for your answer", color: "orange" },
  accepted: { name: "Accepted: on its way back", color: "blue" },
  received: { name: "Pieces are back", color: "purple" },
  refunded: { name: "Closed", color: "green" },
  declined: { name: "Declined", color: "red" },
};
const NOT_SENT: ShownStatus = { name: "Refund not sent yet", color: "purple" };

/** Where it stands, as the team reads it, and its colour: closed only once its money is sent. */
export const returnStatus = ({
  status,
  onItsWay,
}: Pick<PanelReturn, "status" | "onItsWay">): ShownStatus =>
  onItsWay > 0 ? NOT_SENT : STATUS[status];

/** The day its refund is due, in red once it has passed (FR-040). */
export const RefundDue = ({ refundDue }: { refundDue: string }) => {
  const late = refundDue < egyptDay(new Date());
  return (
    <Text size="small" weight="plus" className={late ? "text-ui-fg-error" : ""}>
      {`${late ? "Late: the refund was due" : "Refund due"} by ${day(refundDue)}`}
    </Text>
  );
};
