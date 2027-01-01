"use client";
// Checkout (feature 003, US2; docs/homepage-design.md "Checkout and the order page", option A):
// the contact, the address with the governorate's fee and the payment on the left; "Your order"
// and "Place order" beside them on computers, after them on phones. Picking a governorate saves
// the details on the bag, so the shop sets its fee and the total includes it. "Place order"
// checks the fields here first, saves them, and places the order only if its total is still the
// one shown (FR-014). Placed, the order's page opens with the thank-you. The code field opens "Your
// order"; a code goes to the shop after the details saved before it (US5).
// Signed in (FR-035; docs/homepage-design.md "Accounts and the wishlist", question 4 A), every field
// is filled in from a saved address, the default first, with "Saved addresses" to pick another; a
// new address can be kept for next time. A guest is offered to sign in.
// Paying online (feature 004; docs/homepage-design.md "Paying online", questions 1, 2 and 4 A): "Pay
// online" first and picked when the shop takes payments online, and "Place order and pay" goes to
// Paymob's page. Paying online off, or a payment that didn't go through, is said at the top with
// cash on delivery picked. While a payment is open, the details, the code and placing are locked
// until "Pay on delivery instead" lets go of it. One found open on pressing (an answer lost on its way,
// or another tab) draws checkout again from the bag as it is being paid: what was typed since is not
// on it, so it must not look as if it were.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { CouponField } from "@/components/bag/CouponField";
import { Link } from "@/components/ui/Link";
import { mobileParts } from "@/lib/account/mobile";
import type { SavedAddress } from "@/lib/account/schema";
import { applyCode, type BagAnswer, readBag, removeCode } from "@/lib/bag/client";
import type { Address, BagView } from "@/lib/bag/schema";
import {
  countPlaced,
  type DetailsAnswer,
  paymentState,
  placeOrder,
  releasePayment,
  saveDetails,
} from "@/lib/checkout/client";
import {
  DETAIL_FIELDS,
  type DetailField,
  type AddressParts,
  type Details,
  wrongDetails,
} from "@/lib/checkout/details";
import type { GovernorateFee as Fee } from "@/lib/checkout/schema";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { type DialCountry, mobileLengthFits, mobileNumber } from "@casamia/phone";
import { AddressFields } from "./AddressFields";
import { ContactFields } from "./ContactFields";
import type { FieldErrors } from "./fields";
import { canOrderTo } from "./GovernorateFee";
import { fieldLine } from "@/components/booking/fields";
import { OpenPayment } from "./OpenPayment";
import { PaymentChoice, type PayWay } from "./PaymentChoice";
import { Place } from "./Place";

interface Props {
  bag: BagView;
  fees: Fee[];
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
  /** Signed in: the account's email and saved addresses, the default first. */
  account: { email: string; addresses: SavedAddress[] } | null;
  /** Paymob sent the shopper back without a payment (`?payment=failed`). */
  paymentFailed?: boolean;
}

/** "A new address" in "Saved addresses". */
const NEW = "new";
/** The parts of an address the fields show, in their order. */
const PARTS = ["city", "street", "building", "floor", "apartment", "landmark"] as const;

/** A saved address as the bag keeps one. */
const asBagAddress = (saved: SavedAddress): Address => ({
  governorate: saved.governorate,
  city: saved.city,
  street: saved.street,
  building: saved.building,
  floor: saved.floor,
  apartment: saved.apartment,
  landmark: saved.landmark,
});

/** The saved address the bag's is, if any. */
const sameAs = (saved: SavedAddress[], address: Address) =>
  saved.find((one) =>
    (["governorate", ...PARTS] as const).every((part) => one[part] === (address[part] ?? "")),
  );

export function CheckoutScreen(props: Props) {
  const [drawn, setDrawn] = useState({ bag: props.bag, again: 0 });
  const found = drawn.again > 0;
  return (
    <Screen
      {...props}
      key={drawn.again}
      bag={drawn.bag}
      found={found}
      paymentFailed={!found && props.paymentFailed === true}
      onHeld={(bag) => {
        setDrawn({ bag, again: drawn.again + 1 });
      }}
    />
  );
}

function Screen({
  bag: first,
  fees,
  whatsApp,
  account,
  paymentFailed,
  found,
  onHeld,
}: Props & {
  /** The payment was found open on pressing, not on opening the page. */
  found: boolean;
  /** Draws checkout again from the bag as it is being paid. */
  onHeld: (bag: BagView) => void;
}) {
  const t = useTranslations("checkout");
  const bagText = useTranslations("bag");
  const locale = useLocale();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const addresses = account?.addresses ?? [];
  // The bag's own address when it has one, else the default saved address.
  const [firstChoice] = useState(() =>
    first.address === null ? addresses[0] : sameAs(addresses, first.address),
  );
  const [choice, setChoice] = useState(firstChoice?.id ?? NEW);
  const person = firstChoice ?? addresses[0];
  // The name and mobile the bag saved come first: a guest's return finds them (feature 004).
  const [firstMobile] = useState(() => mobileParts(first.mobile ?? person?.mobile ?? ""));
  const [bag, setBag] = useState(first);
  const [governorate, setGovernorate] = useState(
    first.address?.governorate ?? firstChoice?.governorate ?? "",
  );
  const [country, setCountry] = useState<DialCountry>(firstMobile.country);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  // Paying online first when the shop takes it; what went wrong with it, said at the top.
  const [pay, setPay] = useState<PayWay>(
    first.payment.ways.length > 0 ? "online" : "cash_on_delivery",
  );
  const [notice, setNotice] = useState<string | null>(
    paymentFailed ? t("problems.paymentFailed") : null,
  );
  const open = bag.payment.open;
  // The lines whose price changed when placing was refused: their price before (FR-014).
  const [was, setWas] = useState<Record<string, number>>({});
  // Only the latest governorate's answer is shown.
  const asked = useRef(0);
  // The details go to the shop one after another, in the order they were made: sent at once, an
  // older governorate could reach the bag last (as the bag page's changes).
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const toBag = `/${locale}${paths.bag}`;

  /** The form's details; the mobile in E.164, or "" while it is not a number. */
  async function read(code = country.code): Promise<Details> {
    const elements = (form.current as HTMLFormElement).elements;
    const value = (name: DetailField) => (elements.namedItem(name) as HTMLInputElement).value;
    const details = Object.fromEntries(DETAIL_FIELDS.map((f) => [f, value(f)])) as Details;
    let mobile = mobileNumber(details.mobile.trim(), code);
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

  async function pick(code: string, dial = country.code) {
    setGovernorate(code);
    const turn = ++asked.current;
    const answer = await save(read(dial).then((details) => ({ ...details, governorate: code })));
    if (turn !== asked.current) return;
    if ("bag" in answer) setBag(answer.bag);
    else if (answer.error === "payment_open") await openPlaced();
  }

  // A saved address picked before the bag had one: the shop sets its fee once the page is shown.
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current) return;
    filled.current = true;
    if (first.address === null && firstChoice !== undefined) void pick(firstChoice.governorate);
  });

  /** Another saved address fills in the fields; "A new address" empties the address's parts. */
  function choose(id: string) {
    setChoice(id);
    const elements = (form.current as HTMLFormElement).elements;
    const fill = (name: string, value: string) => {
      (elements.namedItem(name) as HTMLInputElement).value = value;
    };
    const picked = addresses.find((one) => one.id === id);
    if (picked === undefined) {
      for (const part of PARTS) fill(part, "");
      return;
    }
    const mobile = mobileParts(picked.mobile);
    setCountry(mobile.country);
    fill("name", picked.name);
    fill("mobile", mobile.digits);
    for (const part of PARTS) fill(part, picked[part]);
    void pick(picked.governorate, mobile.country.code);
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
      if (await openPlaced()) return;
      if (saved.error === "no_bag") router.push(toBag);
      else setProblem(t("problems.failed"));
      return;
    }
    const keep = (form.current as HTMLFormElement).elements.namedItem("keep");
    const address = Object.fromEntries(
      Object.entries(details).filter(([field]) => field !== "email"),
    ) as AddressParts;
    const answer = await placeOrder(locale, shown.total, {
      saveAddress:
        keep instanceof HTMLInputElement && keep.checked
          ? { ...address, isDefault: addresses.length === 0 }
          : undefined,
      payment: pay === "online" ? "online" : undefined,
    });
    if ("address" in answer) {
      router.push(await countPlaced(answer));
      return;
    }
    // Paymob's own page, to pay; the bag stays until Paymob confirms.
    if ("paymobUrl" in answer) {
      router.push(answer.paymobUrl);
      return;
    }
    // A payment already open: its bag shows the note, and locks it.
    if (answer.error === "payment_open" && answer.bag !== undefined) {
      onHeld(answer.bag);
      return;
    }
    switch (answer.error) {
      case "online_unavailable":
        setNotice(t("problems.paymentOff"));
        setPay("cash_on_delivery");
        return;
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
        if (!(await openPlaced())) setProblem(t("problems.failed"));
    }
  }

  /**
   * The order may have been placed, or Paymob's page opened, though the answer was lost on its way
   * back: the order's page opens, or the payment is shown with the bag it is for. False for neither.
   */
  async function openPlaced(): Promise<boolean> {
    const now = await paymentState(locale);
    if ("address" in now) {
      router.push(await countPlaced(now));
      return true;
    }
    if (!("state" in now) || now.state !== "pending") return false;
    const answer = await readBag(locale);
    if (!("bag" in answer)) return false;
    onHeld(answer.bag);
    return true;
  }

  /** "Pay on delivery instead": the bag back, free to change, cash picked; or the order, paid. */
  async function release() {
    setProblem(null);
    const answer = await releasePayment(locale);
    if ("address" in answer) {
      router.push(await countPlaced(answer));
      return;
    }
    if ("bag" in answer) {
      setBag(answer.bag);
      setPay("cash_on_delivery");
      setNotice(null);
      return;
    }
    if (answer.error === "no_bag") router.push(toBag);
    else setProblem(bagText("errors.tryAgain"));
  }

  // Some pieces ready now, some made to order: said before the order is placed (FR-011).
  const weeks = bag.together?.weeks ?? null;
  const together =
    bag.together === null ? null : weeks === null ? t("together") : t("togetherIn", { weeks });
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-16 desktop:pb-[120px]">
      <Link href={paths.bag} className="border-b border-current pb-px text-[13.5px]">
        {t("back")}
      </Link>
      <h1 className="mt-[18px] font-serif text-[40px] leading-none font-light desktop:text-[56px]">
        {t("title")}
      </h1>
      {notice !== null && (
        <p
          role="alert"
          className="mt-6 max-w-[62ch] border-s-[3px] border-ink bg-paper2 px-4 py-3 text-[14.5px]"
        >
          {notice}
        </p>
      )}
      {bag.payment.open && <OpenPayment payment={bag.payment} found={found} onRelease={release} />}
      {account === null && (
        <p className="mt-6 bg-paper2 px-4 py-3 text-[14px]">
          {t.rich("guest", {
            link: (words) => (
              <Link
                href={`${paths.signIn}?next=${encodeURIComponent(`/${locale}${paths.checkout}`)}`}
                className="border-b border-current"
              >
                {words}
              </Link>
            ),
          })}
        </p>
      )}
      <div className="mt-8 grid items-start gap-9 desktop:mt-11 desktop:grid-cols-[minmax(0,1fr)_420px] desktop:gap-20">
        {/* No submit button: Enter in a field places nothing; "Place order" does. */}
        <form ref={form} noValidate>
          {/* While a payment is open, nothing here can change (the shop refuses it too). */}
          <fieldset disabled={open} className="m-0 min-w-0 border-0 p-0 disabled:opacity-55">
            <ContactFields
              errors={errors}
              country={country}
              onCountry={setCountry}
              email={first.email ?? account?.email ?? ""}
              name={first.name ?? person?.name}
              mobile={firstMobile.digits}
            />
            <AddressFields
              fees={fees}
              governorate={governorate}
              onGovernorate={(code) => {
                void pick(code);
              }}
              errors={errors}
              saved={
                first.address ?? (firstChoice === undefined ? null : asBagAddress(firstChoice))
              }
              whatsApp={whatsApp}
              choice={
                addresses.length > 0 && (
                  <div className="mt-5">
                    <label htmlFor="checkout-saved" className="mb-1 block text-[12.5px] text-mute">
                      {t("saved")}
                    </label>
                    <select
                      id="checkout-saved"
                      value={choice}
                      onChange={(event) => {
                        choose(event.target.value);
                      }}
                      className={fieldLine}
                    >
                      {addresses.map((one) => {
                        const words = `${one.street} ${one.building}${t("comma")}${one.city}${t("comma")}${fees.find((fee) => fee.code === one.governorate)?.[locale === "ar" ? "nameAr" : "nameEn"] ?? one.governorate}`;
                        return (
                          <option key={one.id} value={one.id}>
                            {one.isDefault ? t("defaultTag", { address: words }) : words}
                          </option>
                        );
                      })}
                      <option value={NEW}>{t("newAddress")}</option>
                    </select>
                  </div>
                )
              }
              keep={
                account !== null &&
                choice === NEW && (
                  <label className="mb-[22px] flex items-start gap-2.5 text-[14.5px]">
                    <input
                      type="checkbox"
                      name="keep"
                      defaultChecked
                      className="mt-0.5 size-[18px] flex-none accent-ink"
                    />
                    {t("keep")}
                  </label>
                )
              }
            />
            <PaymentChoice ways={bag.payment.ways} picked={pay} onPick={setPay} />
          </fieldset>
        </form>
        <aside className="desktop:sticky desktop:top-[150px]">
          <Place
            lines={bag.lines.map((line) => ({
              ...line,
              key: line.id,
              was: was[line.id],
              // Whether it can be returned, before it is ordered (feature 005, FR-035).
              after: (
                <p className="mt-0.5">{t(line.madeToOrder ? "returnIfWrong" : "returnWithin")}</p>
              ),
            }))}
            together={together}
            pieces={bag.pieces}
            coupon={bag.coupon}
            deliveryFee={bag.delivery?.fee ?? null}
            deliveryWaived={(bag.delivery?.waivedBy ?? null) !== null}
            codeField={
              <fieldset disabled={open} className="m-0 min-w-0 border-0 p-0 disabled:opacity-55">
                <CouponField
                  bag={bag}
                  onApply={(typed) => code(() => applyCode(locale, typed))}
                  onRemove={() => code(() => removeCode(locale))}
                />
              </fieldset>
            }
            total={bag.total}
            vat={bag.vat}
            problem={problem}
            canPlace={!open && canOrderTo(fees, governorate)}
            online={pay === "online"}
            onPlace={place}
          />
        </aside>
      </div>
    </div>
  );
}
