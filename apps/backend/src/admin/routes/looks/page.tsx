// The "Looks" page (data-model.md D14; Adel, 17 Dec 2026, option A): the room photos of "Shop the
// look", each with its pieces and whether the shop shows it, in the shop's order. The owner drags a
// row, or uses Move up and Move down in its menu; the new order is saved at once. The first shown
// look is the photo of the homepage's banner. Add a look and Edit open a full window
// (../../lib/look-editor.tsx).
import { defineRouteConfig } from "@medusajs/admin-sdk";
import {
  Button,
  Container,
  DropdownMenu,
  Heading,
  IconButton,
  StatusBadge,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { useEffect, useState } from "react";
import { LookEditor } from "../../lib/look-editor";
import { type Look, LOOKS_PATH, some } from "../../lib/looks";
import { call, send } from "../../lib/request";
import { moved } from "../shop-order/page";

/** Whether the shop shows a look, and if not, why. */
const statusOf = (look: Look) => {
  if (look.hidden) return { label: "Hidden", color: "grey" } as const;
  if (look.photo === null) return { label: "Needs a photo", color: "orange" } as const;
  if (look.pins.length === 0) return { label: "Needs a pin", color: "orange" } as const;
  return { label: "Shown", color: "green" } as const;
};

const LooksPage = () => {
  const [looks, setLooks] = useState<Look[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** The look in the window: null for a new one, undefined while it is closed. */
  const [edited, setEdited] = useState<Look | null | undefined>(undefined);
  const [dragged, setDragged] = useState<number | null>(null);
  const confirm = usePrompt();

  const load = async () => {
    setLooks((await call<{ looks: Look[] }>(LOOKS_PATH)).looks);
  };
  useEffect(() => {
    load().catch(() => {
      setFailed(true);
    });
  }, []);

  if (looks === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The looks could not be loaded. Reload the page to try again."
            : "Loading the looks…"}
        </Text>
      </Container>
    );
  }

  /** Shows the new order at once, and goes back to the old one if it cannot be saved. */
  const move = async (from: number, to: number) => {
    const next = moved(looks, from, to);
    setLooks(next);
    try {
      await call("/admin/look-order", send({ look_ids: next.map((look) => look.id) }));
    } catch (error) {
      setLooks(looks);
      toast.error((error as Error).message);
    }
  };

  const remove = async (look: Look) => {
    const sure = await confirm({
      title: `Delete ${look.name}?`,
      description: "Its photo and pins are deleted with it. This cannot be undone.",
      confirmText: "Delete",
      cancelText: "Cancel",
    });
    if (!sure) return;
    try {
      await call(`${LOOKS_PATH}/${look.id}`, { method: "DELETE" });
      await load();
      toast.success(`${look.name} deleted`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Looks</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Room photos with a pin on each piece. The first one shown is the photo on the homepage.
            Drag to reorder.
          </Text>
        </div>
        <Button
          size="small"
          onClick={() => {
            setEdited(null);
          }}
        >
          Add a look
        </Button>
      </div>
      {looks.length === 0 ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          No looks yet.
        </Text>
      ) : (
        <ul aria-label="Looks" className="divide-y">
          {looks.map((look, index) => {
            const status = statusOf(look);
            const counts = `${some(look.products.length, "piece")}, ${some(look.pins.length, "pin")}`;
            return (
              <li
                key={look.id}
                draggable
                data-dragging={dragged === index ? "" : undefined}
                className="flex cursor-grab items-center gap-x-5 px-6 py-3 data-[dragging]:opacity-50"
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  setDragged(index);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragged !== null && dragged !== index) void move(dragged, index);
                  setDragged(null);
                }}
                onDragEnd={() => {
                  setDragged(null);
                }}
              >
                <span aria-hidden="true" className="text-ui-fg-muted">
                  ⠿
                </span>
                {look.photo === null ? (
                  <span className="bg-ui-bg-component text-ui-fg-muted txt-compact-small grid aspect-video w-32 shrink-0 place-items-center rounded">
                    No photo
                  </span>
                ) : (
                  <img
                    src={look.photo.url}
                    alt=""
                    draggable={false}
                    className="aspect-video w-32 shrink-0 rounded object-cover"
                  />
                )}
                <Text size="small" weight="plus" className="min-w-0 grow">
                  {look.name}
                </Text>
                <Text size="small" className="text-ui-fg-subtle w-36 shrink-0">
                  {counts}
                </Text>
                <span className="w-32 shrink-0">
                  <StatusBadge color={status.color}>{status.label}</StatusBadge>
                </span>
                <DropdownMenu>
                  <DropdownMenu.Trigger asChild>
                    <IconButton
                      size="small"
                      variant="transparent"
                      aria-label={`Edit or delete ${look.name}`}
                    >
                      ⋯
                    </IconButton>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Content align="end">
                    <DropdownMenu.Item
                      onClick={() => {
                        setEdited(look);
                      }}
                    >
                      Edit
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      disabled={index === 0}
                      onClick={() => void move(index, index - 1)}
                    >
                      Move up
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      disabled={index === looks.length - 1}
                      onClick={() => void move(index, index + 1)}
                    >
                      Move down
                    </DropdownMenu.Item>
                    <DropdownMenu.Item onClick={() => void remove(look)}>Delete</DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}
      {edited !== undefined && (
        <LookEditor
          look={edited}
          onClose={() => {
            setEdited(undefined);
          }}
          onSaved={async (name) => {
            await load();
            setEdited(undefined);
            toast.success(`${name} saved`);
          }}
        />
      )}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Looks",
  rank: 15,
  permissions: ["casamia_shop:read"],
});

export default LooksPage;
