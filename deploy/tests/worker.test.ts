// T170, US7 scenario 5, FR-046: the worker runs background jobs only; the admin and the API are
// the server's. Asked from inside each container, on Medusa's own port.
import { describe, expect, it } from "vitest";
import { composeOk } from "./stack.ts";

/** The HTTP status of each path, asked from inside the service's container. */
async function statuses(service: string, paths: string[]): Promise<Record<string, number>> {
  const script = `Promise.all(${JSON.stringify(paths)}.map((p) => fetch("http://127.0.0.1:9000" + p).then((r) => [p, r.status]))).then((s) => console.log(JSON.stringify(Object.fromEntries(s))))`;
  return JSON.parse(await composeOk(["exec", "-T", service, "node", "-e", script])) as Record<
    string,
    number
  >;
}

const paths = ["/app", "/store/product-categories", "/health"];

describe("the backend's two roles", () => {
  it("serves the admin and the API from the server", async () => {
    expect(await statuses("medusa-server", paths)).toEqual({
      "/app": 200,
      // The Store API answers: it refuses a request without the publishable key.
      "/store/product-categories": 400,
      "/health": 200,
    });
  });

  it("serves neither from the worker, which still reports its health", async () => {
    expect(await statuses("medusa-worker", paths)).toEqual({
      "/app": 404,
      "/store/product-categories": 404,
      "/health": 200,
    });
  });
});
