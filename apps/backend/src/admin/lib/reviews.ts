// The reviews as the backend's admin routes give them (contracts/admin-api.md "Reviews"), for the
// "Reviews" page.

export const REVIEWS_PATH = "/admin/reviews";

export interface Review {
  id: string;
  display_name: string;
  body: string;
  locale: "en" | "ar";
  status: "waiting" | "approved" | "rejected";
  on_homepage: boolean;
  approved_at: string | null;
  created_at: string;
  product: { id: string; title: string };
  order: { id: string; display_id: number };
}
