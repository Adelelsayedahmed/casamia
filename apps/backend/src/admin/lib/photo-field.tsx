// The photo field of the category and fabric photo panels (data-model D2, D9): the photo or "No
// photo", Upload or Replace, Remove, and its English and Arabic description. A chosen file is
// shown before it is saved; nothing changes until the panel's Save.
import { Button, Input, Label, Text } from "@medusajs/ui";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { ALT_MAX } from "../../lib/alt-text";
import type { Photo, PhotoChange } from "./photo";

/** What the owner has changed since the photo was last saved or loaded. */
export interface PhotoDraft extends PhotoChange {
  /** The photo as it shows now: a chosen file, nothing after Remove, or the saved photo. */
  shown: string | null;
  choose: (event: ChangeEvent<HTMLInputElement>) => void;
  remove: () => void;
  setAltEn: (text: string) => void;
  setAltAr: (text: string) => void;
  /** Starts again from a saved (or loaded) photo. */
  reset: (photo: Photo | null) => void;
}

export function usePhotoDraft(saved: Photo | null): PhotoDraft {
  const [file, setFile] = useState<File | null>(null);
  const [removed, setRemoved] = useState(false);
  const [altEn, setAltEn] = useState("");
  const [altAr, setAltAr] = useState("");

  // A chosen file's address is let go when it changes.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (preview !== null) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return {
    file,
    removed,
    altEn,
    altAr,
    shown: file ? preview : removed ? null : (saved?.url ?? null),
    choose: (event) => {
      const chosen = (event.target.files as FileList).item(0);
      if (chosen !== null) {
        setFile(chosen);
        setRemoved(false);
      }
    },
    remove: () => {
      setFile(null);
      setRemoved(true);
    },
    setAltEn,
    setAltAr,
    reset: (photo) => {
      setFile(null);
      setRemoved(false);
      setAltEn(photo?.alt_en ?? "");
      setAltAr(photo?.alt_ar ?? "");
    },
  };
}

interface PartProps {
  draft: PhotoDraft;
  /** Starts the field's element ids, so two fields on a page never share one. */
  idPrefix: string;
}

/** Upload, or Replace when there is a photo. */
export function PhotoButton({ draft, idPrefix }: PartProps) {
  return (
    <>
      <Button asChild variant="secondary" size="small">
        <label htmlFor={`${idPrefix}photo`}>
          {draft.shown === null ? "Upload photo" : "Replace photo"}
        </label>
      </Button>
      <input
        id={`${idPrefix}photo`}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={draft.choose}
      />
    </>
  );
}

/** The photo's description in both languages; `textLabel` is what this panel calls it. */
export function PhotoTexts({ draft, idPrefix, textLabel }: PartProps & { textLabel: string }) {
  return (
    <>
      <div className="flex flex-col gap-y-2">
        <Label htmlFor={`${idPrefix}alt-en`} size="small" weight="plus">
          {`${textLabel}, English`}
        </Label>
        <Input
          id={`${idPrefix}alt-en`}
          maxLength={ALT_MAX}
          value={draft.altEn}
          onChange={(event) => {
            draft.setAltEn(event.target.value);
          }}
        />
      </div>
      <div className="flex flex-col gap-y-2">
        <Label htmlFor={`${idPrefix}alt-ar`} size="small" weight="plus">
          {`${textLabel}, Arabic`}
        </Label>
        <Input
          id={`${idPrefix}alt-ar`}
          dir="rtl"
          lang="ar"
          maxLength={ALT_MAX}
          value={draft.altAr}
          onChange={(event) => {
            draft.setAltAr(event.target.value);
          }}
        />
      </div>
    </>
  );
}

interface Props extends PartProps {
  /** The photo's own alt text in the admin, e.g. "The category's photo". */
  photoAlt: string;
  /** What the descriptions are called in this panel, e.g. "Alt text". */
  textLabel: string;
  /** The photo's frame. */
  frame: string;
}

export function PhotoField({ draft, idPrefix, photoAlt, textLabel, frame }: Props) {
  const { shown } = draft;
  return (
    <>
      {shown === null ? (
        <NoPhoto frame={frame} />
      ) : (
        <img src={shown} alt={photoAlt} className={`rounded-md object-cover ${frame}`} />
      )}
      <div className="flex gap-x-2">
        <PhotoButton draft={draft} idPrefix={idPrefix} />
        {shown !== null && (
          <Button variant="secondary" size="small" onClick={draft.remove}>
            Remove
          </Button>
        )}
      </div>
      {shown !== null && <PhotoTexts draft={draft} idPrefix={idPrefix} textLabel={textLabel} />}
    </>
  );
}

/** The place of a photo not chosen yet. */
export function NoPhoto({ frame }: { frame: string }) {
  return (
    <div
      className={`bg-ui-bg-subtle text-ui-fg-muted flex items-center justify-center rounded-md ${frame}`}
    >
      <Text size="small">No photo</Text>
    </div>
  );
}
