// The "Codes and offers" page's lists and forms (feature 003, contracts/admin-api.md; Adel, 23 Dec
// 2026, pick A): what each row says, and the forms' drafts as typed and as sent.

export const CODES_PATH = "/admin/coupon-codes";
export const OFFERS_PATH = "/admin/delivery-offers";

export interface CodeRow {
  id: string;
  code: string;
  kind: "percent" | "amount";
  value: number;
  endsOn: string | null;
  minOrder: number | null;
  limit: number | null;
  used: number;
  status: "active" | "ended" | "used_up";
}

export interface OfferRow {
  id: string;
  name: string;
  code: string | null;
  minOrder: number | null;
  governorates: string[];
  startsOn: string | null;
  endsOn: string | null;
  categoryIds: string[];
  collectionIds: string[];
  /** All its categories and collections were deleted: it fits no order. */
  groupsDeleted: boolean;
  used: number;
  status: "scheduled" | "active" | "ended";
}

/** A category, collection or governorate the offer form lists. */
export interface Named {
  id: string;
  name: string;
}

const number = new Intl.NumberFormat("en");

export const pounds = (amount: number) => `EGP ${number.format(amount)}`;

/** "31 Jan 2027" for a day the backend sends as YYYY-MM-DD. */
export function dayText(day: string): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, date)));
}

export const takesOff = (row: Pick<CodeRow, "kind" | "value">) =>
  row.kind === "percent" ? `${String(row.value)}%` : pounds(row.value);

export const endsText = (endsOn: string | null) => (endsOn === null ? "No end" : dayText(endsOn));

export const minimumText = (minOrder: number | null) =>
  minOrder === null || minOrder === 0 ? "None" : pounds(minOrder);

export const usesText = (row: { used: number; limit?: number | null }) =>
  row.limit == null
    ? number.format(row.used)
    : `${number.format(row.used)} of ${number.format(row.limit)}`;

export const STATUS: Record<
  CodeRow["status"] | OfferRow["status"],
  { label: string; color: "green" | "orange" | "grey" | "blue" }
> = {
  active: { label: "Active", color: "green" },
  used_up: { label: "Used up", color: "orange" },
  ended: { label: "Ended", color: "grey" },
  scheduled: { label: "Scheduled", color: "blue" },
};

/**
 * An offer's conditions in a line: minimum, groups and governorates; "Any order" without any. One
 * whose categories and collections were all deleted says so: it fits no order.
 */
export function conditionsText(
  offer: OfferRow,
  names: { categories: Named[]; collections: Named[]; governorates: Named[] },
): string {
  const nameOf = (list: Named[], id: string) => list.find((item) => item.id === id)?.name ?? id;
  const parts: string[] = [];
  if (offer.minOrder !== null && offer.minOrder > 0) parts.push(`From ${pounds(offer.minOrder)}`);
  const groups = [
    ...offer.categoryIds.map((id) => nameOf(names.categories, id)),
    ...offer.collectionIds.map((id) => nameOf(names.collections, id)),
  ];
  if (offer.groupsDeleted) {
    parts.push("Its categories and collections were deleted: it fits no order");
  } else if (groups.length > 0) {
    parts.push(`Only ${groups.join(", ")}`);
  }
  if (offer.governorates.length > 0) {
    parts.push(offer.governorates.map((id) => nameOf(names.governorates, id)).join(", "));
  }
  return parts.length === 0 ? "Any order" : parts.join(" · ");
}

/** An offer's dates in a line. */
export function datesText(offer: Pick<OfferRow, "startsOn" | "endsOn">): string {
  if (offer.startsOn === null && offer.endsOn === null) return "Always";
  if (offer.startsOn === null) return `Until ${dayText(offer.endsOn as string)}`;
  if (offer.endsOn === null) return `From ${dayText(offer.startsOn)}`;
  return `${dayText(offer.startsOn)} to ${dayText(offer.endsOn)}`;
}

/** The code form as typed: numbers stay text until sent. */
export interface CodeDraft {
  row: CodeRow | null;
  code: string;
  kind: CodeRow["kind"];
  value: string;
  endsOn: string;
  minOrder: string;
  limit: string;
}

export const codeDraftOf = (row: CodeRow | null): CodeDraft => ({
  row,
  code: row?.code ?? "",
  kind: row?.kind ?? "percent",
  value: row === null ? "" : String(row.value),
  endsOn: row?.endsOn ?? "",
  minOrder: row?.minOrder == null ? "" : String(row.minOrder),
  limit: row?.limit == null ? "" : String(row.limit),
});

const orNull = (text: string) => (text.trim() === "" ? null : Number(text));

/** The code to send: a used code sends only what it can still change. */
export function codeBody(draft: CodeDraft) {
  const changeable = {
    endsOn: draft.endsOn === "" ? null : draft.endsOn,
    minOrder: orNull(draft.minOrder),
    limit: orNull(draft.limit),
  };
  if (draft.row !== null && draft.row.used > 0) return changeable;
  return { code: draft.code.trim(), kind: draft.kind, value: Number(draft.value), ...changeable };
}

/** The offer form as typed. */
export interface OfferDraft {
  row: OfferRow | null;
  name: string;
  code: string;
  minOrder: string;
  categoryIds: string[];
  collectionIds: string[];
  governorates: string[];
  startsOn: string;
  endsOn: string;
}

export const offerDraftOf = (row: OfferRow | null): OfferDraft => ({
  row,
  name: row?.name ?? "",
  code: row?.code ?? "",
  minOrder: row?.minOrder == null ? "" : String(row.minOrder),
  categoryIds: row?.categoryIds ?? [],
  collectionIds: row?.collectionIds ?? [],
  governorates: row?.governorates ?? [],
  startsOn: row?.startsOn ?? "",
  endsOn: row?.endsOn ?? "",
});

/**
 * An offer as the form sends it. The categories and collections of one whose groups were all
 * deleted are left out until new ones are ticked: sent empty, it would fit any order.
 */
export const offerBody = (draft: OfferDraft) => {
  const keepGroups =
    draft.row?.groupsDeleted === true &&
    draft.categoryIds.length + draft.collectionIds.length === 0;
  return {
    name: draft.name.trim(),
    code: draft.code.trim() === "" ? null : draft.code.trim(),
    minOrder: orNull(draft.minOrder),
    ...(keepGroups ? {} : { categoryIds: draft.categoryIds, collectionIds: draft.collectionIds }),
    governorates: draft.governorates,
    startsOn: draft.startsOn === "" ? null : draft.startsOn,
    endsOn: draft.endsOn === "" ? null : draft.endsOn,
  };
};

/** A list with an id added or taken out. */
export const toggled = (list: string[], id: string, on: boolean) =>
  on ? [...list, id] : list.filter((item) => item !== id);

/** "1 order" or "14 orders". */
export const ordersText = (count: number) =>
  count === 1 ? "1 order" : `${number.format(count)} orders`;
