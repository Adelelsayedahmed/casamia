// The window of one part of the homepage's content (feature 005, FR-028 to FR-030; a full window
// like a look's, a pick taken while Adel was away, docs/decisions.md). Nothing changes until Save.
// What is missing is named beside its field; and when someone else saved the part meanwhile, both
// versions are still there to pick from.
import type { Missing, Part } from "@casamia/site-content";
import { Button, FocusModal, Text, toast, usePrompt } from "@medusajs/ui";
import { useEffect, useRef, useState } from "react";
import { call, Refused, send } from "../request";
import { Fields } from "./fields";
import { CONTENT_PATH, PARTS, put, type SavedPart, savedOn } from "./parts";

interface Props {
  saved: SavedPart;
  site: string;
  onClose: () => void;
  onSaved: (after: SavedPart) => void;
}

/** Whether what is wrong at `place` may have changed with `path`: at it, or within it. */
const touches = (path: string, place: string) =>
  path === "" || place === path || place.startsWith(`${path}.`);

export function PartEditor({ saved, site, onClose, onSaved }: Props) {
  /** The version on the form, as it was read. */
  const [read, setRead] = useState(saved);
  const [value, setValue] = useState(saved.value);
  const [wrong, setWrong] = useState<ReadonlyMap<string, string>>(new Map());
  /** What someone else saved while this was open. */
  const [theirs, setTheirs] = useState<SavedPart | null>(null);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  /** Goes up with each refused save, to put the keyboard on the first thing to fix. */
  const [refusals, setRefusals] = useState(0);
  const confirm = usePrompt();
  const part: Part = saved.part;
  const { name, about, fields } = PARTS[part];
  const changed = JSON.stringify(value) !== JSON.stringify(read.value);

  useEffect(() => {
    body.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [refusals]);
  // The page closed or loaded again: the browser asks before what was typed is lost.
  useEffect(() => {
    if (!changed) return;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => {
      window.removeEventListener("beforeunload", ask);
    };
  }, [changed]);
  // It stands over the form, which may be scrolled far down.
  useEffect(() => {
    notice.current?.focus();
  }, [theirs]);

  const change = (path: string, next: unknown) => {
    setValue((now: unknown) => put(now, path, next));
    setWrong((now) => new Map([...now].filter(([place]) => !touches(path, place))));
  };

  const close = async () => {
    // What is on its way is saved, or comes back with what is wrong.
    if (saving) return;
    const leave =
      !changed ||
      (await confirm({
        title: "Leave without saving?",
        description: `The changes to “${name}” will be lost.`,
        confirmText: "Leave",
        cancelText: "Keep editing",
      }));
    if (leave) onClose();
  };

  const save = async (version: number) => {
    setSaving(true);
    try {
      const after = await call<SavedPart>(`${CONTENT_PATH}/${part}`, send({ value, version }));
      onSaved(after);
      return;
    } catch (error) {
      const { present, missing } = (error as Partial<Refused>).answer ?? {};
      setTheirs(present === undefined ? null : (present as SavedPart));
      if (missing !== undefined) {
        setWrong(new Map((missing as Missing[]).map(({ path, message }) => [path, message])));
        // Saved over the other version once it is fixed: that was already chosen.
        setRead((now) => ({ ...now, version }));
        setRefusals((count) => count + 1);
      } else if (present === undefined) {
        toast.error((error as Error).message);
      }
    }
    setSaving(false);
  };

  return (
    <FocusModal
      open
      onOpenChange={() => {
        void close();
      }}
    >
      <FocusModal.Content>
        <FocusModal.Header>
          <div className="flex w-full items-center justify-between gap-x-4 ps-2">
            <FocusModal.Title asChild>
              <Text size="small" weight="plus">
                {name}
              </Text>
            </FocusModal.Title>
            <div className="flex gap-x-2">
              <Button
                size="small"
                variant="secondary"
                disabled={saving}
                onClick={() => void close()}
              >
                Cancel
              </Button>
              <Button
                size="small"
                isLoading={saving}
                disabled={!changed || sending || theirs !== null}
                onClick={() => void save(read.version)}
              >
                Save
              </Button>
            </div>
          </div>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          <div ref={body} className="mx-auto flex w-full max-w-3xl flex-col gap-y-6 p-6">
            <FocusModal.Description asChild>
              <Text size="small" className="text-ui-fg-subtle">
                {`${about}. The site shows a change within 5 minutes.`}
              </Text>
            </FocusModal.Description>
            {theirs !== null && (
              <div
                ref={notice}
                role="alert"
                tabIndex={-1}
                className="bg-ui-bg-subtle flex flex-col items-start gap-y-3 rounded-lg border p-4 outline-hidden"
              >
                <Text size="small">
                  {`${savedOn(theirs)}, while you had it open. Yours isn't saved yet.`}
                </Text>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={sending || saving}
                    onClick={() => {
                      setRead(theirs);
                      setValue(theirs.value);
                      setWrong(new Map());
                      setTheirs(null);
                    }}
                  >
                    Open the new version
                  </Button>
                  <Button
                    size="small"
                    variant="secondary"
                    isLoading={saving}
                    disabled={sending}
                    onClick={() => void save(theirs.version)}
                  >
                    Save mine over it
                  </Button>
                </div>
              </div>
            )}
            {wrong.size > 0 && (
              <Text role="alert" size="small" className="text-ui-fg-error">
                {wrong.size === 1
                  ? "One thing to fix, marked below."
                  : `${String(wrong.size)} things to fix, marked below.`}
              </Text>
            )}
            {/* Nothing more is typed while it is saved: it would be lost as the window closes. */}
            <fieldset
              role="presentation"
              disabled={saving}
              className="flex min-w-0 flex-col gap-y-6"
            >
              <Fields
                // The switches start again with another version.
                key={read.version}
                fields={fields}
                base=""
                form={{
                  part,
                  site,
                  value,
                  wrong,
                  change,
                  refuse: (path, message) => {
                    setWrong((now) => new Map([...now, [path, message]]));
                  },
                  sending,
                  setSending,
                }}
              />
            </fieldset>
          </div>
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  );
}
