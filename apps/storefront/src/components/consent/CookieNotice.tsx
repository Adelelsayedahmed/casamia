"use client";
// The notice about measuring and adverts (feature 006, FR-013, FR-014, contracts/measuring.md "The
// notice"; the look is a pick taken while Adel was away, docs/decisions.md): a quiet strip at the
// foot of the screen, and the page behind it stays usable. "Accept" and "Decline" look the same;
// "Choose" opens one switch for each service, both off until the visitor turns them on. It is a
// named region, not a dialog, right after "Skip to content" in the order of Tab. The server draws it
// with the page, by the choice that came with the visit: drawn later by the script, its words were
// the last large thing on the bag and checkout, a second after the rest. It shows on public pages
// only, unless the visitor asks for it. It also starts the measuring and tells each page seen.
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type SyntheticEvent,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Link } from "@/components/ui/Link";
import { startMeasuring, tell } from "@/lib/measure";
import { isPublic } from "@/lib/measure/address";
import {
  type Accounts,
  type Choice,
  choiceOf,
  keepChoice,
  onChoice,
  readChoice,
  toAsk,
} from "@/lib/measure/consent";
import { paths } from "@/lib/routes";
import { useConsent } from "./ConsentProvider";

const BUTTON =
  "min-h-11 border border-ink px-5 py-2.5 text-center text-[13px] tracking-[.1em] uppercase rtl:text-[15px] rtl:tracking-normal";

export function CookieNotice() {
  const consent = useConsent();
  return consent === null ? null : <Notice {...consent} />;
}

function Notice({ accounts, kept, pressed, close }: NonNullable<ReturnType<typeof useConsent>>) {
  const path = usePathname();
  const { google, meta } = accounts;
  const choice = choiceOf(useSyncExternalStore(onChoice, readChoice, () => kept));
  const [choosing, setChoosing] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (!started.current) startMeasuring({ google, meta });
    started.current = true;
    void tell({ kind: "page" });
    // Once for each page: opening the notice is no new page.
  }, [google, meta, path]);

  if (pressed === 0 && !(toAsk(choice, accounts) && isPublic(path))) return null;

  const closed = () => {
    setChoosing(false);
    close();
  };
  return (
    <Strip
      accounts={accounts}
      choice={choice}
      switches={pressed > 0 || choosing}
      pressed={pressed}
      onSwitches={() => {
        setChoosing(true);
      }}
      onAnswer={(answer) => {
        keepChoice({
          measuring: google === "" ? null : answer.measuring,
          adverts: meta === "" ? null : answer.adverts,
        });
        closed();
      }}
      onLeave={() => {
        if (pressed > 0) closed();
      }}
    />
  );
}

interface StripProps {
  accounts: Accounts;
  choice: Choice | null;
  /** The switches show, in place of "Accept" and "Decline". */
  switches: boolean;
  /** Each press of "Cookie choices" brings the focus to them. */
  pressed: number;
  onSwitches: () => void;
  onAnswer: (answer: { measuring: boolean; adverts: boolean }) => void;
  /** Escape: closes what "Cookie choices" opened, changing nothing. */
  onLeave: () => void;
}

function Strip({ accounts, choice, switches, pressed, onSwitches, onAnswer, onLeave }: StripProps) {
  const t = useTranslations("cookies");
  const id = useId();
  const strip = useRef<HTMLElement>(null);
  const uses = { measuring: accounts.google !== "", adverts: accounts.meta !== "" };
  const which = uses.measuring && uses.adverts ? "both" : uses.measuring ? "measuring" : "adverts";

  // The page ends above the strip, and what the keyboard reaches is never behind it (globals.css).
  useEffect(() => {
    const element = strip.current as HTMLElement;
    const { style } = document.documentElement;
    const watch = new ResizeObserver(() => {
      style.setProperty("--cookie-notice", `${String(element.offsetHeight)}px`);
    });
    watch.observe(element);
    return () => {
      watch.disconnect();
      style.removeProperty("--cookie-notice");
    };
  }, []);

  // "Choose" and "Cookie choices" lead to the first switch.
  useEffect(() => {
    if (switches) strip.current?.querySelector("input")?.focus();
  }, [switches, pressed]);

  const save = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ticked = new FormData(event.currentTarget);
    onAnswer({ measuring: ticked.has("measuring"), adverts: ticked.has("adverts") });
  };

  return (
    <section
      ref={strip}
      aria-labelledby={`${id}-title`}
      onKeyDown={(event) => {
        if (event.key === "Escape") onLeave();
      }}
      className="needs-script fixed inset-x-0 bottom-0 z-40 max-h-[70vh] overflow-y-auto border-t border-ink bg-paper px-gutter-mobile py-5 desktop:px-gutter"
    >
      <div className="mx-auto max-w-content items-center gap-x-16 gap-y-5 desktop:flex desktop:justify-between">
        <div className="max-w-[72ch]">
          <h2 id={`${id}-title`} className="font-serif text-[22px] leading-tight">
            {t("title")}
          </h2>
          <p className="mt-1.5 text-[14px]">
            {t.rich(which, {
              privacy: (words) => (
                <Link href={paths.privacy} className="border-b border-current pb-px">
                  {words}
                </Link>
              ),
            })}
          </p>
        </div>
        {switches ? (
          <form onSubmit={save} className="mt-4 desktop:mt-0 desktop:min-w-[400px]">
            {(["measuring", "adverts"] as const)
              .filter((one) => uses[one])
              .map((one) => (
                <label
                  key={one}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-5 py-1.5 text-[14.5px]"
                >
                  {t(`switch.${one}`)}
                  <input
                    type="checkbox"
                    role="switch"
                    name={one}
                    defaultChecked={choice?.[one] ?? false}
                    className="cookie-switch"
                  />
                </label>
              ))}
            <button type="submit" className={`${BUTTON} mt-3 w-full`}>
              {t("save")}
            </button>
          </form>
        ) : (
          <div className="mt-4 grid flex-none grid-cols-2 gap-2.5 desktop:mt-0 desktop:flex desktop:items-center">
            <button
              type="button"
              className={BUTTON}
              onClick={() => {
                onAnswer({ measuring: true, adverts: true });
              }}
            >
              {t("accept")}
            </button>
            <button
              type="button"
              className={BUTTON}
              onClick={() => {
                onAnswer({ measuring: false, adverts: false });
              }}
            >
              {t("decline")}
            </button>
            <button
              type="button"
              className="col-span-2 min-h-11 px-3 text-[14px] underline underline-offset-4"
              onClick={onSwitches}
            >
              {t("choose")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
