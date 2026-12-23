"use client";
// Checkout (feature 003, US2; docs/homepage-design.md "Checkout and the order page", option A):
// the contact, the address with the governorate's fee and the payment on the left; "Your order"
// and "Place order" beside them on computers, after them on phones. Picking a governorate saves
// the details on the bag, so the shop sets its fee and the total includes it. "Place order"
// checks the fields here first, saves them, and places the order only if its total is still the
// one shown (FR-014). Placed, the order's page opens with the thank-you. The code field opens "Your
// order"; a code goes to the shop after the details saved before it (US5).
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { CouponField } from "@/components/bag/CouponField";
import { Link } from "@/components/ui/Link";
import { applyCode, type BagAnswer, removeCode } from "@/lib/bag/client";
import type { BagView } from "@/lib/bag/schema";
import { type DetailsAnswer, placeOrder, saveDetails } from "@/lib/checkout/client";
import {
  DETAIL_FIELDS,
  type DetailField,
  type Details,
  wrongDetails,
} from "@/lib/checkout/details";
import type { GovernorateFee as Fee } from "@/lib/checkout/schema";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { type DialCountry, dialCountries, mobileLengthFits, mobileNumber } from "@casamia/phone";
import { AddressFields } from "./AddressFields";
import { CashNote } from "./CashNote";
import { ContactFields } from "./ContactFields";
import type { FieldErrors } from "./fields";
import { canOrderTo } from "./GovernorateFee";
import { Place } from "./Place";

interface Props {
  bag: BagView;
  fees: Fee[];
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
}

export function CheckoutScreen({ bag: first, fees, whatsApp }: Props) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [bag, setBag] = useState(first);
  const [governorate, setGovernorate] = useState(first.address?.governorate ?? "");
  const [country, setCountry] = useState(dialCountries[0] as DialCountry);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  // The lines whose price changed when placing was refused: their price before (FR-014).
  const [was, setWas] = useState<Record<string, number>>({});
  // Only the latest governorate's answer is shown.
  const asked = useRef(0);
  // The details go to the shop one after another, in the order they were made: sent at once, an
  // older governorate could reach the bag last (as the bag page's changes).
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const toBag = `/${locale}${paths.bag}`;

  /** The form's details; the mobile in E.164, or "" while it is not a number. */
  async function read(): Promise<Details> {
    const elements = (form.current as HTMLFormElement).elements;
    const value = (name: DetailField) => (elements.namedItem(name) as HTMLInputElement).value;
    const details = Object.fromEntries(DETAIL_FIELDS.map((f) => [f, value(f)])) as Details;
    let mobile = mobileNumber(details.mobile.trim(), country.code);
    // A number from outside Egypt must also have a length its country uses (as booking's).
    if (mobile !== null && !mobile.startsWith("+20") && !(await mobileLengthFits(mobile))) {
      mobile = null;
    }
    return { ...details, mobile: mobile ?? "" };
  }

  function show(fields: DetailField[]) {
    setErrors(Object.fromEntries(fields.map((field) => [field, true])));
    const firstWrong = fields[0];
    if (firstWrong === undefined) return;
    ((form.current as HTMLFormElement).elements.namedItem(firstWrong) as HTMLElement).focus();
  }

  /** Saves the details once every save made before has its answer. */
  function save(details: Promise<Details>): Promise<DetailsAnswer> {
    const answer = Promise.all([details, saving.current]).then(([d]) => saveDetails(locale, d));
    saving.current = answer;
    return answer;
  }

  /** A code applied or taken off, after the details saved before it; its bag is shown. */
  function code(work: () => Promise<BagAnswer>): Promise<BagAnswer> {
    const answer = saving.current.then(work);
    saving.current = answer;
    void answer.then((done) => {
      if ("bag" in done) setBag(done.bag);
    });
    return answer;
  }

  async function pick(code: string) {
    setGovernorate(code);
    const turn = ++asked.current;
    const answer = await save(read().then((details) => ({ ...details, governorate: code })));
    if (turn === asked.current && "bag" in answer) setBag(answer.bag);
  }

  async function place() {
    setProblem(null);
    const details = await read();
    const wrong = wrongDetails(details);
    show(wrong);
    if (wrong.length > 0) return;
    const shown = bag;
    const saved = await save(Promise.resolve(details));
    if ("error" in saved) {
      if (saved.error === "no_bag") router.push(toBag);
      else setProblem(t("problems.failed"));
      return;
    }
    const answer = await placeOrder(locale, shown.total);
    if ("address" in answer) {
      router.push(answer.address);
      return;
    }
    switch (answer.error) {
      case "changed": {
        // Saving the details checked the bag, and a code it took off was said there, once.
        const now =
          answer.bag === undefined
            ? saved.bag
            : { ...answer.bag, codeRemoved: answer.bag.codeRemoved ?? saved.bag.codeRemoved };
        const before = new Map(shown.lines.map((line) => [line.id, line.unitPrice]));
        const moved = now.lines.filter(
          (line) => before.has(line.id) && before.get(line.id) !== line.unitPrice,
        );
        setWas(Object.fromEntries(moved.map((line) => [line.id, before.get(line.id) as number])));
        setBag(now);
        const one = moved.length === 1 ? moved[0] : undefined;
        setProblem(
          one === undefined
            ? t("problems.changed")
            : t("problems.changedOne", {
                name: one.title,
                price: formatPrice(one.unitPrice, locale),
              }),
        );
        return;
      }
      case "details":
        show(DETAIL_FIELDS.filter((field) => answer.fields?.includes(field)));
        return;
      case "unavailable":
      case "no_bag":
        router.push(toBag);
        return;
      case "no_delivery":
        setProblem(t("problems.noDelivery"));
        return;
      case "too_many":
        setProblem(t("problems.tooMany"));
        return;
      default:
        setProblem(t("problems.failed"));
    }
  }

  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-16 desktop:pb-[120px]">
      <Link href={paths.bag} className="border-b border-current pb-px text-[13.5px]">
        {t("back")}
      </Link>
      <h1 className="mt-[18px] font-serif text-[40px] leading-none font-light desktop:text-[56px]">
        {t("title")}
      </h1>
      <div className="mt-8 grid items-start gap-9 desktop:mt-11 desktop:grid-cols-[minmax(0,1fr)_420px] desktop:gap-20">
        {/* No submit button: Enter in a field places nothing; "Place order" does. */}
        <form ref={form} noValidate>
          <ContactFields
            errors={errors}
            country={country}
            onCountry={setCountry}
            email={first.email ?? ""}
          />
          <AddressFields
            fees={fees}
            governorate={governorate}
            onGovernorate={(code) => {
              void pick(code);
            }}
            errors={errors}
            saved={first.address}
            whatsApp={whatsApp}
          />
          <CashNote />
        </form>
        <aside className="desktop:sticky desktop:top-[150px]">
          <Place
            lines={bag.lines.map((line) => ({ ...line, key: line.id, was: was[line.id] }))}
            pieces={bag.pieces}
            coupon={bag.coupon}
            deliveryFee={bag.delivery?.fee ?? null}
            deliveryWaived={(bag.delivery?.waivedBy ?? null) !== null}
            codeField={
              <CouponField
                bag={bag}
                onApply={(typed) => code(() => applyCode(locale, typed))}
                onRemove={() => code(() => removeCode(locale))}
              />
            }
            total={bag.total}
            vat={bag.vat}
            problem={problem}
            canPlace={canOrderTo(fees, governorate)}
            onPlace={place}
          />
        </aside>
      </div>
    </div>
  );
}
