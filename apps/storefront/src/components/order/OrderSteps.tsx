// The steps of an order on its way (feature 005, FR-011; docs/homepage-design.md "Following an
// order"; a pick taken while Adel was away, docs/decisions.md): Placed, In production when something
// is made to order, Ready, then Delivered or Cancelled, each with its day in Egypt once reached. Down
// the page on a phone, along one line on a computer. The line is ink up to where the order stands,
// and grey for what comes next.
import { useLocale, useTranslations } from "next-intl";
import type { OrderStep } from "@/lib/checkout/schema";
import { shortDay } from "@/lib/dates";

export function OrderSteps({ steps }: { steps: OrderStep[] }) {
  const t = useTranslations("order");
  const locale = useLocale();
  return (
    <ol
      aria-label={t("statusTitle")}
      className="mt-[22px] flex flex-col text-[13.5px] desktop:flex-row"
    >
      {steps.map(({ key, state, on }, at) => {
        const next = state === "next";
        const last = at === steps.length - 1;
        // From this step's dot to the one after it: grey while that one is still to come.
        const line = steps[at + 1]?.state === "next" ? "before:bg-line" : "before:bg-ink";
        return (
          <li
            key={key}
            aria-current={state === "now" ? "step" : undefined}
            className={`relative flex gap-3 pb-4 last:pb-0 desktop:flex-1 desktop:flex-col desktop:gap-2.5 desktop:pb-0 desktop:pe-3 ${
              last
                ? ""
                : `before:absolute before:start-[4.5px] before:top-[9px] before:h-full before:w-px desktop:before:start-0 desktop:before:top-[4.5px] desktop:before:h-px desktop:before:w-full ${line}`
            } ${next ? "text-mute" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`relative mt-[5px] size-2.5 shrink-0 rounded-full border desktop:mt-0 ${
                next ? "border-line bg-paper" : "border-ink bg-ink"
              }`}
            />
            <span className={state === "now" ? "font-medium" : undefined}>
              {t(key)}
              {on !== null && (
                <>
                  {" "}
                  <span className="font-normal desktop:block">{shortDay(on, locale)}</span>
                </>
              )}
              {next && <span className="sr-only">{t("notYet")}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
