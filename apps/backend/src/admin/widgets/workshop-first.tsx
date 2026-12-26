// The Workshop's first page is its list (feature 005, research R2): Medusa opens their profile, the
// first of its own pages they may see, and this sends them on. Once for each sign-in
// (widgets/workshop-sign-in.tsx), and never when they pressed "Profile" themselves.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";
import { Navigate, NavigationType, useNavigationType } from "react-router-dom";
import { usePermissions } from "../lib/if-may";
import { isDue, landed } from "../lib/workshop-landing";

const WorkshopFirst = () => {
  const pressed = useNavigationType() === NavigationType.Push;
  const may = usePermissions();
  const send = isDue() && !pressed && may?.length === 1 && may[0] === "casamia_workshop:read";
  useEffect(() => {
    if (send) landed();
  }, [send]);
  return send ? <Navigate to="/workshop" replace /> : null;
};

export const config = defineWidgetConfig({ zone: "profile.details.before" });

export default WorkshopFirst;
