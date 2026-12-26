// The ways to pay as the owner reads them in the reports and in their file (feature 005, FR-042,
// FR-044): one list, so that the page and the file never name one differently.
import type { PaymentWay } from "./order-payments";

export const WAY_NAMES: Record<PaymentWay, string> = {
  online: "Online",
  cash_showroom: "Cash at the showroom",
  card_machine: "Card machine at the showroom",
  cash_on_delivery: "Cash on delivery",
  bank_transfer: "Bank transfer",
};
