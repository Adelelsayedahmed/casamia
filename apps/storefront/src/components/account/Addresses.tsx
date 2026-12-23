"use client";
// The account's saved addresses (feature 003, FR-035; docs/homepage-design.md "Accounts and the
// wishlist", question 3 A): cards, the default first and marked; "Edit" and "Add an address" open
// the fields in place; "Delete" asks first; another card can be made the default. Each change
// answers the whole list as the shop now has it.
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { changeAddress, failed } from "@/lib/account/client";
import type { AddressInputWithDefault, SavedAddress } from "@/lib/account/schema";
import { DETAIL_FIELDS } from "@/lib/checkout/details";
import { formatMobile } from "@casamia/phone";
import { AddressForm, type Governorate, type Saved } from "./AddressForm";
import { ltr, PART_TITLE, PROBLEM, TEXT_LINK } from "./styles";

interface Props {
  start: SavedAddress[];
  governorates: Governorate[];
}

const inputOf = (address: SavedAddress, isDefault: boolean): AddressInputWithDefault => ({
  name: address.name,
  mobile: address.mobile,
  governorate: address.governorate,
  city: address.city,
  street: address.street,
  building: address.building,
  floor: address.floor,
  apartment: address.apartment,
  landmark: address.landmark,
  isDefault,
});

export function Addresses({ start, governorates }: Props) {
  const t = useTranslations("addresses");
  const locale = useLocale();
  const [list, setList] = useState(start);
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const nameOf = (code: string) => governorates.find((one) => one.code === code)?.name ?? code;

  /** Sends a change; the list comes back, or the fields to fix, or a try again. */
  async function change(id: string | null, input: AddressInputWithDefault | null): Promise<Saved> {
    setProblem(false);
    const answer = await changeAddress(locale, id, input);
    if (!failed(answer)) {
      setList(answer);
      setEditing(null);
      setAsking(null);
      heading.current?.focus();
      return "saved";
    }
    const fields = DETAIL_FIELDS.filter((field) => answer.fields?.includes(field));
    return answer.error === "details" && fields.length > 0 ? fields : "failed";
  }

  /** A change from a card: a try again is said above the list. */
  async function fromCard(id: string, input: AddressInputWithDefault | null) {
    if ((await change(id, input)) !== "saved") setProblem(true);
  }

  const form = (address: SavedAddress | null) => (
    <AddressForm
      key={address?.id ?? "new"}
      title={address === null ? t("newTitle") : t("editTitle")}
      start={address}
      isDefault={address === null ? list.length === 0 : address.isDefault}
      governorates={governorates}
      onSave={(input) => change(address?.id ?? null, input)}
      onCancel={() => {
        setEditing(null);
        heading.current?.focus();
      }}
    />
  );

  return (
    <section aria-labelledby="account-addresses">
      <h2
        ref={heading}
        id="account-addresses"
        tabIndex={-1}
        className={`${PART_TITLE} outline-none`}
      >
        {t("title")}
      </h2>
      <p role="alert" className={PROBLEM}>
        {problem ? t("failed") : null}
      </p>
      {list.length === 0 && editing === null && (
        <p className="max-w-[52ch] pt-6 pb-2 text-[15px]">{t("none")}</p>
      )}
      <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[18px]">
        {list.map((address) =>
          editing === address.id ? (
            <li key={address.id} className="col-span-full">
              {form(address)}
            </li>
          ) : (
            <li
              key={address.id}
              className="border border-line bg-paper2 px-[22px] pt-[22px] pb-[18px] text-[14.5px]"
            >
              {address.isDefault && (
                <span className="mb-2.5 block text-[12.5px] tracking-[.08em] uppercase rtl:text-[13.5px] rtl:tracking-normal">
                  {t("default")}
                </span>
              )}
              <p className="mb-3.5 break-words">
                {address.name}
                <br />
                {ltr(formatMobile(address.mobile))}
                <br />
                {[
                  address.street,
                  t("building", { building: address.building }),
                  ...(address.floor === "" ? [] : [t("floor", { floor: address.floor })]),
                  ...(address.apartment === ""
                    ? []
                    : [t("apartment", { apartment: address.apartment })]),
                ].join(t("comma"))}
                <br />
                {[address.city, nameOf(address.governorate)].join(t("comma"))}
                {address.landmark !== "" && (
                  <>
                    <br />
                    {address.landmark}
                  </>
                )}
              </p>
              {asking === address.id ? (
                <>
                  <p className="mb-2.5 font-medium">{t("ask")}</p>
                  <div className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-[13.5px]">
                    <button
                      type="button"
                      className={TEXT_LINK}
                      onClick={() => {
                        void fromCard(address.id, null);
                      }}
                    >
                      {t("delete")}
                    </button>
                    <button
                      type="button"
                      className={TEXT_LINK}
                      onClick={() => {
                        setAsking(null);
                      }}
                    >
                      {t("keep")}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-[13.5px]">
                  <button
                    type="button"
                    className={TEXT_LINK}
                    onClick={() => {
                      setAsking(null);
                      setEditing(address.id);
                    }}
                  >
                    {t("edit")}
                  </button>
                  <button
                    type="button"
                    className={TEXT_LINK}
                    onClick={() => {
                      setAsking(address.id);
                    }}
                  >
                    {t("delete")}
                  </button>
                  {!address.isDefault && (
                    <button
                      type="button"
                      className={TEXT_LINK}
                      onClick={() => {
                        void fromCard(address.id, inputOf(address, true));
                      }}
                    >
                      {t("makeDefault")}
                    </button>
                  )}
                </div>
              )}
            </li>
          ),
        )}
        {editing === "new" ? (
          <li className="col-span-full">{form(null)}</li>
        ) : (
          <li>
            <button
              type="button"
              onClick={() => {
                setAsking(null);
                setEditing("new");
              }}
              className="flex min-h-[170px] w-full items-center justify-center border border-dashed border-mute text-[14.5px]"
            >
              + {t("add")}
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
