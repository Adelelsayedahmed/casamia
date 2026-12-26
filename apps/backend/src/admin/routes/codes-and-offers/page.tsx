// The "Codes and offers" page (feature 003, FR-029 to FR-032, FR-046 to FR-048; Adel, 23 Dec 2026,
// pick A): coupon codes, then free-delivery offers, as two lists on one page, each with its own
// Create. A row's menu edits, ends or deletes it; the forms open in a side panel, and a refusal is
// shown with the backend's own message.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import {
  Button,
  Checkbox,
  Container,
  Drawer,
  DropdownMenu,
  Heading,
  IconButton,
  Input,
  Label,
  RadioGroup,
  StatusBadge,
  Table,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { type ReactNode, type SyntheticEvent, useEffect, useState } from "react";
import {
  type CodeDraft,
  codeBody,
  codeDraftOf,
  type CodeRow,
  CODES_PATH,
  conditionsText,
  datesText,
  endsText,
  minimumText,
  type Named,
  type OfferDraft,
  offerBody,
  offerDraftOf,
  type OfferRow,
  OFFERS_PATH,
  ordersText,
  STATUS,
  takesOff,
  toggled,
  usesText,
} from "../../lib/codes-and-offers";
import { call, send } from "../../lib/request";

interface Names {
  categories: Named[];
  collections: Named[];
  governorates: Named[];
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-y-2">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      {children}
      {hint !== undefined && (
        <Text id={`${id}-hint`} size="xsmall" className="text-ui-fg-subtle">
          {hint}
        </Text>
      )}
    </div>
  );
}

/** Ticks for a list of categories, collections or governorates. */
function Ticks({
  name,
  legend,
  hint,
  items,
  ticked,
  onChange,
}: {
  name: string;
  legend: string;
  hint: string;
  items: Named[];
  ticked: string[];
  onChange: (ticked: string[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-y-2">
      <legend className="txt-compact-small-plus mb-2">{legend}</legend>
      <div className="flex max-h-48 flex-col gap-y-2 overflow-y-auto">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-x-2">
            <Checkbox
              id={`${name}-${item.id}`}
              checked={ticked.includes(item.id)}
              onCheckedChange={(on) => {
                onChange(toggled(ticked, item.id, on === true));
              }}
            />
            <Label htmlFor={`${name}-${item.id}`} size="small">
              {item.name}
            </Label>
          </div>
        ))}
      </div>
      <Text size="xsmall" className="text-ui-fg-subtle">
        {hint}
      </Text>
    </fieldset>
  );
}

/** A row's menu: Edit, End now, Delete. */
function RowMenu({
  name,
  ended,
  onEdit,
  onEnd,
  onDelete,
}: {
  name: string;
  ended: boolean;
  onEdit: () => void;
  onEnd: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <IconButton size="small" variant="transparent" aria-label={`Edit, end or delete ${name}`}>
          ⋯
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        <DropdownMenu.Item onSelect={onEdit}>Edit</DropdownMenu.Item>
        <DropdownMenu.Item disabled={ended} onSelect={onEnd}>
          End now
        </DropdownMenu.Item>
        <DropdownMenu.Item onSelect={onDelete}>Delete</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

function Status({ status }: { status: keyof typeof STATUS }) {
  return <StatusBadge color={STATUS[status].color}>{STATUS[status].label}</StatusBadge>;
}

function CodeForm({
  draft,
  change,
}: {
  draft: CodeDraft;
  change: (changes: Partial<CodeDraft>) => void;
}) {
  const used = draft.row?.used ?? 0;
  const locked = used > 0;
  const percent = draft.kind === "percent";
  return (
    <>
      {locked && (
        <Text size="small" className="text-ui-fg-subtle">
          {ordersText(used)} used this code, so only its end date, minimum and limit can change.
        </Text>
      )}
      <Field id="code-code" label="Code" hint="Letters and digits, 3 to 20; made upper case.">
        <Input
          id="code-code"
          required
          disabled={locked}
          maxLength={20}
          pattern="[A-Za-z0-9]{3,20}"
          aria-describedby="code-code-hint"
          value={draft.code}
          onChange={(event) => {
            change({ code: event.target.value });
          }}
        />
      </Field>
      <fieldset className="flex flex-col gap-y-2">
        <legend className="txt-compact-small-plus mb-2">Takes off</legend>
        <RadioGroup
          value={draft.kind}
          disabled={locked}
          onValueChange={(kind) => {
            change({ kind: kind as CodeDraft["kind"] });
          }}
        >
          {(
            [
              ["percent", "A percentage"],
              ["amount", "An amount"],
            ] as const
          ).map(([kind, label]) => (
            <div key={kind} className="flex items-center gap-x-2">
              <RadioGroup.Item value={kind} id={`code-kind-${kind}`} />
              <Label htmlFor={`code-kind-${kind}`} size="small">
                {label}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </fieldset>
      <Field
        id="code-value"
        label={percent ? "Percentage" : "Amount, EGP"}
        hint={percent ? "1 to 100." : "Whole pounds. Never more than the pieces."}
      >
        <Input
          id="code-value"
          type="number"
          required
          disabled={locked}
          min={1}
          max={percent ? 100 : undefined}
          step={1}
          aria-describedby="code-value-hint"
          value={draft.value}
          onChange={(event) => {
            change({ value: event.target.value });
          }}
        />
      </Field>
      <Field
        id="code-ends"
        label="Ends on (optional)"
        hint="Ends at the end of that day, Egypt time. Empty: no end."
      >
        <Input
          id="code-ends"
          type="date"
          aria-describedby="code-ends-hint"
          value={draft.endsOn}
          onChange={(event) => {
            change({ endsOn: event.target.value });
          }}
        />
      </Field>
      <Field
        id="code-minimum"
        label="Minimum order (optional)"
        hint="EGP, whole pounds: the pieces before the discount."
      >
        <Input
          id="code-minimum"
          type="number"
          min={0}
          step={1}
          aria-describedby="code-minimum-hint"
          value={draft.minOrder}
          onChange={(event) => {
            change({ minOrder: event.target.value });
          }}
        />
      </Field>
      <Field
        id="code-limit"
        label="Limit of uses (optional)"
        hint={
          locked
            ? `At least ${String(used)}, the uses so far.`
            : "Placed orders count. Empty: no limit."
        }
      >
        <Input
          id="code-limit"
          type="number"
          min={Math.max(1, used)}
          step={1}
          aria-describedby="code-limit-hint"
          value={draft.limit}
          onChange={(event) => {
            change({ limit: event.target.value });
          }}
        />
      </Field>
    </>
  );
}

function OfferForm({
  draft,
  names,
  change,
}: {
  draft: OfferDraft;
  names: Names;
  change: (changes: Partial<OfferDraft>) => void;
}) {
  return (
    <>
      <Field
        id="offer-name"
        label="Name"
        hint="For the team. Shoppers see only that delivery is free."
      >
        <Input
          id="offer-name"
          required
          maxLength={60}
          aria-describedby="offer-name-hint"
          value={draft.name}
          onChange={(event) => {
            change({ name: event.target.value });
          }}
        />
      </Field>
      <Field
        id="offer-code"
        label="Code (optional)"
        hint="Empty: it applies by itself when every condition holds. With a code: only once the shopper applies it, as their one code."
      >
        <Input
          id="offer-code"
          maxLength={20}
          pattern="[A-Za-z0-9]{3,20}"
          aria-describedby="offer-code-hint"
          value={draft.code}
          onChange={(event) => {
            change({ code: event.target.value });
          }}
        />
      </Field>
      <Field
        id="offer-minimum"
        label="Minimum order (optional)"
        hint="EGP, whole pounds: the pieces after any code's discount."
      >
        <Input
          id="offer-minimum"
          type="number"
          min={0}
          step={1}
          aria-describedby="offer-minimum-hint"
          value={draft.minOrder}
          onChange={(event) => {
            change({ minOrder: event.target.value });
          }}
        />
      </Field>
      <Ticks
        name="offer-category"
        legend="Categories (optional)"
        hint="Every piece in the bag must be from these, or from the collections below. A category covers its sub-categories. None ticked: any piece."
        items={names.categories}
        ticked={draft.categoryIds}
        onChange={(categoryIds) => {
          change({ categoryIds });
        }}
      />
      <Ticks
        name="offer-collection"
        legend="Collections (optional)"
        hint="Every piece in the bag must be from these, or from the categories above."
        items={names.collections}
        ticked={draft.collectionIds}
        onChange={(collectionIds) => {
          change({ collectionIds });
        }}
      />
      <Ticks
        name="offer-governorate"
        legend="Governorates (optional)"
        hint="None ticked: all governorates."
        items={names.governorates}
        ticked={draft.governorates}
        onChange={(governorates) => {
          change({ governorates });
        }}
      />
      <div className="grid grid-cols-2 gap-x-3">
        <Field id="offer-starts" label="Starts on (optional)">
          <Input
            id="offer-starts"
            type="date"
            value={draft.startsOn}
            onChange={(event) => {
              change({ startsOn: event.target.value });
            }}
          />
        </Field>
        <Field id="offer-ends" label="Ends on (optional)">
          <Input
            id="offer-ends"
            type="date"
            value={draft.endsOn}
            onChange={(event) => {
              change({ endsOn: event.target.value });
            }}
          />
        </Field>
      </div>
      <Text size="xsmall" className="text-ui-fg-subtle">
        Days in Egypt time: from the start of the first to the end of the last.
      </Text>
    </>
  );
}

function ListHeader({
  title,
  description,
  create,
  onCreate,
}: {
  title: string;
  description: string;
  create: string;
  onCreate: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
      <div>
        <Heading level="h2">{title}</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          {description}
        </Text>
      </div>
      <Button size="small" variant="secondary" onClick={onCreate}>
        {create}
      </Button>
    </div>
  );
}

const CodesAndOffersPage = () => {
  const [codes, setCodes] = useState<CodeRow[] | null>(null);
  const [offers, setOffers] = useState<OfferRow[] | null>(null);
  const [names, setNames] = useState<Names | null>(null);
  const [failed, setFailed] = useState(false);
  const [codeDraft, setCodeDraft] = useState<CodeDraft | null>(null);
  const [offerDraft, setOfferDraft] = useState<OfferDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const confirm = usePrompt();

  const load = async () => {
    const [codeList, offerList, categories, collections, fees] = await Promise.all([
      call<{ codes: CodeRow[] }>(CODES_PATH),
      call<{ offers: OfferRow[] }>(OFFERS_PATH),
      call<{ product_categories: { id: string; name: string }[] }>(
        "/admin/product-categories?fields=id,name&limit=1000",
      ),
      call<{ collections: { id: string; title: string }[] }>(
        "/admin/collections?fields=id,title&limit=1000",
      ),
      call<{ fees: { code: string; nameEn: string }[] }>("/admin/delivery-fees"),
    ]);
    setCodes(codeList.codes);
    setOffers(offerList.offers);
    setNames({
      categories: categories.product_categories,
      collections: collections.collections.map(({ id, title }) => ({ id, name: title })),
      governorates: fees.fees.map(({ code, nameEn }) => ({ id: code, name: nameEn })),
    });
  };
  useEffect(() => {
    load().catch(() => {
      setFailed(true);
    });
  }, []);

  if (codes === null || offers === null || names === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The codes and offers could not be loaded. Reload the page to try again."
            : "Loading the codes and offers…"}
        </Text>
      </Container>
    );
  }

  /** Runs a change, reloads both lists and says so; a refusal shows the backend's words. */
  const act = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      await load();
      toast.success(done);
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  };

  const saveCode = async (event: SyntheticEvent, draft: CodeDraft) => {
    event.preventDefault();
    setSaving(true);
    const path = draft.row === null ? CODES_PATH : `${CODES_PATH}/${draft.row.id}`;
    const saved = await act(
      () => call(path, send(codeBody(draft))),
      `${draft.code.trim().toUpperCase()} saved`,
    );
    setSaving(false);
    if (saved) setCodeDraft(null);
  };

  const saveOffer = async (event: SyntheticEvent, draft: OfferDraft) => {
    event.preventDefault();
    setSaving(true);
    const path = draft.row === null ? OFFERS_PATH : `${OFFERS_PATH}/${draft.row.id}`;
    const saved = await act(() => call(path, send(offerBody(draft))), `${draft.name.trim()} saved`);
    setSaving(false);
    if (saved) setOfferDraft(null);
  };

  const end = async (path: string, name: string) => {
    const sure = await confirm({
      title: `End ${name} now?`,
      description: "It stops working at once. Orders already placed keep it.",
      confirmText: "End now",
      cancelText: "Cancel",
    });
    if (sure) await act(() => call(`${path}/end`, send({})), `${name} ended`);
  };

  const remove = async (path: string, name: string) => {
    const sure = await confirm({
      title: `Delete ${name}?`,
      description: "Orders already placed keep it. This cannot be undone.",
      confirmText: "Delete",
      cancelText: "Cancel",
    });
    if (sure) await act(() => call(path, { method: "DELETE" }), `${name} deleted`);
  };

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h1">Codes and offers</Heading>
        </div>
        <ListHeader
          title="Coupon codes"
          description="A percentage or an amount off the pieces, never the delivery."
          create="Create code"
          onCreate={() => {
            setCodeDraft(codeDraftOf(null));
          }}
        />
        {codes.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle px-6 py-4">
            No codes yet.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Code</Table.HeaderCell>
                <Table.HeaderCell>Takes off</Table.HeaderCell>
                <Table.HeaderCell>Ends</Table.HeaderCell>
                <Table.HeaderCell>Minimum order</Table.HeaderCell>
                <Table.HeaderCell>Uses</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>
                  <span className="sr-only">Actions</span>
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {codes.map((row) => (
                <Table.Row key={row.id}>
                  <Table.Cell className="text-ui-fg-base font-medium">{row.code}</Table.Cell>
                  <Table.Cell>{takesOff(row)}</Table.Cell>
                  <Table.Cell>{endsText(row.endsOn)}</Table.Cell>
                  <Table.Cell>{minimumText(row.minOrder)}</Table.Cell>
                  <Table.Cell>{usesText(row)}</Table.Cell>
                  <Table.Cell>
                    <Status status={row.status} />
                  </Table.Cell>
                  <Table.Cell className="text-end">
                    <RowMenu
                      name={row.code}
                      ended={row.status === "ended"}
                      onEdit={() => {
                        setCodeDraft(codeDraftOf(row));
                      }}
                      onEnd={() => void end(`${CODES_PATH}/${row.id}`, row.code)}
                      onDelete={() => void remove(`${CODES_PATH}/${row.id}`, row.code)}
                    />
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Container>
      <Container className="divide-y p-0">
        <ListHeader
          title="Free-delivery offers"
          description="Delivery is free when every condition of an offer holds."
          create="Create offer"
          onCreate={() => {
            setOfferDraft(offerDraftOf(null));
          }}
        />
        {offers.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle px-6 py-4">
            No offers yet.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Name</Table.HeaderCell>
                <Table.HeaderCell>Code</Table.HeaderCell>
                <Table.HeaderCell>Conditions</Table.HeaderCell>
                <Table.HeaderCell>Dates</Table.HeaderCell>
                <Table.HeaderCell>Uses</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>
                  <span className="sr-only">Actions</span>
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {offers.map((row) => (
                <Table.Row key={row.id}>
                  <Table.Cell className="text-ui-fg-base font-medium">{row.name}</Table.Cell>
                  <Table.Cell>{row.code ?? "None"}</Table.Cell>
                  <Table.Cell className="whitespace-normal">
                    {conditionsText(row, names)}
                  </Table.Cell>
                  <Table.Cell>{datesText(row)}</Table.Cell>
                  <Table.Cell>{usesText(row)}</Table.Cell>
                  <Table.Cell>
                    <Status status={row.status} />
                  </Table.Cell>
                  <Table.Cell className="text-end">
                    <RowMenu
                      name={row.name}
                      ended={row.status === "ended"}
                      onEdit={() => {
                        setOfferDraft(offerDraftOf(row));
                      }}
                      onEnd={() => void end(`${OFFERS_PATH}/${row.id}`, row.name)}
                      onDelete={() => void remove(`${OFFERS_PATH}/${row.id}`, row.name)}
                    />
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Container>
      <Drawer
        open={codeDraft !== null}
        onOpenChange={() => {
          setCodeDraft(null);
        }}
      >
        <Drawer.Content aria-describedby={undefined}>
          {codeDraft !== null && (
            <form
              className="flex flex-1 flex-col"
              onSubmit={(event) => void saveCode(event, codeDraft)}
            >
              <Drawer.Header>
                <Drawer.Title>
                  {codeDraft.row === null
                    ? "Create coupon code"
                    : `Edit coupon code: ${codeDraft.row.code}`}
                </Drawer.Title>
              </Drawer.Header>
              <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
                <CodeForm
                  draft={codeDraft}
                  change={(changes) => {
                    setCodeDraft((now) => now && { ...now, ...changes });
                  }}
                />
              </Drawer.Body>
              <Drawer.Footer>
                <Drawer.Close asChild>
                  <Button size="small" variant="secondary">
                    Cancel
                  </Button>
                </Drawer.Close>
                <Button size="small" type="submit" isLoading={saving}>
                  Save
                </Button>
              </Drawer.Footer>
            </form>
          )}
        </Drawer.Content>
      </Drawer>
      <Drawer
        open={offerDraft !== null}
        onOpenChange={() => {
          setOfferDraft(null);
        }}
      >
        <Drawer.Content aria-describedby={undefined}>
          {offerDraft !== null && (
            <form
              className="flex flex-1 flex-col"
              onSubmit={(event) => void saveOffer(event, offerDraft)}
            >
              <Drawer.Header>
                <Drawer.Title>
                  {offerDraft.row === null
                    ? "Create free-delivery offer"
                    : `Edit offer: ${offerDraft.row.name}`}
                </Drawer.Title>
              </Drawer.Header>
              <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
                <OfferForm
                  draft={offerDraft}
                  names={names}
                  change={(changes) => {
                    setOfferDraft((now) => now && { ...now, ...changes });
                  }}
                />
              </Drawer.Body>
              <Drawer.Footer>
                <Drawer.Close asChild>
                  <Button size="small" variant="secondary">
                    Cancel
                  </Button>
                </Drawer.Close>
                <Button size="small" type="submit" isLoading={saving}>
                  Save
                </Button>
              </Drawer.Footer>
            </form>
          )}
        </Drawer.Content>
      </Drawer>
    </div>
  );
};

export const config = defineRouteConfig({
  label: "Codes and offers",
  rank: 11,
  permissions: ["casamia_shop:read"],
});

export default CodesAndOffersPage;
