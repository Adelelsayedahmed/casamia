import type { MedusaNextFunction, MedusaResponse } from "@medusajs/framework/http";

/**
 * Lets the request go on, and waits until it is answered or its caller hung up. One who hung up while
 * it waited its turn is not let on: their `close` has already been, and waiting for it would keep
 * everyone after them waiting for good.
 */
export const letOn = (res: MedusaResponse, next: MedusaNextFunction): Promise<void> =>
  new Promise((answered) => {
    if (res.closed) {
      answered();
      return;
    }
    res.once("close", answered);
    next();
  });
