// Saves the "Delivery fees" page (data-model.md D18, FR-019): for each governorate sent, its flat
// shipping option is made, its price changed, or turned off in the store when its fee is empty.
// An option is never deleted: orders that used it are delivered with it, and Medusa's fulfillment
// cannot read a deleted one. A fee set again turns the same option back on. Governorates not sent,
// and options whose fee is unchanged, are left as they are. Every option is on the manual provider
// and the default shipping profile; the Workshop is linked to the manual provider first.
// A changed fee goes through Medusa's price step alone, which finds each option by its id:
// `updateShippingOptionsWorkflow` pairs prices with options by their place in a list the database
// answers in its own order, so two fees changed at once could swap.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  batchShippingOptionRulesWorkflow,
  createShippingOptionsWorkflow,
  setShippingOptionsPricesStep,
} from "@medusajs/medusa/core-flows";
import { type GovernorateOption, readGovernorateFees } from "../../lib/delivery-fees";
import { ensureDefaultProfile } from "../../lib/shipping-profile";

export const MANUAL_PROVIDER = "manual_manual";

export interface DeliveryFeesInput {
  fees: { code: string; fee: number | null }[];
}

interface Basics {
  profileId: string;
  /** What this step made, to undo if a later step fails. */
  madeProfile: string | null;
  linkedLocations: string[];
}

const LOCATION_LINK = (locationId: string) => ({
  [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
  [Modules.FULFILLMENT]: { fulfillment_provider_id: MANUAL_PROVIDER },
});

/** The default shipping profile, made if missing, and the stock locations linked to the manual provider. */
async function ensureBasics(container: MedusaContainer): Promise<Basics> {
  const profile = await ensureDefaultProfile(container);
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "stock_location",
    fields: ["id", "fulfillment_providers.id"],
  });
  const locations = data as unknown[] as { id: string; fulfillment_providers: { id: string }[] }[];
  const unlinked = locations
    .filter((location) => location.fulfillment_providers.every((p) => p.id !== MANUAL_PROVIDER))
    .map((location) => location.id);
  if (unlinked.length > 0) {
    await container.resolve(ContainerRegistrationKeys.LINK).create(unlinked.map(LOCATION_LINK));
  }
  return {
    profileId: profile.id,
    madeProfile: profile.made ? profile.id : null,
    linkedLocations: unlinked,
  };
}

const ensureBasicsStep = createStep(
  "ensure-delivery-basics",
  async (_: undefined, { container }) => {
    const basics = await ensureBasics(container);
    return new StepResponse(basics, basics);
  },
  // Medusa undoes a step that failed itself too, with nothing given.
  async (basics, { container }) => {
    if (basics === undefined) return;
    const { linkedLocations, madeProfile } = basics;
    if (linkedLocations.length > 0) {
      await container
        .resolve(ContainerRegistrationKeys.LINK)
        .dismiss(linkedLocations.map(LOCATION_LINK));
    }
    if (madeProfile !== null) {
      await container.resolve(Modules.FULFILLMENT).deleteShippingProfiles(madeProfile);
    }
  },
);

const STORE_RULE = "enabled_in_store" as const;

/** What to make, change, and turn on or off in the store. */
export interface FeesPlan {
  create: {
    name: string;
    service_zone_id: string;
    shipping_profile_id: string;
    provider_id: string;
    price_type: "flat";
    type: { label: string; description: string; code: string };
    prices: { currency_code: string; amount: number }[];
    rules: { attribute: string; operator: "eq"; value: string }[];
  }[];
  update: { id: string; prices: { currency_code: string; amount: number }[] }[];
  /** The `enabled_in_store` rules to add or change (Medusa wants the whole rule each time). */
  rules: {
    create: (StoreRule & { shipping_option_id: string })[];
    update: (StoreRule & { id: string })[];
  };
}

interface StoreRule {
  attribute: typeof STORE_RULE;
  operator: "eq";
  value: "true" | "false";
}
const storeRule = (on: boolean): StoreRule => ({
  attribute: STORE_RULE,
  operator: "eq",
  value: on ? "true" : "false",
});

/** Turns an option off in the store, through its rule or a new one. */
const turnOff = (plan: FeesPlan, option: GovernorateOption) => {
  if (option.ruleId === null) {
    plan.rules.create.push({ ...storeRule(false), shipping_option_id: option.id });
  } else {
    plan.rules.update.push({ ...storeRule(false), id: option.ruleId });
  }
};

const planFeesStep = createStep(
  "plan-delivery-fees",
  async (input: { fees: DeliveryFeesInput["fees"]; profileId: string }, { container }) => {
    const current = await readGovernorateFees(container);
    const plan: FeesPlan = { create: [], update: [], rules: { create: [], update: [] } };
    for (const { code, fee } of input.fees) {
      // The route lets only the 27 codes through, and every one of them is listed.
      const row = current.find((g) => g.code === code) as (typeof current)[number];
      // Those turned on come first: the first is the governorate's own, any other turned on goes off.
      const [kept, ...extra] = row.options;
      for (const option of extra.filter((o) => o.enabled)) turnOff(plan, option);
      if (fee === null) {
        if (kept?.enabled === true) turnOff(plan, kept);
      } else if (kept !== undefined) {
        // Off means it has its rule, saying something other than "true".
        if (!kept.enabled)
          plan.rules.update.push({ ...storeRule(true), id: kept.ruleId as string });
        if (kept.amount !== fee) {
          plan.update.push({ id: kept.id, prices: [{ currency_code: "egp", amount: fee }] });
        }
      } else if (row.zoneId === null) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `${row.nameEn} has no delivery zone in Locations & Shipping`,
        );
      } else {
        plan.create.push({
          name: `Delivery, ${row.nameEn}`,
          service_zone_id: row.zoneId,
          shipping_profile_id: input.profileId,
          provider_id: MANUAL_PROVIDER,
          price_type: "flat",
          type: { label: "Delivery", description: "Delivered by Casamia", code: "delivery" },
          prices: [{ currency_code: "egp", amount: fee }],
          rules: [
            { attribute: "enabled_in_store", operator: "eq", value: "true" },
            { attribute: "is_return", operator: "eq", value: "false" },
          ],
        });
      }
    }
    return new StepResponse(plan);
  },
);

export const setDeliveryFeesWorkflow = createWorkflow(
  "set-delivery-fees",
  (input: DeliveryFeesInput) => {
    const basics = ensureBasicsStep();
    const plan = planFeesStep(
      transform({ input, basics }, ({ input, basics }) => ({
        fees: input.fees,
        profileId: basics.profileId,
      })),
    );
    when("create-delivery-options", { plan }, ({ plan }) => plan.create.length > 0).then(() => {
      createShippingOptionsWorkflow.runAsStep({
        input: transform({ plan }, ({ plan }) => plan.create),
      });
    });
    when("change-delivery-fees", { plan }, ({ plan }) => plan.update.length > 0).then(() => {
      setShippingOptionsPricesStep(transform({ plan }, ({ plan }) => plan.update));
    });
    when(
      "switch-delivery-options",
      { plan },
      ({ plan }) => plan.rules.create.length + plan.rules.update.length > 0,
    ).then(() => {
      batchShippingOptionRulesWorkflow.runAsStep({
        input: transform({ plan }, ({ plan }) => plan.rules),
      });
    });
    return new WorkflowResponse(plan);
  },
);
