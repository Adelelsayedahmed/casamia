"use client";
// A saved address's fields (feature 003, FR-035, data-model.md D17; docs/homepage-design.md
// "Accounts and the wishlist", question 3 A): opened in place of its card, or for a new one. The
// parts are checkout's, checked as checkout checks them, with "Use as my default address".
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { TextField, fieldLine } from "@/components/booking/fields";
import { errorKey, type FieldErrors, GRID, MOST } from "@/components/checkout/fields";
import { MobileField } from "@/components/checkout/MobileField";
import { mobileParts } from "@/lib/account/mobile";
import type { AddressInputWithDefault, SavedAddress } from "@/lib/account/schema";
import { type AddressParts, type DetailField, wrongAddress } from "@/lib/checkout/details";
import { type DialCountry, mobileLengthFits, mobileNumber } from "@casamia/phone";
import { BUTTON_INLINE, GHOST, PART_TITLE, PROBLEM } from "./styles";

export interface Governorate {
  code: string;
  name: string;
}

/** What saving answered: saved, the fields to fix, or a try again. */
export type Saved = "saved" | "failed" | DetailField[];

interface Props {
  title: string;
  /** The address being changed; null for a new one. */
  start: SavedAddress | null;
  /** Whether the box starts ticked. */
  isDefault: boolean;
  governorates: Governorate[];
  onSave: (input: AddressInputWithDefault) => Promise<Saved>;
  onCancel: () => void;
}

const PARTS = ["city", "street", "building", "floor", "apartment", "landmark"] as const;

export function AddressForm({ title, start, isDefault, governorates, onSave, onCancel }: Props) {
  const t = useTranslations("addresses");
  const checkout = useTranslations("checkout");
  const form = useRef<HTMLFormElement>(null);
  const first = mobileParts(start?.mobile ?? "");
  const [country, setCountry] = useState<DialCountry>(first.country);
  const [governorate, setGovernorate] = useState(start?.governorate ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const error = (field: DetailField) =>
    errors[field] === true ? checkout(`errors.${errorKey(field)}`) : undefined;

  async function read(): Promise<AddressInputWithDefault> {
    const elements = (form.current as HTMLFormElement).elements;
    const value = (name: string) => (elements.namedItem(name) as HTMLInputElement).value;
    let mobile = mobileNumber(value("mobile").trim(), country.code);
    if (mobile !== null && !mobile.startsWith("+20") && !(await mobileLengthFits(mobile))) {
      mobile = null;
    }
    const parts: AddressParts = {
      name: value("name"),
      mobile: mobile ?? "",
      governorate,
      ...(Object.fromEntries(PARTS.map((part) => [part, value(part)])) as Record<
        (typeof PARTS)[number],
        string
      >),
    };
    return { ...parts, isDefault: (elements.namedItem("isDefault") as HTMLInputElement).checked };
  }

  function show(fields: DetailField[]) {
    setErrors(Object.fromEntries(fields.map((field) => [field, true])));
    const [wrong] = fields;
    if (wrong !== undefined) {
      ((form.current as HTMLFormElement).elements.namedItem(wrong) as HTMLElement).focus();
    }
  }

  async function save() {
    setFailed(false);
    const input = await read();
    const wrong = wrongAddress(input);
    show(wrong);
    if (wrong.length > 0) return;
    setSaving(true);
    const answer = await onSave(input);
    setSaving(false);
    if (answer === "failed") setFailed(true);
    else if (answer !== "saved") show(answer);
  }

  return (
    <form
      ref={form}
      noValidate
      aria-labelledby="address-form-title"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="col-span-full"
    >
      <h3 id="address-form-title" className={PART_TITLE}>
        {title}
      </h3>
      <div className={GRID}>
        <TextField
          id="address-name"
          name="name"
          label={checkout("name")}
          autoComplete="name"
          maxLength={MOST}
          defaultValue={start?.name}
          error={error("name")}
        />
        <MobileField
          id="address-mobile"
          label={checkout("mobile")}
          country={country}
          onCountry={setCountry}
          defaultValue={first.digits}
          error={error("mobile")}
        />
        <div className="mb-[22px] desktop:col-span-2">
          <label htmlFor="address-governorate" className="mb-1 block text-[12.5px] text-mute">
            {checkout("governorate")}
          </label>
          <select
            id="address-governorate"
            name="governorate"
            value={governorate}
            autoComplete="address-level1"
            aria-invalid={error("governorate") !== undefined}
            aria-describedby={
              error("governorate") === undefined ? undefined : "address-governorate-error"
            }
            onChange={(event) => {
              setGovernorate(event.target.value);
            }}
            className={`${fieldLine} ${governorate === "" ? "text-mute" : ""}`}
          >
            <option value="" disabled>
              {checkout("choose")}
            </option>
            {governorates.map((one) => (
              <option key={one.code} value={one.code} className="text-ink">
                {one.name}
              </option>
            ))}
          </select>
          {error("governorate") !== undefined && (
            <p id="address-governorate-error" className="mt-1.5 text-[13px] text-ink">
              {error("governorate")}
            </p>
          )}
        </div>
        {PARTS.map((part) => (
          <div key={part} className={part === "landmark" ? "desktop:col-span-2" : undefined}>
            <TextField
              id={`address-${part}`}
              name={part}
              label={checkout(part)}
              autoComplete={
                part === "city" ? "address-level2" : part === "street" ? "address-line1" : "off"
              }
              maxLength={MOST}
              defaultValue={start?.[part]}
              error={error(part)}
            />
          </div>
        ))}
      </div>
      <label className="mb-[18px] flex items-start gap-2.5 text-[14.5px]">
        <input
          type="checkbox"
          name="isDefault"
          defaultChecked={isDefault}
          className="mt-0.5 size-[18px] flex-none accent-ink"
        />
        {t("useDefault")}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className={BUTTON_INLINE}>
          {saving ? t("saving") : t("save")}
        </button>
        <button type="button" onClick={onCancel} className={GHOST}>
          {t("cancel")}
        </button>
      </div>
      <p role="alert" className={PROBLEM}>
        {failed ? t("failed") : null}
      </p>
    </form>
  );
}
