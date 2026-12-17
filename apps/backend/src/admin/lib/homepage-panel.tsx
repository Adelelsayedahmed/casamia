// The "Photo and homepage" panel on a category's and on a collection's page: the photo with its
// English and Arabic alt text, and the homepage section it appears in (data-model.md D2, D3). A
// collection also has its place in the order and whether it is hidden (feature 002 D12), which a
// category has in Medusa's own pages. Nothing changes until Save.
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Text,
  toast,
} from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { type Photo, type PhotoOwner, savePhoto } from "./photo";
import { PhotoField, usePhotoDraft } from "./photo-field";
import { call, send } from "./request";

export interface Section {
  value: string;
  /** What the owner sees. */
  label: string;
  /** When it shows there, if that needs saying. */
  hint?: string;
}

/** "none" is stored as "" (not on the homepage). */
const NONE: Section = { value: "none", label: "None (not on the homepage)" };

interface Props {
  id: string;
  kind: "category" | "collection";
  owner: PhotoOwner;
  /** The record's admin route, e.g. "/admin/collections". */
  route: string;
  /** The record's name in the route's answer, e.g. "collection". */
  record: string;
  /** Where Medusa's own pages keep what they read of it (its dashboard's query key). */
  queryKey: string;
  sections: readonly Section[];
  /** The message after a save. */
  saved: string;
}

type Metadata = Record<string, unknown>;

interface Saved {
  photo: Photo | null;
  metadata: Metadata;
}

/** The settings kept in the record's metadata, as the panel edits them. */
interface Settings {
  section: string;
  /** The place in the order, in digits; empty for "at the end". */
  place: string;
  hidden: boolean;
}

const FIELDS = [
  "id,metadata,category_image.id,category_image.url,category_image.file_id",
  "category_image.alt_en,category_image.alt_ar",
].join(",");

export function HomepagePanel({ id, kind, owner, route, record, queryKey, ...texts }: Props) {
  const sections = [NONE, ...texts.sections];
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [failed, setFailed] = useState(false);
  const draft = usePhotoDraft(saved?.photo ?? null);
  const [settings, setSettings] = useState<Settings>({ section: "none", place: "", hidden: false });
  const [saving, setSaving] = useState(false);

  async function load(): Promise<Saved> {
    const answer = await call<
      Record<string, { metadata: Metadata | null; category_image?: Photo | null }>
    >(`${route}/${id}?fields=${FIELDS}`);
    const found = answer[record];
    return { photo: found?.category_image ?? null, metadata: found?.metadata ?? {} };
  }

  const settingsOf = ({ home_section, rank, hidden }: Metadata): Settings => ({
    section: sections.find((s) => s.value === home_section)?.value ?? NONE.value,
    place: typeof rank === "number" ? String(rank) : "",
    hidden: hidden === true,
  });

  const show = (next: Saved) => {
    setSaved(next);
    draft.reset(next.photo);
    setSettings(settingsOf(next.metadata));
  };

  useEffect(() => {
    void load().then(show, () => {
      setFailed(true);
    });
  }, [id]);

  if (saved === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The photo could not be loaded. Reload the page to try again."
            : "Loading the photo…"}
        </Text>
      </Container>
    );
  }

  /** What the owner changed, as the metadata keeps it. */
  const changes = (): Metadata => {
    const before = settingsOf(saved.metadata);
    const { section, place, hidden } = settings;
    return {
      ...(section !== before.section && { home_section: section === NONE.value ? "" : section }),
      ...(place !== before.place && { rank: place === "" ? "" : Number(place) }),
      ...(hidden !== before.hidden && { hidden }),
    };
  };

  const save = async () => {
    setSaving(true);
    try {
      await savePhoto(owner, saved.photo, draft);
      const changed = changes();
      if (Object.keys(changed).length > 0) {
        // Medusa replaces the whole metadata on save, so the changes go onto the metadata stored
        // now: it may have changed in Medusa's own Metadata form since the panel opened, and those
        // changes must stay.
        const { metadata: stored } = await load();
        await call(`${route}/${id}`, send({ metadata: { ...stored, ...changed } }));
      }
      show(await load());
      toast.success(texts.saved);
    } catch {
      toast.error("Not saved. Check the connection and try again.");
    } finally {
      setSaving(false);
      // Medusa's own cards on this page (Metadata among them) read the record again, so they show
      // what was saved and its Metadata form does not write back an old section.
      void queryClient.invalidateQueries({ queryKey: [queryKey] });
    }
  };

  const hint = sections.find((s) => s.value === settings.section)?.hint;
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Photo and homepage</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          {`How this ${kind} shows on the storefront.`}
        </Text>
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        <PhotoField
          draft={draft}
          idPrefix={`${id}-`}
          photoAlt={`The ${kind}'s photo`}
          textLabel="Alt text"
          frame="aspect-[4/3] w-full max-w-[420px]"
        />
        <Field id={`section-${id}`} label="Homepage section" hint={hint}>
          <Select
            value={settings.section}
            onValueChange={(section) => {
              setSettings({ ...settings, section });
            }}
          >
            <Select.Trigger id={`section-${id}`}>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {sections.map((s) => (
                <Select.Item key={s.value} value={s.value}>
                  {s.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </Field>
        {kind === "collection" && (
          <>
            <Field
              id={`place-${id}`}
              label="Place in the order"
              hint="Lower numbers come first. Left empty: at the end, by name."
            >
              <Input
                id={`place-${id}`}
                inputMode="numeric"
                autoComplete="off"
                value={settings.place}
                onChange={(event) => {
                  const place = event.target.value.replace(/\D/g, "").slice(0, 4);
                  setSettings({ ...settings, place });
                }}
              />
            </Field>
            <div className="flex items-center gap-x-2">
              <Switch
                id={`hidden-${id}`}
                checked={settings.hidden}
                onCheckedChange={(hidden) => {
                  setSettings({ ...settings, hidden });
                }}
              />
              <Label htmlFor={`hidden-${id}`} size="small" weight="plus">
                Hidden from the shop
              </Label>
            </div>
          </>
        )}
      </div>
      <div className="flex justify-end px-6 py-4">
        <Button size="small" isLoading={saving} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Container>
  );
}

interface FieldProps {
  id: string;
  label: string;
  hint: string | undefined;
  children: ReactNode;
}

function Field({ id, label, hint, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-y-2">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      {children}
      {hint !== undefined && (
        <Text size="small" className="text-ui-fg-subtle">
          {hint}
        </Text>
      )}
    </div>
  );
}
