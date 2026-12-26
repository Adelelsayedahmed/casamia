// A look's photo in its window (data-model.md D14), cut the way the shop shows it, with its pins.
// A click on the photo, or "Add a pin" for the keyboard, opens a small search at that place; the
// products already in the look come first, so the next chair of a set takes two clicks. A pin is
// dragged, or moved with the arrow keys (finer with Shift), and removed with Delete or from the
// small panel a click on it opens. Thin lines join the pins of one product, as in the shop.
import { Button, Input, Text } from "@medusajs/ui";
import {
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import type { LookProduct, Pin } from "./looks";

interface Place {
  x: number;
  y: number;
}

export const MOVES: Record<string, Place> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
/** How far an arrow key moves a pin, in thousandths: 1% of the photo, a tenth of that with Shift. */
const STEP = 10;

const inside = (value: number) => Math.min(1000, Math.max(0, Math.round(value)));
const at = ({ x, y }: Place) => ({ left: `${String(x / 10)}%`, top: `${String(y / 10)}%` });

/** Where a pointer is on the photo. */
export function placeOf(frame: HTMLElement, pointer: { clientX: number; clientY: number }): Place {
  const { left, top, width, height } = frame.getBoundingClientRect();
  return {
    x: inside(((pointer.clientX - left) / width) * 1000),
    y: inside(((pointer.clientY - top) / height) * 1000),
  };
}

interface Props {
  src: string;
  pins: Pin[];
  /** Every product of the shop, in the Shop order. */
  products: LookProduct[];
  onChange: (pins: Pin[]) => void;
  /** The buttons beside "Add a pin". */
  children: ReactNode;
}

export function LookPhoto({ src, pins, products, onChange, children }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  /** Where the next pin goes, while its product is picked. */
  const [placing, setPlacing] = useState<Place | null>(null);
  /** The pin whose small panel is open. */
  const [opened, setOpened] = useState<number | null>(null);
  /** The pin to put the keyboard on, once it is drawn. */
  const [focus, setFocus] = useState<number | null>(null);
  const dragged = useRef(false);
  // Every pin's product is among them: the backend drops the pins of a deleted one.
  const titles = new Map(products.map(({ id, title }) => [id, title]));
  const titleOf = (pin: Pin) => titles.get(pin.product_id) as string;
  const ids = [...new Set(pins.map((pin) => pin.product_id))];

  useEffect(() => {
    if (focus === null) return;
    const pin = (frame.current as HTMLElement).querySelector(`[data-pin="${String(focus)}"]`);
    (pin as HTMLElement).focus();
    setFocus(null);
  }, [focus]);

  const move = (index: number, place: Place) => {
    onChange(pins.map((pin, i) => (i === index ? { ...pin, ...place } : pin)));
  };
  const remove = (index: number) => {
    onChange(pins.filter((_, i) => i !== index));
    setOpened(null);
  };

  const drag = (event: ReactPointerEvent, index: number) => {
    dragged.current = false;
    const from = { x: event.clientX, y: event.clientY };
    const follow = (pointer: PointerEvent) => {
      // A hand is never quite still: under 4 px it is a click.
      const far = Math.hypot(pointer.clientX - from.x, pointer.clientY - from.y);
      if (!dragged.current && far < 4) return;
      dragged.current = true;
      setOpened(null);
      move(index, placeOf(frame.current as HTMLElement, pointer));
    };
    const letGo = () => {
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", letGo);
      window.removeEventListener("pointercancel", letGo);
    };
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", letGo);
    window.addEventListener("pointercancel", letGo);
  };

  const byKeyboard = (event: KeyboardEvent, index: number, pin: Pin) => {
    const step = MOVES[event.key];
    if (step !== undefined) {
      event.preventDefault(); // the window does not scroll
      const by = event.shiftKey ? STEP / 10 : STEP;
      move(index, { x: inside(pin.x + step.x * by), y: inside(pin.y + step.y * by) });
    } else if (event.key === "Delete" || event.key === "Backspace") {
      remove(index);
    }
  };

  return (
    <div className="flex flex-col gap-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text size="small" className="text-ui-fg-subtle">
          Click the photo where a piece stands. Drag a pin to move it.
        </Text>
        <div className="flex gap-2">
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              setOpened(null);
              setPlacing({ x: 500, y: 500 });
            }}
          >
            Add a pin
          </Button>
          {children}
        </div>
      </div>
      <div
        ref={frame}
        data-testid="look-photo"
        className="relative cursor-crosshair select-none"
        onClick={(event) => {
          setOpened(null);
          setPlacing(placeOf(event.currentTarget, event));
        }}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          className="aspect-video w-full rounded-md object-cover"
        />
        <svg
          viewBox="0 0 1600 900"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {ids.flatMap((id) => {
            const [first, ...others] = pins.filter((pin) => pin.product_id === id) as [
              Pin,
              ...Pin[],
            ];
            return others.map((pin) => (
              <path
                key={`${id}-${String(pin.x)}-${String(pin.y)}`}
                d={`M${String(first.x * 1.6)} ${String(first.y * 0.9)}L${String(pin.x * 1.6)} ${String(pin.y * 0.9)}`}
                stroke="white"
                strokeWidth="2"
                opacity="0.85"
              />
            ));
          })}
        </svg>
        {pins.map((pin, index) => {
          const same = pins.filter((other) => other.product_id === pin.product_id);
          const title = titleOf(pin);
          return (
            <button
              key={index}
              type="button"
              data-pin={index}
              aria-label={`${title}, pin ${String(same.indexOf(pin) + 1)} of ${String(same.length)}`}
              title={title}
              style={at(pin)}
              className="shadow-elevation-flyout bg-ui-bg-base focus-visible:shadow-borders-focus absolute grid size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full"
              onPointerDown={(event) => {
                drag(event, index);
              }}
              onClick={(event) => {
                event.stopPropagation(); // not a click on the photo
                setPlacing(null);
                if (!dragged.current) setOpened(opened === index ? null : index);
              }}
              onKeyDown={(event) => {
                byKeyboard(event, index, pin);
              }}
            >
              <span className="bg-ui-fg-base size-2 rounded-full" />
            </button>
          );
        })}
        {opened !== null && (
          <Beside place={pins[opened] as Pin}>
            <Text size="small" weight="plus" className="mb-2">
              {titleOf(pins[opened] as Pin)}
            </Text>
            <Button
              size="small"
              variant="secondary"
              onClick={() => {
                remove(opened);
              }}
            >
              Remove pin
            </Button>
          </Beside>
        )}
        {placing !== null && (
          <>
            <span
              style={at(placing)}
              className="bg-ui-bg-interactive pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-blue-500/30"
            />
            <Beside place={placing}>
              <ProductPicker
                products={products}
                here={ids}
                onPick={(product_id) => {
                  onChange([...pins, { ...placing, product_id }]);
                  setPlacing(null);
                  setFocus(pins.length);
                }}
                onClose={() => {
                  setPlacing(null);
                }}
              />
            </Beside>
          </>
        )}
      </div>
    </div>
  );
}

/** A small panel beside a place, on the side of the photo with more room. */
function Beside({ place: { x, y }, children }: { place: Place; children: ReactNode }) {
  const side =
    x < 500
      ? { left: `calc(${String(x / 10)}% + 24px)` }
      : { right: `calc(${String(100 - x / 10)}% + 24px)` };
  const height = y < 500 ? { top: `${String(y / 10)}%` } : { bottom: `${String(100 - y / 10)}%` };
  return (
    <div
      style={{ ...side, ...height }}
      className="bg-ui-bg-base shadow-elevation-flyout absolute z-10 w-72 cursor-default rounded-lg p-2.5"
      onClick={(event) => {
        event.stopPropagation(); // not a click on the photo
      }}
    >
      {children}
    </div>
  );
}

interface PickerProps {
  products: LookProduct[];
  /** The products already in the look, first pinned first. */
  here: string[];
  onPick: (productId: string) => void;
  onClose: () => void;
}

function ProductPicker({ products, here, onPick, onClose }: PickerProps) {
  const [typed, setTyped] = useState("");
  const found = products.filter(({ title }) =>
    title.toLowerCase().includes(typed.trim().toLowerCase()),
  );
  const already = here.flatMap((id) => found.filter((product) => product.id === id));
  const others = found.filter((product) => !here.includes(product.id));
  const [first] = [...already, ...others];
  const groups = [
    { title: "Already in this look", list: already },
    { title: already.length > 0 ? "All products" : "", list: others },
  ];
  return (
    <div
      role="group"
      aria-label="Pick a product"
      data-own-escape // Escape closes this, not the window (look-editor.tsx)
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <Input
        type="search"
        size="small"
        autoFocus
        aria-label="Search your products"
        placeholder="Search your products"
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && first !== undefined) onPick(first.id);
        }}
      />
      <div className="mt-1 max-h-60 overflow-y-auto">
        {found.length === 0 && (
          <Text size="small" className="text-ui-fg-subtle px-1.5 py-2">
            No product matches.
          </Text>
        )}
        {groups
          .filter(({ list }) => list.length > 0)
          .map(({ title, list }) => (
            <div key={title}>
              {title !== "" && (
                <Text size="xsmall" className="text-ui-fg-muted px-1.5 pt-2 pb-1">
                  {title}
                </Text>
              )}
              {list.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => {
                    onPick(product.id);
                  }}
                  className="hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover flex w-full items-center gap-2.5 rounded-md p-1.5 text-start"
                >
                  <ProductTile product={product} className="size-9" />
                  <span className="txt-compact-small">
                    {product.title}
                    {product.status !== "published" && (
                      <span className="text-ui-fg-muted block">Not published</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          ))}
      </div>
    </div>
  );
}

/** A product's small photo, or a plain tile without one. */
export function ProductTile({ product, className }: { product: LookProduct; className: string }) {
  return product.thumbnail === null ? (
    <span className={`bg-ui-bg-component shrink-0 rounded ${className}`} />
  ) : (
    <img
      src={product.thumbnail}
      alt=""
      loading="lazy"
      className={`shrink-0 rounded object-cover ${className}`}
    />
  );
}
