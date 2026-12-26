// The "Reviews" page (data-model.md D15; Adel, 19 Dec 2026, option A,
// https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1#admin): tabs Waiting, Approved and Rejected,
// each with its count, waiting first. Each review shows its whole text, name, language, date,
// product and order, with its actions on the row: a waiting one is approved or rejected, an approved
// one goes on or off the homepage or is rejected, and a rejected one can be approved again, so a
// wrong click can be undone.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Label, Switch, Tabs, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { call, send } from "../../lib/request";
import { type Review, REVIEWS_PATH } from "../../lib/reviews";

const TABS = [
  ["waiting", "Waiting"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
] as const;

const LANGUAGE = { en: "English", ar: "Arabic" } as const;

/** The day it was written in Egypt: "14 Dec 2026". */
const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Cairo",
});

const ReviewsPage = () => {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Review["status"]>("waiting");

  useEffect(() => {
    call<{ reviews: Review[] }>(REVIEWS_PATH)
      .then(({ reviews: list }) => {
        setReviews(list);
      })
      .catch(() => {
        setFailed(true);
      });
  }, []);

  if (reviews === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The reviews could not be loaded. Reload the page to try again."
            : "Loading the reviews…"}
        </Text>
      </Container>
    );
  }

  /** Saves a change and shows the review as the backend kept it; a refusal says why. */
  const change = async (
    review: Review,
    body: { status?: "approved" | "rejected"; on_homepage?: boolean },
    done: string,
  ) => {
    try {
      const { review: saved } = await call<{ review: Review }>(
        `${REVIEWS_PATH}/${review.id}`,
        send(body),
      );
      setReviews(reviews.map((r) => (r.id === saved.id ? saved : r)));
      toast.success(done);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };
  const approve = (review: Review) =>
    void change(review, { status: "approved" }, "Review approved");
  const reject = (review: Review) => void change(review, { status: "rejected" }, "Review rejected");

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Reviews</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Written by customers from a delivered order. Approved reviews show on the product page;
          switch on &quot;On homepage&quot; to show one on the homepage too.
        </Text>
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as Review["status"]);
        }}
      >
        <div className="px-6 py-3">
          <Tabs.List>
            {TABS.map(([status, label]) => (
              <Tabs.Trigger key={status} value={status}>
                {label}{" "}
                <span className="text-ui-fg-muted">
                  {reviews.filter((r) => r.status === status).length}
                </span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </div>
        {TABS.map(([status, label]) => {
          const shown = reviews.filter((r) => r.status === status);
          return (
            <Tabs.Content key={status} value={status} className="border-t">
              {shown.length === 0 ? (
                <Text size="small" className="text-ui-fg-subtle px-6 py-4">
                  No {label.toLowerCase()} reviews.
                </Text>
              ) : (
                <ul aria-label={`${label} reviews`} className="divide-y">
                  {shown.map((review) => (
                    <li key={review.id} className="flex items-center gap-x-8 px-6 py-4">
                      <div className="min-w-0 flex-1">
                        <Text
                          size="small"
                          lang={review.locale}
                          dir={review.locale === "ar" ? "rtl" : "ltr"}
                          className="text-ui-fg-base whitespace-pre-line"
                        >
                          {review.body}
                        </Text>
                        <Text size="small" className="text-ui-fg-subtle mt-1">
                          {`${review.display_name} · ${LANGUAGE[review.locale]} · ${day.format(new Date(review.created_at))}`}
                        </Text>
                      </div>
                      <div className="w-48 shrink-0">
                        <a
                          href={`/app/products/${review.product.id}`}
                          className="txt-small-plus text-ui-fg-interactive block hover:underline"
                        >
                          {review.product.title}
                        </a>
                        <a
                          href={`/app/orders/${review.order.id}`}
                          className="txt-small text-ui-fg-subtle block hover:underline"
                        >
                          {`Order #${String(review.order.display_id)}`}
                        </a>
                      </div>
                      <div className="flex w-60 shrink-0 items-center justify-end gap-x-4">
                        {review.status === "approved" && (
                          <div className="flex items-center gap-x-2">
                            <Switch
                              id={`home-${review.id}`}
                              checked={review.on_homepage}
                              onCheckedChange={(on) => {
                                void change(
                                  review,
                                  { on_homepage: on },
                                  on ? "Shown on the homepage" : "Taken off the homepage",
                                );
                              }}
                            />
                            <Label htmlFor={`home-${review.id}`} size="small">
                              On homepage
                            </Label>
                          </div>
                        )}
                        {review.status !== "rejected" && (
                          <Button
                            size="small"
                            variant="secondary"
                            onClick={() => {
                              reject(review);
                            }}
                          >
                            Reject
                          </Button>
                        )}
                        {review.status !== "approved" && (
                          <Button
                            size="small"
                            variant={review.status === "waiting" ? "primary" : "secondary"}
                            onClick={() => {
                              approve(review);
                            }}
                          >
                            Approve
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Tabs.Content>
          );
        })}
      </Tabs>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Reviews",
  rank: 4,
  permissions: ["casamia_reviews:read"],
});

export default ReviewsPage;
