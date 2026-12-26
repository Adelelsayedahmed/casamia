import { EventEmitter } from "node:events";
import { describe, expect, it, jest } from "@jest/globals";
import type { MedusaResponse } from "@medusajs/framework/http";
import { letOn } from "../answered";

// A sign-in waits its turn (feature 005, research R3; feature 003, research R10): the next one goes on
// once this one is answered, or its caller hung up, even before its turn came.
const response = (closed: boolean) =>
  Object.assign(new EventEmitter(), { closed }) as unknown as MedusaResponse;

describe("letOn", () => {
  it("lets the request go on, and waits until it is answered", async () => {
    const res = response(false);
    const next = jest.fn();
    let answered = false;
    const waiting = letOn(res, next).then(() => {
      answered = true;
    });
    await Promise.resolve();
    expect(next).toHaveBeenCalledTimes(1);
    expect(answered).toBe(false);
    res.emit("close");
    await waiting;
    expect(answered).toBe(true);
  });

  it("never holds up the others for a caller who hung up before their turn", async () => {
    const next = jest.fn();
    await letOn(response(true), next);
    expect(next).not.toHaveBeenCalled();
  });
});
