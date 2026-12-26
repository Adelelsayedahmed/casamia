// The Workshop's first page is its list (feature 005, research R2): Medusa opens their profile, the
// first of its own pages they may see, and this sends them on. Once, and never when they pressed
// "Profile" themselves.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";
import { Navigate, NavigationType, useNavigationType } from "react-router-dom";
import { usePermissions } from "../lib/if-may";

let sent = false;

const WorkshopFirst = () => {
  const pressed = useNavigationType() === NavigationType.Push;
  const may = usePermissions();
  const send = !sent && !pressed && may?.length === 1 && may[0] === "casamia_workshop:read";
  useEffect(() => {
    if (send) sent = true;
  }, [send]);
  return send ? <Navigate to="/workshop" replace /> : null;
};

export const config = defineWidgetConfig({ zone: "profile.details.before" });

export default WorkshopFirst;
