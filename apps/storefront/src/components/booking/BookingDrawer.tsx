"use client";
// The booking drawer (FR-033, FR-034; homepage-design.md "Booking drawer", as in the mockup):
// where to meet, what is planned, a day and a time, then the visitor's name, mobile, an optional
// email and a note. The mobile has a country code list, Egypt first, so a visitor abroad can book
// too, and its field keeps digits only (Adel, 12 Dec 2026). It slides in from the reading direction's
// end over the dimmed page; focus stays inside; Escape, the dimmed background and Close close it, but
// not while the request is on its way: nobody would hear that it failed. The days and times are the
// backend's, asked for as it opens (feature 005, FR-026). A valid request is sent, and the thank-you,
// with the first name, place, day, time and mobile, shows only once it is kept (FR-022). A time taken
// meanwhile, or a request that didn't go through, says so and keeps everything typed; the second
// offers WhatsApp, with the request already written.
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, type SyntheticEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "@/components/ui/useFocusTrap";
import { useStillPage } from "@/components/ui/useStillPage";
import { bookingTimes, sendBooking } from "@/lib/booking/client";
import type { Booking, BookingDay, Place } from "@/lib/booking/schema";
import { isFull, openAt, type Slot, startWith } from "@/lib/booking/slots";
import { formatDay, formatTime, formatWeekday } from "@/lib/dates";
import { isEmail } from "@/lib/email";
import { tell } from "@/lib/measure";
import { whatsAppHref } from "@/lib/whatsapp";
import { readable } from "@/lib/typed";
import {
  type DialCountry,
  dialCountries,
  formatMobile,
  longestNumber,
  mobileInput,
  mobileLengthFits,
  mobileNumber,
} from "@casamia/phone";
import { CountryCode } from "./CountryCode";
import { DayPicker } from "./DayPicker";
import { chip, Choices, fieldLine, outlinedButton, question, TextField } from "./fields";

const places = ["showroom", "home", "video"] as const;
const plans = ["piece", "room", "home"] as const;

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
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
  onClose: () => void;
}

/** What is wrong with the day or the time; a new one each time, so it gets the focus again. */
interface SlotProblem {
  key: "errors.time" | "taken" | "notOffered";
}

const wordLink = "border-b border-current pb-px text-ink";

/** What stays picked when the times come again: the day if it is offered, the time if it is open. */
const stillOpen = (days: BookingDay[], { day, time }: Slot): Slot => ({
  day: days.some((one) => one.day === day) ? day : "",
  time: openAt(days, day, time),
});

export function BookingDrawer({ place: startPlace, whatsApp, onClose }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const thanksHeading = useRef<HTMLHeadingElement>(null);
  const [place, setPlace] = useState<Place>(startPlace);
  const [plan, setPlan] = useState<Booking["plan"]>("piece");
  // The days and times offered: null while they are asked for, "failed" when they didn't come.
  const [days, setDays] = useState<BookingDay[] | "failed" | null>(null);
  const [asked, setAsked] = useState(1);
  const [slot, setSlot] = useState<Slot | null>(null);
  // Pressed to send before the days came: that they are on their way is then for everyone to see.
  const [tooSoon, setTooSoon] = useState(false);
  const slotNote = useRef<HTMLParagraphElement>(null);
  const [slotProblem, setSlotProblem] = useState<SlotProblem | null>(null);
  // The mobile's country: Egypt, the first in the list, to start with, as in the mockup's "+20".
  const [country, setCountry] = useState(dialCountries[0] as DialCountry);
  // What the mobile field holds, and the longest number of a country picked outside Egypt, once
  // it is known: the field takes no more digits than a number can have.
  const typedMobile = useRef("");
  const [longest, setLongest] = useState<{ code: string; digits: number } | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, ErrorKey>>>({});
  // Being sent, and why the last one didn't go through. The guard stops a second press at once.
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  const [trouble, setTrouble] = useState<{ key: "failed" | "tooMany"; text: string } | null>(null);
  const [request, setRequest] = useState<Request | null>(null);

  useFocusTrap(panel, true);
  useStillPage(true);

  useEffect(() => {
    let open = true;
    void bookingTimes(locale).then((offered) => {
      if (!open) return;
      setDays(offered ?? "failed");
      if (offered !== null) {
        setSlot((before) => (before === null ? startWith(offered) : stillOpen(offered, before)));
      }
    });
    return () => {
      open = false;
    };
  }, [locale, asked]);

  /** Asks for the days and times again. */
  function askAgain() {
    setDays(null);
    setAsked((times) => times + 1);
  }

  // A problem with the day or time is read out, and the next Tab goes on to the days.
  useEffect(() => {
    if (slotProblem !== null) slotNote.current?.focus();
  }, [slotProblem]);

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
    if (busy.current) return;
    busy.current = true;
    await check(form);
    busy.current = false;
  }

  /** Checks what was typed and picked, puts the focus on the first thing wrong, or sends it. */
  async function check(form: HTMLFormElement) {
    const input = (name: Field | "note") => form.elements.namedItem(name) as HTMLInputElement;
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
    setTrouble(null);

    if (!Array.isArray(days)) {
      // Still on their way, or not come: the note says which.
      setTooSoon(true);
      slotNote.current?.focus();
      return;
    }
    // With the days there is always a slot, maybe without a time.
    const { day, time: picked } = slot as Slot;
    if (picked === null) {
      setSlotProblem({ key: "errors.time" });
      return;
    }
    const first = fields.find((field) => field in found);
    if (first !== undefined) {
      input(first).focus();
      return;
    }
    setSending(true);
    const sent = await sendBooking(locale, {
      place,
      plan,
      day,
      time: picked,
      name,
      // No message for the mobile, so it is a number.
      mobile: mobile as string,
      email,
      note: readable(input("note").value),
    });
    setSending(false);
    if (sent.code === "done") {
      void tell({ kind: "consultation" });
      setRequest({
        firstName: name.replace(/\s[\s\S]*$/, ""),
        place,
        day,
        time: picked,
        mobile: formatMobile(mobile as string, country.code),
      });
    } else if (sent.code === "full" && sent.days !== null) {
      setDays(sent.days);
      setSlot(stillOpen(sent.days, { day, time: picked }));
      setSlotProblem({ key: "taken" });
    } else if (sent.code === "not_offered") {
      // The drawer stayed open past midnight, say.
      askAgain();
      setSlotProblem({ key: "notOffered" });
    } else {
      setTrouble({
        key: sent.code === "too_many" ? "tooMany" : "failed",
        text: t("whatsAppText", { place, name, ...inWords(day, picked) }),
      });
    }
  }

  const close = () => {
    if (!sending) onClose();
  };

  const inWords = (day: string, time: string) => ({
    day: `${formatWeekday(day, locale, "long")} ${formatDay(day, locale)}`,
    time: formatTime(time, locale),
  });

  const titleId = `${id}-title`;
  const error = (field: Field) => {
    const key = errors[field];
    return key === undefined ? undefined : t(`errors.${key}`);
  };

  /** The way out when the drawer can't book: WhatsApp, with the request written if there is one. */
  const onWhatsApp = (text: string): ReactNode =>
    whatsApp !== "" && (
      <a href={whatsAppHref(whatsApp, text)} target="_blank" rel="noopener" className={wordLink}>
        {t("whatsApp")}
      </a>
    );

  const allFull = Array.isArray(days) && days.every(isFull);
  const slotNews = (): string => {
    if (days === "failed") return t("timesFailed");
    if (allFull) return t("allFull");
    if (slotProblem !== null) return t(slotProblem.key);
    return days === null ? t("loading") : "";
  };
  const problem = allFull || slotProblem !== null || days === "failed";
  const looks = problem
    ? "mb-3.5 border-s-2 border-[#9a3b2b] ps-3 outline-none"
    : days === null && tooSoon
      ? "mb-3.5 text-mute outline-none"
      : "sr-only";
  const slotNoteLine = (
    <div className="clear-both text-[13.5px]">
      {/* Always here, so the focus it gets is never lost; what it is focused for is read then. */}
      <p
        ref={slotNote}
        role={slotProblem !== null ? undefined : days === "failed" ? "alert" : "status"}
        tabIndex={-1}
        className={looks}
      >
        {slotNews()}
      </p>
      {(days === "failed" || allFull) && (
        <p className="mb-4 flex flex-wrap gap-x-6 gap-y-2">
          {days === "failed" && (
            <button
              type="button"
              onClick={() => {
                askAgain();
                slotNote.current?.focus();
              }}
              className={wordLink}
            >
              {t("tryAgain")}
            </button>
          )}
          {onWhatsApp(t("whatsAppAny"))}
        </p>
      )}
    </div>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[60]"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <div
        data-backdrop
        aria-hidden="true"
        onClick={close}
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
            aria-disabled={sending}
            onClick={close}
            className="border-b border-current pb-0.5 text-[13.5px] aria-disabled:opacity-70"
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

            <DayPicker
              days={days}
              picked={slot}
              note={slotNoteLine}
              onPick={(picked) => {
                setSlot(picked);
                setSlotProblem(null);
              }}
            />

            <fieldset>
              <legend className={question}>{t("details")}</legend>
              <div className="clear-both">
                <TextField
                  id={`${id}-name`}
                  name="name"
                  label={t("name")}
                  autoComplete="name"
                  maxLength={100}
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
                  maxLength={254}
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
                    maxLength={1000}
                    placeholder={t("notePlaceholder")}
                    className={`${fieldLine} resize-none`}
                  />
                </div>
              </div>
            </fieldset>

            {trouble !== null && (
              <div role="alert" className="mt-2 border-s-2 border-[#9a3b2b] ps-3 text-[13.5px]">
                <p>{t(trouble.key)}</p>
                <p className="mt-2 empty:hidden">{onWhatsApp(trouble.text)}</p>
              </div>
            )}
            <button
              type="submit"
              aria-disabled={sending}
              className="mt-[18px] w-full aria-disabled:opacity-70 bg-ink py-[18px] text-[12.5px] tracking-[.12em] text-paper uppercase transition-colors duration-500 ease-casamia hover:bg-black large:text-[13.5px]"
            >
              {t(sending ? "sending" : "submit")}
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
                ...inWords(request.day, request.time),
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
