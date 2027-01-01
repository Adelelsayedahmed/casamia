// The "Pages" page (feature 006, FR-003, FR-005, contracts/pages.md "Back office"): the shop's help
// and policy pages and the seller's details, for the Owner.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { ContentPage } from "../../lib/site-content/page";
import { CONTENT_PATH, PAGE_GROUPS } from "../../lib/site-content/parts";

const PagesPage = () => (
  <ContentPage
    title="Pages"
    about="The help and policy pages in the site's footer, and who the seller is."
    called="the pages"
    from={`${CONTENT_PATH}?of=pages`}
    groups={PAGE_GROUPS}
  />
);

export const config = defineRouteConfig({
  label: "Pages",
  rank: 17,
  permissions: ["casamia_content:read"],
});

export default PagesPage;
