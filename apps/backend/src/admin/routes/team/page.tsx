// The "Team" page (feature 005, FR-019, contracts/admin-api.md "Team"; a pick taken while Adel was
// away, docs/decisions.md): everyone who can sign in to the back office, with their role and where
// their account stands. "Add a person" slides in and emails an invitation; the "⋯" menu changes a
// role, switches an account off or on, and sends an invitation again.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import {
  Button,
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
import { useEffect, useState } from "react";
import type { Role } from "../../../lib/access";
import { call, send } from "../../lib/request";

const TEAM_PATH = "/admin/team";

export interface Person {
  id: string;
  email: string;
  /** Null until they accept and type it. */
  name: string | null;
  role: Role;
  status: "invited" | "active" | "off";
  /** The moment their invitation's link stops working. */
  invitedUntil: string | null;
}

/** Each role with what it opens, in the words of its form. */
const ROLES: { value: Role; name: string; may: string }[] = [
  {
    value: "owner",
    name: "Owner",
    may: "Everything, with refunds, prices, settings and this page",
  },
  {
    value: "sales",
    name: "Sales",
    may: "Orders, payments, customers, stock and reviews. No refunds, prices or settings",
  },
  { value: "workshop", name: "Workshop", may: "Only the pieces to make. No customers or prices" },
];
const roleName = (role: Role) => ROLES.find(({ value }) => value === role)?.name;

/** "2 Jan 2027", in Egypt. "Africa/Cairo" is only the time zone's identifier. */
const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Cairo",
});

/** Where an account stands, in a word or two and its colour. */
function standing({ status, invitedUntil }: Person): ["green" | "orange" | "red" | "grey", string] {
  if (status === "active") return ["green", "Active"];
  if (status === "off" || invitedUntil === null) return ["grey", "Switched off"];
  const until = new Date(invitedUntil);
  return until.getTime() > Date.now()
    ? ["orange", `Invited, until ${day.format(until)}`]
    : ["red", `Invitation ended ${day.format(until)}`];
}

/** Someone new, or the person whose role is changed. */
type Draft = { person: Person | null; email: string; role: Role };

const TeamPage = () => {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const confirm = usePrompt();

  useEffect(() => {
    call<{ people: Person[] }>(TEAM_PATH)
      .then((answer) => {
        setPeople(answer.people);
      })
      .catch(() => {
        setFailed(true);
      });
  }, []);

  if (people === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The team could not be loaded. Reload the page to try again."
            : "Loading the team…"}
        </Text>
      </Container>
    );
  }

  /** Does it, shows the list as it is after, and says so; a refusal is said in its words. */
  const change = async (path: string, body: unknown, done: string): Promise<boolean> => {
    let changed = false;
    setBusy(true);
    try {
      setPeople((await call<{ people: Person[] }>(path, send(body))).people);
      toast.success(done);
      changed = true;
    } catch (error) {
      toast.error((error as Error).message);
    }
    setBusy(false);
    return changed;
  };
  const save = async ({ person, email, role }: Draft) => {
    const saved =
      person === null
        ? await change(TEAM_PATH, { email, role }, `Invitation sent to ${email}`)
        : await change(
            `${TEAM_PATH}/${person.id}`,
            { role },
            `${person.name ?? person.email} is now ${String(roleName(role))}`,
          );
    if (saved) setDraft(null);
  };
  const switchOff = async (person: Person) => {
    const who = person.name ?? person.email;
    const sure = await confirm({
      title: `Switch off ${who}?`,
      description:
        person.status === "invited"
          ? "Their invitation stops working. You can switch them on again later."
          : "They can't open the back office any more, from their next click. What they did stays on the orders. You can switch them on again later.",
      confirmText: "Switch off",
      cancelText: "Cancel",
    });
    if (sure)
      await change(`${TEAM_PATH}/${person.id}`, { status: "off" }, `${who} is switched off`);
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <div>
          <Heading level="h1">Team</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Who can sign in to the back office, and what they can do there.
          </Text>
        </div>
        <Button
          size="small"
          onClick={() => {
            setDraft({ person: null, email: "", role: "sales" });
          }}
        >
          Add a person
        </Button>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Name</Table.HeaderCell>
            <Table.HeaderCell>Email</Table.HeaderCell>
            <Table.HeaderCell>Role</Table.HeaderCell>
            <Table.HeaderCell>Account</Table.HeaderCell>
            <Table.HeaderCell>
              <span className="sr-only">Change</span>
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {people.map((person) => {
            const [color, words] = standing(person);
            return (
              <Table.Row key={person.id}>
                <Table.Cell>{person.name ?? "–"}</Table.Cell>
                <Table.Cell>{person.email}</Table.Cell>
                <Table.Cell>{roleName(person.role)}</Table.Cell>
                <Table.Cell>
                  <StatusBadge color={color}>{words}</StatusBadge>
                </Table.Cell>
                <Table.Cell className="text-end">
                  <DropdownMenu>
                    <DropdownMenu.Trigger asChild>
                      <IconButton
                        size="small"
                        variant="transparent"
                        disabled={busy}
                        aria-label={`Change ${person.name ?? person.email}`}
                      >
                        ⋯
                      </IconButton>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      <DropdownMenu.Item
                        onSelect={() => {
                          setDraft({ person, email: person.email, role: person.role });
                        }}
                      >
                        Change role
                      </DropdownMenu.Item>
                      {person.status === "invited" && (
                        <DropdownMenu.Item
                          onSelect={() =>
                            void change(
                              `${TEAM_PATH}/${person.id}/invite`,
                              {},
                              `Invitation sent again to ${person.email}`,
                            )
                          }
                        >
                          Send the invitation again
                        </DropdownMenu.Item>
                      )}
                      {person.status === "off" ? (
                        <DropdownMenu.Item
                          onSelect={() =>
                            void change(
                              `${TEAM_PATH}/${person.id}`,
                              { status: "active" },
                              `${person.name ?? person.email} is switched on`,
                            )
                          }
                        >
                          Switch on
                        </DropdownMenu.Item>
                      ) : (
                        <DropdownMenu.Item onSelect={() => void switchOff(person)}>
                          Switch off
                        </DropdownMenu.Item>
                      )}
                    </DropdownMenu.Content>
                  </DropdownMenu>
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table>
      <Drawer
        open={draft !== null}
        onOpenChange={() => {
          setDraft(null);
        }}
      >
        <Drawer.Content aria-describedby={undefined}>
          {draft !== null && (
            <form
              className="flex flex-1 flex-col overflow-hidden"
              onSubmit={(event) => {
                event.preventDefault();
                void save(draft);
              }}
            >
              <Drawer.Header>
                <Drawer.Title>
                  {draft.person === null
                    ? "Add a person"
                    : `Change role · ${draft.person.name ?? draft.person.email}`}
                </Drawer.Title>
              </Drawer.Header>
              <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
                {draft.person === null && (
                  <div className="flex flex-col gap-y-2">
                    <Label htmlFor="person-email" size="small" weight="plus">
                      Email
                    </Label>
                    <Input
                      id="person-email"
                      type="email"
                      maxLength={254}
                      autoComplete="off"
                      aria-describedby="person-email-hint"
                      value={draft.email}
                      onChange={(event) => {
                        setDraft({ ...draft, email: event.target.value });
                      }}
                    />
                    <Text id="person-email-hint" size="xsmall" className="text-ui-fg-subtle">
                      They get a link that works for 7 days, choose their own password, and sign in
                      with this email.
                    </Text>
                  </div>
                )}
                <div className="flex flex-col gap-y-2">
                  <Text id="person-role" size="small" weight="plus">
                    Role
                  </Text>
                  <RadioGroup
                    aria-labelledby="person-role"
                    value={draft.role}
                    onValueChange={(role) => {
                      setDraft({ ...draft, role: role as Role });
                    }}
                  >
                    {ROLES.map(({ value, name, may }) => (
                      <div key={value} className="flex items-start gap-x-2">
                        <RadioGroup.Item
                          id={`role-${value}`}
                          value={value}
                          aria-describedby={`role-${value}-may`}
                        />
                        <div>
                          <Label htmlFor={`role-${value}`} size="small">
                            {name}
                          </Label>
                          <Text
                            id={`role-${value}-may`}
                            size="xsmall"
                            className="text-ui-fg-subtle"
                          >
                            {may}
                          </Text>
                        </div>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              </Drawer.Body>
              <Drawer.Footer>
                <Drawer.Close asChild>
                  <Button size="small" variant="secondary">
                    Cancel
                  </Button>
                </Drawer.Close>
                <Button size="small" type="submit" isLoading={busy} disabled={draft.email === ""}>
                  {draft.person === null ? "Send invitation" : "Save"}
                </Button>
              </Drawer.Footer>
            </form>
          )}
        </Drawer.Content>
      </Drawer>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Team",
  rank: 20,
  permissions: ["casamia_team:read"],
});

export default TeamPage;
