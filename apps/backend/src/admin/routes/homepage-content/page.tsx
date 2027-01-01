// The "Homepage content" page (feature 005, FR-028 to FR-032, contracts/admin-api.md "Homepage
// content"): the twelve parts in the order a visitor meets them.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { ContentPage } from "../../lib/site-content/page";
import { CONTENT_PATH, GROUPS } from "../../lib/site-content/parts";

const HomepageContentPage = () => (
  <ContentPage
    title="Homepage content"
    about="The words, photos and links around the products."
    called="the homepage's content"
    from={CONTENT_PATH}
    groups={GROUPS}
  />
);

export const config = defineRouteConfig({
  label: "Homepage content",
  rank: 14,
  permissions: ["casamia_content:read"],
});

export default HomepageContentPage;
