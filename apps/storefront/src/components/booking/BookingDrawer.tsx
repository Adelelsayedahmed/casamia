"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { Locale } from "@/i18n/routing";
import {
  BOOKING_TIMES,
  type BookingDay,
  DEFAULT_DAY_INDEX,
  DEFAULT_TIME,
  getBookingDays,
} from "@/lib/booking-days";
import { isEgyptMobile } from "@/lib/egypt-mobile";
import { bookingPlaces, type PlaceKey } from "@/lib/home-content";
import { DayPicker } from "./DayPicker";

const PLANS = [
  { key: "piece", label: "planPiece" },
  { key: "room", label: "planRoom" },
  { key: "home", label: "planHome" },
] as const;
type PlanKey = (typeof PLANS)[number]["key"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = Partial<Record<"name" | "mobile" | "email", string>>;

type Props = {
  isOpen: boolean;
  initialWhere: PlaceKey;
  /** Changes on every open. */
  session: number;
  onClose: () => void;
};

/**
 * The booking drawer (FR-010 to FR-012, data-model.md `Booking request`). A native modal dialog,
 * so focus stays inside and Escape closes it. It slides in from the inline-end side. Sending
 * only shows the thank-you; nothing leaves the browser in this feature.
 */
export function BookingDrawer({ isOpen, initialWhere, session, onClose }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale() as Locale;
  const ids = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const mobileRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  const [where, setWhere] = useState<PlaceKey>(initialWhere);
  const [plan, setPlan] = useState<PlanKey>("piece");
  const [days, setDays] = useState<BookingDay[]>([]);
  const [day, setDay] = useState("");
  const [time, setTime] = useState<string>(DEFAULT_TIME);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);

  // Each open: the chosen place, a fresh list of days, and the form (not the thank-you) again.
  useEffect(() => {
    if (session === 0) return;
    const fresh = getBookingDays(new Date(), locale);
    setWhere(initialWhere);
    setSent(false);
    setDays(fresh);
    setDay((current) =>
      fresh.some((d) => d.iso === current) ? current : (fresh[DEFAULT_DAY_INDEX]?.iso ?? ""),
    );
  }, [session, initialWhere, locale]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      nameRef.current?.focus({ preventScroll: true });
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    if (sent) doneRef.current?.focus();
  }, [sent]);

  const close = () => dialogRef.current?.close();

  // A click on the dimmed backdrop lands on the dialog element itself, outside its box.
  const onDialogClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) close();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (name.trim().length < 2) next.name = t("errorName");
    if (!isEgyptMobile(mobile)) next.mobile = t("errorMobile");
    if (email.trim() && !EMAIL.test(email.trim())) next.email = t("errorEmail");
    setErrors(next);
    if (next.name) return nameRef.current?.focus();
    if (next.mobile) return mobileRef.current?.focus();
    if (next.email) return emailRef.current?.focus();
    setSent(true);
    dialogRef.current?.scrollTo({ top: 0 });
  };

  const field = (key: keyof Errors) => ({
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${ids}-${key}-err` : undefined,
  });
  const clearError = (key: keyof Errors) =>
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));

  const place = bookingPlaces.find((p) => p.key === where) ?? bookingPlaces[0];
  const chosenDay = days.find((d) => d.iso === day);
  const titleId = `${ids}-title`;
  const doneId = `${ids}-done`;

  return (
    // A click on the dimmed backdrop closes the drawer; keyboard users have Escape and Close.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      className="bk"
      aria-label={t("title")}
      onClose={() => isOpen && onClose()}
      onClick={onDialogClick}
    >
      <div className="bk-top">
        <span className="small mute">{t("studio")}</span>
        <button type="button" className="bk-x" onClick={close}>
          {t("close")}
        </button>
      </div>

      {sent ? (
        <div className="bk-done">
          <h2 id={doneId} ref={doneRef} tabIndex={-1}>
            {t("thanksTitle", { name: name.trim().split(/\s+/)[0] ?? "" })}
          </h2>
          <p>
            {t("thanksText", {
              place: t(place.summary),
              day: chosenDay?.label ?? "",
              time,
              mobile: mobile.trim(),
            })}
          </p>
          <Button onClick={close}>{t("close")}</Button>
        </div>
      ) : (
        <form noValidate onSubmit={onSubmit}>
          <h2 id={titleId}>{t("title")}</h2>
          <p className="bk-sub">{t("sub")}</p>

          <p className="bk-q" id={`${ids}-where`}>
            {t("where")}
          </p>
          <div className="bk-where" role="radiogroup" aria-labelledby={`${ids}-where`}>
            {bookingPlaces.map((p) => (
              <label key={p.key} className="opt">
                <input
                  className="vh"
                  type="radio"
                  name="bk-where"
                  value={p.key}
                  checked={where === p.key}
                  onChange={() => setWhere(p.key)}
                />
                <span className="ph">
                  <Image src={p.photo.src} alt="" fill sizes="(max-width: 600px) 30vw, 180px" />
                </span>
                <span className="lbl">{t(p.label)}</span>
              </label>
            ))}
          </div>

          <p className="bk-q" id={`${ids}-what`}>
            {t("what")}
          </p>
          <div className="bk-chips" role="radiogroup" aria-labelledby={`${ids}-what`}>
            {PLANS.map((p) => (
              <label key={p.key} className="opt">
                <input
                  className="vh"
                  type="radio"
                  name="bk-plan"
                  value={p.key}
                  checked={plan === p.key}
                  onChange={() => setPlan(p.key)}
                />
                {t(p.label)}
              </label>
            ))}
          </div>

          <p className="bk-q" id={`${ids}-day`}>
            {t("day")}
          </p>
          <DayPicker days={days} value={day} onChange={setDay} labelledBy={`${ids}-day`} />
          <div className="bk-chips bk-times" role="radiogroup" aria-label={t("time")}>
            {BOOKING_TIMES.map((tm) => (
              <label key={tm} className="opt">
                <input
                  className="vh"
                  type="radio"
                  name="bk-time"
                  value={tm}
                  checked={time === tm}
                  onChange={() => setTime(tm)}
                />
                {tm}
              </label>
            ))}
          </div>

          <p className="bk-q">{t("details")}</p>
          <div className={errors.name ? "bk-f err" : "bk-f"}>
            <label className="lb" htmlFor={`${ids}-name`}>
              {t("name")}
            </label>
            <input
              ref={nameRef}
              id={`${ids}-name`}
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
              {...field("name")}
            />
            {errors.name && (
              <span className="bk-err" id={`${ids}-name-err`}>
                {errors.name}
              </span>
            )}
          </div>
          <div className={errors.mobile ? "bk-f err" : "bk-f"}>
            <label className="lb" htmlFor={`${ids}-mobile`}>
              {t("mobile")}
            </label>
            <div className="bk-tel">
              <em aria-hidden="true">+20</em>
              <input
                ref={mobileRef}
                id={`${ids}-mobile`}
                inputMode="tel"
                autoComplete="tel-national"
                dir="ltr"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  clearError("mobile");
                }}
                {...field("mobile")}
              />
            </div>
            {errors.mobile && (
              <span className="bk-err" id={`${ids}-mobile-err`}>
                {errors.mobile}
              </span>
            )}
          </div>
          <div className={errors.email ? "bk-f err" : "bk-f"}>
            <label className="lb" htmlFor={`${ids}-email`}>
              {t("email")}
            </label>
            <input
              ref={emailRef}
              id={`${ids}-email`}
              type="email"
              autoComplete="email"
              dir="ltr"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearError("email");
              }}
              {...field("email")}
            />
            {errors.email && (
              <span className="bk-err" id={`${ids}-email-err`}>
                {errors.email}
              </span>
            )}
          </div>
          <div className="bk-f">
            <label className="lb" htmlFor={`${ids}-note`}>
              {t("note")}
            </label>
            <textarea
              id={`${ids}-note`}
              rows={2}
              maxLength={500}
              placeholder={t("notePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <Button type="submit" solid className="bk-go">
            {t("submit")}
          </Button>
          <p className="bk-note">{t("disclaimer")}</p>
        </form>
      )}
    </dialog>
  );
}
