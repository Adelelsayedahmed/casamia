// Booking consultations in the tests (feature 005 phase 4): as the storefront sends them, each from
// a made-up address of its own, on days counted from today in Egypt.
import type { MedusaContainer } from "@medusajs/framework/types";
import { daysFrom } from "../src/lib/consultation-times";
import { egyptDay } from "../src/lib/egypt-days";
import type { ConsultationView } from "../src/lib/consultations";
import { consultationService } from "../src/workflows/consultation";
import { type HttpClient, type Shop, someAddress } from "./helpers";

/** The day `count` days from today in Egypt; one before today with a number below 0. */
export const dayAhead = (count: number): string => {
  const today = egyptDay(new Date());
  const from = new Date(Date.parse(today) + Math.min(count, 0) * 86_400_000);
  return daysFrom(from.toISOString().slice(0, 10), Math.max(count, 0) + 1).at(-1) as string;
};

/** Everything the drawer sends for Mona's visit, two days from now at 3 pm. */
export const visit = (changes: Record<string, unknown> = {}) => ({
  place: "home",
  plan: "room",
  day: dayAhead(2),
  time: "15:00",
  name: "Mona Hassan",
  mobile: "+201012345678",
  locale: "en",
  ...changes,
});

/** Books from the site, as the visitor at `address`. */
export const bookOnSite = (
  api: HttpClient,
  shop: Shop,
  changes: Record<string, unknown> = {},
  address = someAddress(),
) =>
  api.post<{ id: string }>("/store/consultations", visit(changes), {
    headers: { ...(shop.store().headers as Record<string, string>), "x-forwarded-for": address },
  });

/** Every booking kept, the oldest first. */
export const kept = (container: MedusaContainer) =>
  consultationService(container).listConsultations({}, { order: { created_at: "ASC" } });

/** The site's times. */
export const siteDays = async (api: HttpClient, shop: Shop) =>
  (
    await api.get<{ days: { day: string; times: { time: string; full: boolean }[] }[] }>(
      "/store/consultations/times",
      shop.store(),
    )
  ).data.days;

/** The full times the site shows, as "2027-01-10 15:00". */
export const fullOnSite = async (api: HttpClient, shop: Shop) =>
  (await siteDays(api, shop)).flatMap(({ day, times }) =>
    times.filter(({ full }) => full).map(({ time }) => `${day} ${time}`),
  );

/** How many can be held at the same time, as the Owner sets it. */
export const setAtOnce = (api: HttpClient, shop: Shop, consultationsAtOnce: number | null) =>
  api.post("/admin/casamia-settings", { consultationsAtOnce }, shop.admin);

export type OneAnswer = { consultation: ConsultationView };

/** The version of one as the team reads it now. */
export const versionOf = async (api: HttpClient, shop: Shop, id: string) =>
  (
    await api.get<{ consultations: ConsultationView[] }>("/admin/consultations", shop.admin)
  ).data.consultations.find((one) => one.id === id)?.version;

/**
 * What the team does with one: "" changes it, "/confirm", "/cancel" or "/done". On the version there
 * is now, unless the body names another.
 */
export const teamDoes = async (
  api: HttpClient,
  shop: Shop,
  id: string,
  what: "" | "/confirm" | "/cancel" | "/done",
  body: Record<string, unknown> = {},
  as = shop.admin,
) =>
  api.post<OneAnswer>(
    `/admin/consultations/${id}${what}`,
    { version: (await versionOf(api, shop, id)) ?? "none", ...body },
    as,
  );
