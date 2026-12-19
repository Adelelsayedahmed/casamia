// The example reviews of the test catalogue (data-model.md D15): three approved reviews of the
// Nile sofa, one waiting and one rejected, and one approved review of the Marsa mattress, newest
// first. None is on the homepage, so it keeps its placeholders. Like those, they say they are
// samples: reviews are never invented (Adel, 11 Dec 2026). Each comes from an order of its own.
import type { Text } from "./placeholder-catalogue";

export interface PlaceholderReview {
  /** The handle of the product it reviews. */
  product: string;
  display_name: string;
  body: string;
  locale: keyof Text;
  status: "waiting" | "approved" | "rejected";
}

/** The email of the sample orders the reviews come from. */
export const SAMPLE_BUYER = "sample-review@casamia.test";

const SAMPLE = { en: "Sample review", ar: "تقييم تجريبي" };

export const PLACEHOLDER_REVIEWS: readonly PlaceholderReview[] = [
  {
    product: "nile-sofa",
    display_name: SAMPLE.en,
    body: "A sample review: a client's words about their piece show here once the team approves them.",
    locale: "en",
    status: "approved",
  },
  {
    product: "nile-sofa",
    display_name: SAMPLE.ar,
    body: "تقييم تجريبي: هنا يظهر رأي العميل في القطعة بعد أن يعتمده الفريق.",
    locale: "ar",
    status: "approved",
  },
  {
    product: "nile-sofa",
    display_name: SAMPLE.en,
    body:
      "A longer sample review, to show how a client's words wrap over two or three lines on the " +
      "product page, with the name and the date under them.",
    locale: "en",
    status: "approved",
  },
  {
    product: "nile-sofa",
    display_name: SAMPLE.en,
    body: "A sample review waiting for the team: it shows nowhere until it is approved.",
    locale: "en",
    status: "waiting",
  },
  {
    product: "nile-sofa",
    display_name: SAMPLE.en,
    body: "A sample review the team rejected: it shows nowhere unless it is approved later.",
    locale: "en",
    status: "rejected",
  },
  {
    product: "marsa-mattress",
    display_name: SAMPLE.ar,
    body: "تقييم تجريبي للمرتبة: يظهر هنا بعد أن يعتمده الفريق.",
    locale: "ar",
    status: "approved",
  },
];
