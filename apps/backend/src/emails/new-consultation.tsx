// "New consultation", to the team in English (feature 005, contracts/emails.md, FR-023, plain like
// "New order"): everything the visitor chose and typed, that it waits, and its page in the back
// office. Every word is in messages/team.json.
import type { Place, Plan } from "../modules/consultation/values";
import { type Locale, teamText as t } from "./format";
import { slotText } from "./slot";
import { TeamLayout } from "./team-layout";

export interface NewConsultationProps {
  name: string;
  /** As people read it: "+20 10 1234 5678". */
  mobile: string;
  email: string | null;
  place: Place;
  plan: Plan;
  day: string;
  time: string;
  /** As the visitor wrote it; null when none was given. */
  note: string | null;
  locale: Locale;
  /** The booking on the Consultations page. */
  link: string;
}

const PLAN = { piece: "planPiece", room: "planRoom", home: "planHome" } as const;

export const newConsultationSubject = (
  props: Pick<NewConsultationProps, "name" | "day" | "time">,
) => t("newConsultation.subject", { name: props.name, slot: slotText(props, "en") });

/** The visitor's own words, in their own direction and lines. */
const asWritten = (words: string) => (
  <span dir="auto" style={{ whiteSpace: "pre-line" }}>
    {words}
  </span>
);

export function NewConsultationEmail(props: NewConsultationProps) {
  const row = (key: string) => t(`newConsultation.${key}`);
  return (
    <TeamLayout
      title={newConsultationSubject(props)}
      heading={row("title")}
      rows={[
        [row("name"), asWritten(props.name)],
        [row("mobile"), props.mobile],
        [row("email"), props.email ?? row("noEmail")],
        [row("place"), row(props.place)],
        [row("plan"), row(PLAN[props.plan])],
        [row("slot"), slotText(props, "en")],
        [row("noteRow"), props.note === null ? row("noNote") : asWritten(props.note)],
        [row("language"), t(`newOrder.${props.locale}`)],
        [row("status"), row("waiting")],
      ]}
      link={props.link}
      label={row("open")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>{row("promise")}</p>
    </TeamLayout>
  );
}
