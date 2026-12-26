/**
 * @jest-environment jsdom
 */
import { describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { render, screen, waitFor } from "@testing-library/react";
import PhotoDescriptionsWidget from "../../widgets/photo-descriptions";
import ProductDetailWidget from "../../widgets/product-detail";
import CustomSizeRuleWidget from "../../widgets/product-size-rule";
import { fakeBackend, InMedusa } from "../../widgets/__tests__/jsdom";
import { IfMay } from "../if-may";

// T014, FR-015: Sales reads a product but changes nothing on it, so Casamia's three panels on its
// page are left out. The backend refuses what they do in any case (admin-access.spec.ts).
const MAY = "Shown to who may";

describe("a panel only some may use", () => {
  it("shows to who may do it", async () => {
    globalThis.fetch = fakeBackend(() => undefined, ["product:read", "product:update"]).fetch;
    render(<IfMay what="product:update">{MAY}</IfMay>, { wrapper: InMedusa });
    // Nothing until it is known.
    expect(screen.queryByText(MAY)).toBeNull();
    expect(await screen.findByText(MAY)).toBeTruthy();
  });

  it("is asked for once, however many panels the page has, and none of the product's show", async () => {
    let asked = 0;
    const server = fakeBackend(() => undefined, ["product:read"]);
    globalThis.fetch = (input, init) => {
      asked += 1;
      return server.fetch(input, init);
    };
    const nile = { id: "prod_nile", images: [] } as unknown as HttpTypes.AdminProduct;
    render(
      <>
        <PhotoDescriptionsWidget data={nile} />
        <ProductDetailWidget data={nile} />
        <CustomSizeRuleWidget data={nile} />
        <IfMay what="product:read">{MAY}</IfMay>
      </>,
      { wrapper: InMedusa },
    );
    await screen.findByText(MAY);
    expect(document.body.textContent).toBe(MAY);
    expect(asked).toBe(1);
    // They ask the backend for nothing either.
    expect(server.calls).toEqual([]);
  });

  it("stays out when the answer can't be had", async () => {
    let asked = 0;
    globalThis.fetch = () => {
      asked += 1;
      return Promise.reject(new Error("offline"));
    };
    render(<IfMay what="product:update">{MAY}</IfMay>, { wrapper: InMedusa });
    await waitFor(() => {
      expect(asked).toBe(1);
    });
    expect(screen.queryByText(MAY)).toBeNull();
  });
});
