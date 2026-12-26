import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

/**
 * The dashboard hides the menu items, pages and buttons a person may not use once Medusa's list of
 * modules names a roles module; ours (src/api/rbac/me/permissions) then answers for each role
 * (feature 005, research R2). Only what is shown: src/api/checks/staff.ts is what protects.
 */
export function menuByRole(_req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const json = res.json.bind(res);
  res.json = (answer) => {
    const { modules } = answer as { modules?: object[] };
    // An error is answered as it is.
    return json(modules === undefined ? answer : { modules: [...modules, { key: "rbac" }] });
  };
  next();
}
