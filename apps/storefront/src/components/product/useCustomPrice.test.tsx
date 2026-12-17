import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomSize } from "@/lib/catalog/custom-size";
import { ASK_EVERY_MS, useCustomPrice } from "./useCustomPrice";

// T082, FR-021, data-model.md "Custom size price": which answer counts, and how often it is asked.
interface Asked {
  lengthCm: number;
  choiceId: string;
  answer: (price: unknown) => Promise<void>;
}
let asked: Asked[] = [];
beforeEach(() => {
  asked = [];
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    ((_, init) =>
      new Promise((resolve) => {
        const { lengthCm, choiceId } = JSON.parse(init?.body as string) as Asked;
        asked.push({
          lengthCm,
          choiceId,
          answer: (price) =>
            act(async () => {
              resolve(Response.json(price));
              await vi.advanceTimersByTimeAsync(0);
            }),
        });
      })) satisfies typeof fetch,
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const sofa = (lengthCm: number): CustomSize => ({ lengthCm, widthCm: 95, heightCm: 80 });
const priced = (amount: number) => ({ status: "priced", amount });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = (size: CustomSize | null, choiceId = "linen") =>
  renderHook(({ size, choiceId }) => useCustomPrice("prod_1", choiceId, size), {
    initialProps: { size, choiceId },
  });
const at = (n: number) => asked[n] as Asked;

describe("useCustomPrice", () => {
  it("asks nothing while a standard size is picked", async () => {
    open(null);
    await wait(1000);
    expect(asked).toEqual([]);
  });

  it("asks at once, then shows the price", async () => {
    const { result } = open(sofa(240));
    expect(result.current.price).toEqual({ status: "asking", last: null });
    await wait(0);
    expect(asked.map((a) => a.lengthCm)).toEqual([240]);
    await at(0).answer(priced(74_000));
    expect(result.current.price).toEqual(priced(74_000));
    await wait(5000);
    expect(asked).toHaveLength(1);
  });

  it("asks at most every 250 ms while a slider moves, and for the size it stops on", async () => {
    const { rerender } = open(sofa(240));
    await wait(0);
    for (let cm = 241; cm <= 280; cm++) {
      rerender({ size: sofa(cm), choiceId: "linen" });
      await wait(25);
    }
    await wait(ASK_EVERY_MS);
    expect(asked.length).toBeLessThanOrEqual(6); // 1 second of moving, and the stop
    expect(asked.at(-1)?.lengthCm).toBe(280);
  });

  it("never shows a slow answer for an older size as this one's", async () => {
    const { result, rerender } = open(sofa(240));
    await wait(0);
    rerender({ size: sofa(260), choiceId: "linen" });
    await wait(ASK_EVERY_MS);
    expect(asked.map((a) => a.lengthCm)).toEqual([240, 260]);
    await at(0).answer(priced(74_000)); // the older one, late
    expect(result.current.price).toEqual({ status: "asking", last: null });
    await at(1).answer(priced(80_000));
    expect(result.current.price).toEqual(priced(80_000));
  });

  it("drops an older answer that comes after the newer one, a failure too", async () => {
    const { result, rerender } = open(sofa(240));
    await wait(0);
    rerender({ size: sofa(260), choiceId: "linen" });
    await wait(ASK_EVERY_MS);
    await at(1).answer(priced(80_000));
    await at(0).answer({ status: "failed" });
    expect(result.current.price).toEqual(priced(80_000));
  });

  it("keeps the last price, marked as being asked, while the next is on its way", async () => {
    const { result, rerender } = open(sofa(240));
    await wait(0);
    await at(0).answer(priced(74_000));
    rerender({ size: sofa(241), choiceId: "linen" });
    expect(result.current.price).toEqual({ status: "asking", last: 74_000 });
    await wait(ASK_EVERY_MS);
    await at(1).answer({ status: "outside_limits" });
    expect(result.current.price).toEqual({ status: "outside_limits" });
    rerender({ size: sofa(242), choiceId: "linen" });
    expect(result.current.price).toEqual({ status: "asking", last: 74_000 });
  });

  it("asks again for another fabric", async () => {
    const { result, rerender } = open(sofa(240));
    await wait(0);
    await at(0).answer(priced(74_000));
    rerender({ size: sofa(240), choiceId: "velvet" });
    expect(result.current.price.status).toBe("asking");
    await wait(ASK_EVERY_MS);
    expect(at(1).choiceId).toBe("velvet");
    await at(1).answer(priced(81_250));
    expect(result.current.price).toEqual(priced(81_250));
  });

  it("can try again after a failure", async () => {
    const { result } = open(sofa(240));
    await wait(0);
    await at(0).answer({ status: "failed" });
    expect(result.current.price).toEqual({ status: "failed" });
    act(() => {
      result.current.tryAgain();
    });
    expect(result.current.price).toEqual({ status: "asking", last: null });
    await wait(ASK_EVERY_MS);
    await at(1).answer(priced(74_000));
    expect(result.current.price).toEqual(priced(74_000));
  });

  it("says when the product takes no custom sizes any more", async () => {
    const { result } = open(sofa(240));
    expect(result.current.gone).toBe(false);
    await wait(0);
    await at(0).answer({ status: "no_rule" });
    expect(result.current.gone).toBe(true);
  });
});
