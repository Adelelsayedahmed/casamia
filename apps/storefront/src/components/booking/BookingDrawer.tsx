"use client";
// The booking drawer (FR-033, FR-034; homepage-design.md "Booking drawer", as in the mockup):
// where to meet, what is planned, a day and a time, then the visitor's name, mobile, an optional
// email and a note. The mobile has a country code list, Egypt first, so a visitor abroad can book
// too, and its field keeps digits only (Adel, 12 Dec 2026). It slides in from the reading direction's end over the dimmed page; focus
// stays inside; Escape, the dimmed background and Close close it. A valid request shows a
// thank-you with the first name, place, day, time and mobile. In feature 001 nothing is sent or
// stored; consultation bookings reach the admin in feature 005.
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { type SyntheticEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "@/components/ui/useFocusTrap";
import { bookingDays, formatDay, formatTime, formatWeekday } from "@/lib/dates";
import { isEmail } from "@/lib/email";
import {
  type DialCountry,
  dialCountries,
  formatMobile,
  longestNumber,
  mobileInput,
  mobileLengthFits,
  mobileNumber,
} from "@/lib/phone";
import { CountryCode } from "./CountryCode";
import { DayPicker } from "./DayPicker";
import { chip, Choices, fieldLine, outlinedButton, TextField } from "./fields";

export const places = ["showroom", "home", "video"] as const;
export type Place = (typeof places)[number];

const plans = ["piece", "room", "home"] as const;
type Plan = (typeof plans)[number];

/** The photo shown with each place (code, not admin content: Adel, 11 Dec 2026). */
const placePhotos: Record<Place, string> = {
  showroom: "/img/v4-showroom.jpg",
  home: "/img/v5-living.jpg",
  video: "/img/d-desk.jpg",
};

const fields = ["name", "mobile", "email"] as const;
type Field = (typeof fields)[number];
type ErrorKey = "name" | "mobileEmpty" | "mobile" | "email";

interface Request {
  firstName: string;
  place: Place;
  day: string;
  time: string;
  mobile: string;
}

interface Props {
  /** The place picked to start with (the button that opened the drawer gives it). */
  place: Place;
  onClose: () => void;
}

export function BookingDrawer({ place: startPlace, onClose }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const thanksHeading = useRef<HTMLHeadingElement>(null);
  const [days] = useState(() => bookingDays(new Date()));
  const [place, setPlace] = useState<Place>(startPlace);
  const [plan, setPlan] = useState<Plan>("piece");
  // The second day offered and 15:00 to start with, as in the mockup, so a visitor only has to
  // type a name and a mobile (SC-012). Fourteen days are always offered.
  const [day, setDay] = useState(days[1]);
  const [time, setTime] = useState("15:00");
  // The mobile's country: Egypt, the first in the list, to start with, as in the mockup's "+20".
  const [country, setCountry] = useState(dialCountries[0] as DialCountry);
  // What the mobile field holds, and the longest number of a country picked outside Egypt, once
  // it is known: the field takes no more digits than a number can have.
  const typedMobile = useRef("");
  const [longest, setLongest] = useState<{ code: string; digits: number } | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, ErrorKey>>>({});
  const [request, setRequest] = useState<Request | null>(null);

  useFocusTrap(panel, true);

  // Keep the page behind still while the drawer covers it.
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Egypt's length is known; another country's is asked for when it is picked.
  useEffect(() => {
    const code = country.code;
    if (code === "20") return;
    void longestNumber(code).then((digits) => {
      setLongest({ code, digits });
    });
  }, [country.code]);

  // The thank-you starts at the top, with focus on its heading so it is read out.
  useEffect(() => {
    if (request === null) return;
    panel.current?.scrollTo({ top: 0 });
    thanksHeading.current?.focus();
  }, [request]);

  async function submit(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = (name: Field) => form.elements.namedItem(name) as HTMLInputElement;
    const name = input("name").value.trim();
    const mobileText = input("mobile").value.trim();
    let mobile = mobileNumber(mobileText, country.code);
    // A number from outside Egypt must also have a length its country uses (Adel, 12 Dec 2026).
    // Egypt has its own check, so an Egyptian number never waits for the countries' lengths.
    if (mobile !== null && !mobile.startsWith("+20") && !(await mobileLengthFits(mobile))) {
      mobile = null;
    }
    const email = input("email").value.trim();

    const found: Partial<Record<Field, ErrorKey>> = {};
    if (name === "") found.name = "name";
    // One message for a wrong number, whatever the country (Adel, 12 Dec 2026).
    if (mobile === null) found.mobile = mobileText === "" ? "mobileEmpty" : "mobile";
    if (email !== "" && !isEmail(email)) found.email = "email";
    setErrors(found);

    const first = fields.find((field) => field in found);
    if (first !== undefined) {
      input(first).focus();
      return;
    }
    setRequest({
      firstName: name.replace(/\s[\s\S]*$/, ""),
      place,
      day,
      time,
      // No message for the mobile, so it is a number.
      mobile: formatMobile(mobile as string, country.code),
    });
  }

  const titleId = `${id}-title`;
  const error = (field: Field) => {
    const key = errors[field];
    return key === undefined ? undefined : t(`errors.${key}`);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60]"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div
        data-backdrop
        aria-hidden="true"
        onClick={onClose}
        className="drawer-fade absolute inset-0 bg-[rgba(29,27,24,.38)]"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1} // a click on text inside keeps focus here, so Escape and Tab still work
        className="drawer-in absolute inset-y-0 end-0 outline-none w-[min(600px,100%)] overflow-y-auto bg-paper px-[22px] pt-5 pb-[50px] text-ink desktop:px-[54px] desktop:pt-7 desktop:pb-[60px]"
      >
        <div className="mb-9 flex items-center justify-between desktop:mb-[54px]">
          <span className="text-[13px] text-mute">{t("studio")}</span>
          <button
            type="button"
            onClick={onClose}
            className="border-b border-current pb-0.5 text-[13.5px]"
          >
            {t("close")}
          </button>
        </div>

        {request === null ? (
          <form
            noValidate
            onSubmit={(event) => {
              void submit(event);
            }}
          >
            <h2
              id={titleId}
              className="mb-3 font-serif text-[34px] leading-[1.05] font-light desktop:text-[44px]"
            >
              {t("title")}
            </h2>
            <p className="mb-[26px] text-mute desktop:mb-11">{t("sub")}</p>

            <Choices
              legend={t("where")}
              group="place"
              value={place}
              onChange={setPlace}
              className="grid grid-cols-3 gap-3"
              choices={places.map((p) => ({
                value: p,
                label: (
                  <>
                    <span className="relative mb-2.5 block aspect-[4/5] overflow-hidden outline outline-offset-4 outline-transparent transition-[outline-color] duration-400 group-has-checked:outline-ink">
                      <Image
                        src={placePhotos[p]}
                        alt=""
                        fill
                        sizes="(min-width: 1001px) 160px, 30vw"
                        className="object-cover opacity-55 grayscale-[.4] transition-[opacity,filter] duration-500 group-has-checked:opacity-100 group-has-checked:grayscale-0"
                      />
                    </span>
                    <span className="block text-[13.5px] text-mute transition-colors duration-400 group-has-checked:text-ink group-has-focus-visible:underline">
                      {t(`places.${p}`)}
                    </span>
                  </>
                ),
              }))}
            />

            <Choices
              legend={t("what")}
              group="plan"
              value={plan}
              onChange={setPlan}
              className="flex flex-wrap gap-2"
              choices={plans.map((p) => ({
                value: p,
                label: (
                  <span className={`${chip} px-[18px] py-2.5 text-[13.5px]`}>
                    {t(`plans.${p}`)}
                  </span>
                ),
              }))}
            />

            <DayPicker days={days} day={day} time={time} onDay={setDay} onTime={setTime} />

            <fieldset>
              <legend className="float-start mt-[30px] mb-3 w-full text-[12px] tracking-[.1em] text-mute uppercase desktop:mt-[38px] desktop:mb-3.5">
                {t("details")}
              </legend>
              <div className="clear-both">
                <TextField
                  id={`${id}-name`}
                  name="name"
                  label={t("name")}
                  autoComplete="name"
                  error={error("name")}
                />
                <TextField
                  id={`${id}-mobile`}
                  name="mobile"
                  label={t("mobile")}
                  prefix={<CountryCode value={country} onChange={setCountry} />}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  onChange={(event) => {
                    // Digits only, and no more than the number can have (Adel, 12 Dec 2026):
                    // anything else is dropped as it is typed or pasted, and the caret stays
                    // where the visitor was typing.
                    const field = event.target;
                    const next = mobileInput(
                      field.value,
                      // A telephone field always has a caret.
                      field.selectionStart as number,
                      typedMobile.current,
                      country.code,
                      longest?.code === country.code ? longest.digits : undefined,
                    );
                    typedMobile.current = next.value;
                    if (next.value === field.value) return;
                    field.value = next.value;
                    field.setSelectionRange(next.caret, next.caret);
                  }}
                  error={error("mobile")}
                />
                <TextField
                  id={`${id}-email`}
                  name="email"
                  label={t("email")}
                  type="email"
                  autoComplete="email"
                  error={error("email")}
                />
                <div className="mb-[22px]">
                  <label htmlFor={`${id}-note`} className="mb-1 block text-[12.5px] text-mute">
                    {t("note")}
                  </label>
                  <textarea
                    id={`${id}-note`}
                    name="note"
                    rows={2}
                    placeholder={t("notePlaceholder")}
                    className={`${fieldLine} resize-none`}
                  />
                </div>
              </div>
            </fieldset>

            <button
              type="submit"
              className="mt-[18px] w-full bg-ink py-[18px] text-[12.5px] tracking-[.12em] text-paper uppercase transition-colors duration-500 ease-casamia hover:bg-black large:text-[13.5px]"
            >
              {t("submit")}
            </button>
            <p className="mt-3.5 text-center text-[13px] text-mute">{t("promise")}</p>
          </form>
        ) : (
          <div className="pt-10">
            <h2
              ref={thanksHeading}
              id={titleId}
              tabIndex={-1}
              className="font-serif text-[34px] leading-[1.05] font-light outline-none desktop:text-[44px]"
            >
              {t("thanks", { name: request.firstName })}
            </h2>
            <p className="mt-2.5 mb-10 max-w-[420px] text-base text-mute">
              {t.rich("thanksText", {
                place: request.place,
                day: `${formatWeekday(request.day, locale, "long")} ${formatDay(request.day, locale)}`,
                time: formatTime(request.time, locale),
                mobile: request.mobile,
                // The number reads left to right on the Arabic site too.
                ltr: (number) => <bdi dir="ltr">{number}</bdi>,
              })}
            </p>
            <button type="button" onClick={onClose} className={outlinedButton}>
              {t("close")}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
