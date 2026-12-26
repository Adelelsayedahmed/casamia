// A photo of the homepage's content (feature 005, FR-029): the photo itself, its point of focus,
// dragged, put where the photo is clicked, or moved with the arrow keys, how it is cut on a computer and on a phone, and its
// description in both languages. A chosen file is sent at once, so a photo that is too small or too
// heavy is said there and then; it shows on the site once the part is saved.
import { type Image, type PhotoPart, photoSizes } from "@casamia/site-content";
import { Button, Hint, Text } from "@medusajs/ui";
import { type KeyboardEvent, type PointerEvent as ReactPointerEvent, useRef } from "react";
import { MOVES, placeOf } from "../look-photo";
import { NoPhoto } from "../photo-field";
import { call } from "../request";
import { described, type Form, idOf, WordsField, Wrong } from "./fields";
import { at, CONTENT_PATH, place } from "./parts";

/** How each place cuts its photo, about: its width against its height. */
const FRAMES: Record<PhotoPart, { on: string; ratio: string }[]> = {
  hero: [
    { on: "On a computer", ratio: "16 / 9" },
    { on: "On a phone", ratio: "9 / 16" },
  ],
  sale: [
    { on: "On a computer", ratio: "16 / 9" },
    { on: "On a phone", ratio: "9 / 16" },
  ],
  made_to_measure: [
    { on: "On a computer", ratio: "16 / 9" },
    { on: "On a phone", ratio: "5 / 8" },
  ],
  designer: [{ on: "On the site", ratio: "4 / 5" }],
  showroom: [
    { on: "On a computer", ratio: "16 / 9" },
    { on: "On a phone", ratio: "1 / 1" },
  ],
};

/** The point of focus in percent, across then down: the middle until it is moved. */
const pointOf = (focus: string | undefined) => {
  const [x = 50, y = 50] = (focus ?? "").match(/\d+/g)?.map(Number) ?? [];
  return { x, y };
};
const inside = (percent: number) => Math.min(100, Math.max(0, Math.round(percent)));

export function PhotoField({ form, path }: { form: Form; path: string }) {
  const image = at(form.value, path) as Image;
  const part = form.part as PhotoPart;
  const frame = useRef<HTMLDivElement>(null);
  const id = idOf(path);
  const src = image.src.startsWith("/") ? `${form.site}${image.src}` : image.src;
  const { x, y } = pointOf(image.focus);
  const least = photoSizes[part];
  const size = `At least ${String(least.width)} × ${String(least.height)}, 10 MB at most: JPEG, PNG or WebP.`;

  const send = async (file: File) => {
    form.setSending(true);
    try {
      const { url } = await call<{ url: string }>(`${CONTENT_PATH}/photos?part=${part}`, {
        method: "POST",
        headers: { "content-type": "application/octet-stream" },
        body: file,
      });
      form.change(place(path, "src"), url);
      form.change(place(path, "focus"), undefined);
    } catch (error) {
      form.refuse(place(path, "src"), (error as Error).message);
    }
    form.setSending(false);
  };

  const point = (to: { x: number; y: number }) => {
    form.change(place(path, "focus"), `${String(inside(to.x))}% ${String(inside(to.y))}%`);
  };
  const follow = (pointer: { clientX: number; clientY: number }) => {
    const spot = placeOf(frame.current as HTMLElement, pointer);
    point({ x: spot.x / 10, y: spot.y / 10 });
  };
  const drag = (event: ReactPointerEvent) => {
    event.preventDefault(); // the photo itself is not dragged
    const letGo = () => {
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", letGo);
      window.removeEventListener("pointercancel", letGo);
    };
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", letGo);
    window.addEventListener("pointercancel", letGo);
  };
  const byKeyboard = (event: KeyboardEvent) => {
    const step = MOVES[event.key];
    if (step === undefined) return;
    event.preventDefault(); // the window does not scroll
    const by = event.shiftKey ? 1 : 5;
    point({ x: x + step.x * by, y: y + step.y * by });
  };

  return (
    <div className="flex flex-col gap-y-3">
      {image.src === "" ? (
        <NoPhoto frame="aspect-video w-full border border-dashed" />
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex flex-col gap-y-1.5">
            <div
              ref={frame}
              data-testid={`${id}-frame`}
              className="relative w-fit cursor-crosshair select-none"
              onClick={follow}
            >
              <img src={src} alt="" draggable={false} className="max-h-64 max-w-full rounded-md" />
              <button
                type="button"
                aria-label={`Point of focus: ${String(x)}% across, ${String(y)}% down`}
                aria-describedby={`${id}-focus-hint`}
                style={{ left: `${String(x)}%`, top: `${String(y)}%` }}
                className="shadow-elevation-flyout bg-ui-bg-base focus-visible:shadow-borders-focus absolute grid size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full"
                onPointerDown={drag}
                onClick={(event) => {
                  event.stopPropagation(); // not a click on the photo
                }}
                onKeyDown={byKeyboard}
              >
                <span className="bg-ui-fg-base size-2 rounded-full" />
              </button>
            </div>
            <Hint id={`${id}-focus-hint`}>
              Put the dot on what must stay in view: drag it, click the photo, or use the arrow
              keys.
            </Hint>
          </div>
          {FRAMES[part].map(({ on, ratio }) => (
            <figure key={on} className="flex flex-col gap-y-1.5">
              <img
                src={src}
                alt=""
                style={{ aspectRatio: ratio, objectPosition: `${String(x)}% ${String(y)}%` }}
                className="h-40 rounded-md object-cover"
              />
              <figcaption>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  {on}
                </Text>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          asChild
          size="small"
          variant="secondary"
          className="has-[:focus-visible]:shadow-borders-focus"
        >
          <label>
            {form.sending ? "Sending…" : image.src === "" ? "Choose a photo" : "Replace the photo"}
            <input
              id={`${id}-file`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={form.sending}
              {...described(form, place(path, "src"), `${id}-size`)}
              onChange={(event) => {
                const file = event.target.files?.item(0);
                // The same file chosen again is a change too.
                event.target.value = "";
                if (file) void send(file);
              }}
            />
          </label>
        </Button>
        <Hint id={`${id}-size`}>{size}</Hint>
      </div>
      <Wrong form={form} path={place(path, "src")} />
      <WordsField
        form={form}
        path={place(path, "alt")}
        label="Description of the photo"
        hint="Read aloud to people who can't see the photo."
      />
    </div>
  );
}
