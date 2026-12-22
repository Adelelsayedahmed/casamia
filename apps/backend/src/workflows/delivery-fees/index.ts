// Saves the "Delivery fees" page (data-model.md D18, FR-019): for each governorate sent, its flat
// shipping option is made, its price changed, or removed when its fee is empty. Governorates not
// sent, and options whose fee is unchanged, are left as they are. Every option is on the manual
// provider and the default shipping profile; the Workshop is linked to the manual provider first.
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
  createShippingOptionsWorkflow,
  deleteShippingOptionsWorkflow,
  setShippingOptionsPricesStep,
} from "@medusajs/medusa/core-flows";
import { readGovernorateFees } from "../../lib/delivery-fees";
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
  // Runs only after the step succeeded, so what it made is always given.
  async (basics, { container }) => {
    const { linkedLocations, madeProfile } = basics as Basics;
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

/** What to make, change and remove. */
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
  remove: string[];
}

const planFeesStep = createStep(
  "plan-delivery-fees",
  async (input: { fees: DeliveryFeesInput["fees"]; profileId: string }, { container }) => {
    const current = await readGovernorateFees(container);
    const plan: FeesPlan = { create: [], update: [], remove: [] };
    for (const { code, fee } of input.fees) {
      // The route lets only the 27 codes through, and every one of them is listed.
      const row = current.find((g) => g.code === code) as (typeof current)[number];
      const [kept, ...extra] = row.options;
      plan.remove.push(...extra.map((option) => option.id));
      if (fee === null) {
        if (kept !== undefined) plan.remove.push(kept.id);
      } else if (kept !== undefined) {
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
    when("remove-delivery-options", { plan }, ({ plan }) => plan.remove.length > 0).then(() => {
      deleteShippingOptionsWorkflow.runAsStep({
        input: transform({ plan }, ({ plan }) => ({ ids: plan.remove })),
      });
    });
    return new WorkflowResponse(plan);
  },
);
