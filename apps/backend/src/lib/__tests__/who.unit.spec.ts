import { describe, expect, it } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { nameOf, namesOf, THE_SHOP } from "../who";

// T005, research R6: the names of the people who did something. Medusa's user service is played by a
// stand-in that keeps what it was asked.
const user = (id: string, first_name: string | null, last_name: string | null) => ({
  id,
  email: `${id}@casamia.test`,
  first_name,
  last_name,
});
const USERS = [user("user_salma", "Salma", "Adel"), user("user_hany", null, null)];

function container() {
  const asked: unknown[] = [];
  const service = {
    listUsers: (filters: { id: string[] }, config: unknown) => {
      asked.push([filters, config]);
      return Promise.resolve(USERS.filter(({ id }) => filters.id.includes(id)));
    },
  };
  return { asked, container: { resolve: () => service } as unknown as MedusaContainer };
}

describe("a person's name", () => {
  it("is the first and last name, one of them, or the email", () => {
    expect(nameOf(user("a", "Salma", "Adel"))).toBe("Salma Adel");
    expect(nameOf(user("a", " Salma ", null))).toBe("Salma");
    expect(nameOf(user("a", null, "Adel"))).toBe("Adel");
    expect(nameOf(user("a", "  ", ""))).toBe("a@casamia.test");
    expect(nameOf(user("a", null, null))).toBe("a@casamia.test");
  });
});

describe("the names of many", () => {
  it("are read once for each, also of someone Medusa marked as deleted", async () => {
    const shop = container();
    const name = await namesOf(shop.container, ["user_salma", null, "user_salma", "user_hany"]);
    expect(name("user_salma")).toBe("Salma Adel");
    expect(name("user_hany")).toBe("user_hany@casamia.test");
    expect(shop.asked).toEqual([
      [{ id: ["user_salma", "user_hany"] }, expect.objectContaining({ withDeleted: true })],
    ]);
  });

  it("are the shop for nobody, and for someone unknown", async () => {
    const shop = container();
    const name = await namesOf(shop.container, [null]);
    expect(THE_SHOP).toBe("the shop");
    expect(name(null)).toBe("the shop");
    expect(name("user_gone")).toBe("the shop");
    expect(shop.asked).toEqual([]);
  });
});
