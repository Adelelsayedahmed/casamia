// The "Ask to return" page of an order (feature 005, FR-036), by its link or in the account: which
// order it is, then the form.
import { useTranslations } from "next-intl";
import type { OrderView, ReturnOffer } from "@/lib/checkout/schema";
import { ReturnForm } from "./ReturnForm";

interface Props {
  order: OrderView;
  offer: ReturnOffer;
  /** The storefront's route for this order's returns. */
  path: string;
  /** The order's page. */
  back: string;
}

export function ReturnView({ order, offer, path, back }: Props) {
  const t = useTranslations("order");
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-12 pb-20 desktop:px-gutter desktop:pt-14 desktop:pb-[120px]">
      <p className="text-[14.5px]">{t("number", { number: order.number })}</p>
      <h1 className="mt-1 font-serif text-[34px] leading-[1.1] font-light desktop:text-[40px]">
        {t("returns.ask")}
      </h1>
      <p className="mt-2.5 max-w-[60ch] text-[15px]">{t("return.lead")}</p>
      <ReturnForm
        offer={offer}
        lines={order.lines}
        owes={order.payment.stillToPay > 0}
        path={path}
        back={back}
      />
    </div>
  );
}
