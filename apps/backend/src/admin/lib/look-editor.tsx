// A look's window (option A, a full window, Adel, 17 Dec 2026; data-model.md D14): its photo on one
// side, with a pin on each piece, and on the other its names, its room, the pieces it shows, the
// photo's descriptions and whether it is hidden. Nothing changes until Save, which sends everything
// at once; closing the window asks first when something would be lost.
import {
  Button,
  FocusModal,
  Input,
  Label,
  Select,
  Switch,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { useEffect, useState } from "react";
import { LookPhoto, ProductTile } from "./look-photo";
import { type Look, type LookProduct, LOOKS_PATH, type Pin, some } from "./looks";
import { savePhoto } from "./photo";
import { NoPhoto, PhotoButton, PhotoTexts, usePhotoDraft } from "./photo-field";
import { call, send } from "./request";

/** "none" is stored as null: the look belongs to no room. */
const NO_ROOM = "none";

interface Shop {
  products: LookProduct[];
  rooms: { id: string; name: string }[];
}

/** What a pin can stand on and where a look can belong: the products in the Shop order, the rooms. */
async function readShop(): Promise<Shop> {
  const [{ products }, { product_categories: rooms }] = await Promise.all([
    call<{ products: LookProduct[] }>("/admin/shop-order"),
    call<{ product_categories: Shop["rooms"] }>(
      "/admin/product-categories?fields=id,name&limit=500",
    ),
  ]);
  return { products, rooms: rooms.sort((a, b) => a.name.localeCompare(b.name)) };
}

const fieldsOf = (look: Look | null) => ({
  name: look?.name ?? "",
  name_ar: look?.name_ar ?? "",
  category_id: look?.category?.id ?? null,
  hidden: look?.hidden ?? false,
  pins: look?.pins ?? [],
});

interface Props {
  /** Null for a new look. */
  look: Look | null;
  onClose: () => void;
  onSaved: (name: string) => Promise<void>;
}

export function LookEditor({ look, onClose, onSaved }: Props) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [failed, setFailed] = useState(false);
  const [fields, setFields] = useState(() => fieldsOf(look));
  const photo = usePhotoDraft(look?.photo ?? null);
  /** The look in the backend: a new one's id, once it is saved, so Save never makes it twice. */
  const [id, setId] = useState(look?.id ?? null);
  const [saving, setSaving] = useState(false);
  const confirm = usePrompt();

  useEffect(() => {
    photo.reset(look?.photo ?? null);
    readShop().then(setShop, () => {
      setFailed(true);
    });
  }, []);

  const change = (changes: Partial<typeof fields>) => {
    setFields((now) => ({ ...now, ...changes }));
  };
  const changed =
    JSON.stringify(fields) !== JSON.stringify(fieldsOf(look)) ||
    photo.file !== null ||
    photo.altEn !== (look?.photo?.alt_en ?? "") ||
    photo.altAr !== (look?.photo?.alt_ar ?? "");

  const close = async () => {
    const leave =
      !changed ||
      (await confirm({
        title: "Leave without saving?",
        description: "The changes to this look will be lost.",
        confirmText: "Leave",
        cancelText: "Keep editing",
      }));
    if (leave) onClose();
  };

  const save = async () => {
    setSaving(true);
    try {
      const path = id === null ? LOOKS_PATH : `${LOOKS_PATH}/${id}`;
      const saved = await call<{ look: Look }>(path, send(fields));
      setId(saved.look.id);
      await savePhoto({ look_id: saved.look.id }, look?.photo ?? null, photo);
      await onSaved(saved.look.name);
    } catch (error) {
      toast.error((error as Error).message);
      setSaving(false);
    }
  };

  return (
    <FocusModal
      open
      onOpenChange={() => {
        void close();
      }}
    >
      <FocusModal.Content
        aria-describedby={undefined}
        onEscapeKeyDown={(event) => {
          if ((event.target as Element).closest("[data-own-escape]")) event.preventDefault();
        }}
      >
        <FocusModal.Header>
          <div className="flex w-full items-center justify-between gap-x-4 ps-2">
            <FocusModal.Title asChild>
              <Text size="small" weight="plus">
                {look === null ? "Add a look" : look.name}
              </Text>
            </FocusModal.Title>
            <div className="flex gap-x-2">
              <Button size="small" variant="secondary" onClick={() => void close()}>
                Cancel
              </Button>
              <Button
                size="small"
                isLoading={saving}
                disabled={fields.name.trim() === "" || shop === null}
                onClick={() => void save()}
              >
                Save
              </Button>
            </div>
          </div>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          {shop === null ? (
            <Text size="small" className="text-ui-fg-subtle p-6">
              {failed
                ? "The products could not be loaded. Close this window to try again."
                : "Loading the products…"}
            </Text>
          ) : (
            <div className="grid min-h-full xl:grid-cols-[minmax(0,1fr)_400px]">
              <div className="bg-ui-bg-subtle p-6">
                {photo.shown === null ? (
                  <div className="flex flex-col items-start gap-y-3">
                    <PhotoButton draft={photo} idPrefix="look-" />
                    <Text size="small" className="text-ui-fg-subtle">
                      A room photo, wider than it is tall. The shop shows every look 16:9, cut from
                      the middle.
                    </Text>
                    <NoPhoto frame="aspect-video w-full border border-dashed" />
                  </div>
                ) : (
                  <LookPhoto
                    src={photo.shown}
                    pins={fields.pins}
                    products={shop.products}
                    onChange={(pins) => {
                      change({ pins });
                    }}
                  >
                    <PhotoButton draft={photo} idPrefix="look-" />
                  </LookPhoto>
                )}
              </div>
              <div className="flex flex-col gap-y-5 border-s p-6">
                <div className="grid grid-cols-2 gap-x-3">
                  <TextField
                    id="look-name"
                    label="Name, English"
                    value={fields.name}
                    onChange={(name) => {
                      change({ name });
                    }}
                  />
                  <TextField
                    id="look-name-ar"
                    label="Name, Arabic"
                    arabic
                    value={fields.name_ar}
                    onChange={(name_ar) => {
                      change({ name_ar });
                    }}
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="look-room" size="small" weight="plus">
                    Room
                  </Label>
                  <Select
                    value={fields.category_id ?? NO_ROOM}
                    onValueChange={(room) => {
                      change({ category_id: room === NO_ROOM ? null : room });
                    }}
                  >
                    <Select.Trigger id="look-room">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      {[{ id: NO_ROOM, name: "None" }, ...shop.rooms].map((room) => (
                        <Select.Item key={room.id} value={room.id}>
                          {room.name}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>
                <Pieces
                  pins={fields.pins}
                  products={shop.products}
                  onRemove={(productId) => {
                    change({ pins: fields.pins.filter((pin) => pin.product_id !== productId) });
                  }}
                />
                {photo.shown !== null && (
                  <PhotoTexts draft={photo} idPrefix="look-" textLabel="Alt text" />
                )}
                <div className="flex items-center gap-x-2">
                  <Switch
                    id="look-hidden"
                    checked={fields.hidden}
                    onCheckedChange={(hidden) => {
                      change({ hidden });
                    }}
                  />
                  <Label htmlFor="look-hidden" size="small" weight="plus">
                    Hidden from the shop
                  </Label>
                </div>
              </div>
            </div>
          )}
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  arabic?: boolean;
  value: string;
  onChange: (value: string) => void;
}

function TextField({ id, label, arabic = false, value, onChange }: TextFieldProps) {
  return (
    <div className="flex flex-col gap-y-2">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      <Input
        id={id}
        maxLength={80}
        {...(arabic && { dir: "rtl", lang: "ar" })}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}

interface PiecesProps {
  pins: Pin[];
  products: LookProduct[];
  onRemove: (productId: string) => void;
}

/** The pieces in the look, each once, with how many pins it has. */
function Pieces({ pins, products, onRemove }: PiecesProps) {
  const ids = [...new Set(pins.map((pin) => pin.product_id))];
  const pieces = ids.flatMap((id) => products.filter((product) => product.id === id));
  return (
    <div className="flex flex-col gap-y-1">
      <Text size="small" weight="plus">
        Pieces in this look
      </Text>
      {pieces.length === 0 && (
        <Text size="small" className="text-ui-fg-subtle">
          None yet. The shop shows a look once it has a pin.
        </Text>
      )}
      <div className="divide-y">
        {pieces.map((product) => (
          <div key={product.id} className="flex items-center gap-x-3 py-2.5">
            <ProductTile product={product} className="size-11" />
            <div className="min-w-0 grow">
              <Text size="small" weight="plus">
                {product.title}
              </Text>
              <Text size="small" className="text-ui-fg-subtle">
                {some(pins.filter((pin) => pin.product_id === product.id).length, "pin")}
                {product.status !== "published" && ", not published"}
              </Text>
            </div>
            <Button
              size="small"
              variant="secondary"
              aria-label={`Remove ${product.title}`}
              onClick={() => {
                onRemove(product.id);
              }}
            >
              Remove
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
