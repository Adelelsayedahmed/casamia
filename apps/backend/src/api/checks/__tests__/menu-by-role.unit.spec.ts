import { describe, expect, it, jest } from "@jest/globals";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { menuByRole } from "../menu-by-role";

// Feature 005, research R2: the dashboard's list of modules names a roles module; what is not that
// list, such as an error, is answered as it is.
const answered = (answer: unknown) => {
  const json = jest.fn();
  const res = { json } as unknown as MedusaResponse;
  menuByRole({} as unknown as MedusaRequest, res, () => {
    res.json(answer);
  });
  return json.mock.calls;
};

describe("menuByRole", () => {
  it("adds the roles module to Medusa's list", () => {
    expect(answered({ modules: [{ key: "order" }] })).toEqual([
      [{ modules: [{ key: "order" }, { key: "rbac" }] }],
    ]);
  });

  it("leaves an error as it is", () => {
    const error = { type: "unknown_error", message: "An unknown error occurred." };
    expect(answered(error)).toEqual([[error]]);
  });
});
