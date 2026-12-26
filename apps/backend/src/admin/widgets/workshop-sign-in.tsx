// On the sign-in page, unseen: whoever signs in next, the Workshop lands on its list again (feature 005,
// lib/workshop-landing.ts).
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";
import { signingIn } from "../lib/workshop-landing";

const WorkshopSignIn = () => {
  useEffect(signingIn, []);
  return null;
};

export const config = defineWidgetConfig({ zone: "login.before" });

export default WorkshopSignIn;
