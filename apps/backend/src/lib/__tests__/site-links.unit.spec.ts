import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { opensOnSite, sitePath, textsNamed } from "../site-links";

// T085, research R8, FR-030: a link to a page of the shop is checked by opening it there, and
// nowhere else: whatever is typed, only the shop's own site is ever asked.
const asked: string[] = [];
/** What each page of the pretend site answers: a number, or where it sends the visitor. */
const pages: Record<string, number | string> = {
  "/en": 200,
  "/en/sale": 200,
  "/en/account": "/en/account/sign-in?next=/en/account",
  "/en/account/sign-in?next=/en/account": 200,
  "/en/help/care": 404,
  "/en/broken": 500,
  "/en/round": "/en/round",
  "/en/nowhere": "",
};
let elsewhere: Server;
let site: Server;
const addressOf = (server: Server) =>
  `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
const start = async (server: Server) => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return server;
};
const visitsElsewhere: string[] = [];

beforeAll(async () => {
  elsewhere = await start(
    createServer((req, res) => {
      visitsElsewhere.push(req.url as string);
      res.end("another site");
    }),
  );
  pages["/en/away"] = `${addressOf(elsewhere)}/secret`;
  site = await start(
    createServer((req, res) => {
      const url = req.url as string;
      asked.push(url);
      if (url === "/en/slow") return; // never answers
      const page = pages[url] ?? 404;
      if (typeof page === "number") res.writeHead(page).end("page");
      else res.writeHead(307, page === "" ? {} : { location: page }).end();
    }),
  );
});
afterEach(() => {
  asked.length = 0;
});
afterAll(() => {
  site.closeAllConnections();
  site.close();
  elsewhere.close();
});

describe("opensOnSite", () => {
  const opens = (path: string, wait?: number) => opensOnSite(path, addressOf(site), wait);

  it("is true for a page that opens, asked for in English", async () => {
    expect(await opens("/sale")).toBe(true);
    expect(await opens("/")).toBe(true);
    expect(asked).toEqual(["/en/sale", "/en"]);
  });

  it("leaves the place on the page out: only the page is asked for", async () => {
    expect(await opens("/#showroom")).toBe(true);
    expect(await opens("/sale#top")).toBe(true);
    expect(asked).toEqual(["/en", "/en/sale"]);
  });

  it("follows the site's own redirects, such as Account to signing in", async () => {
    expect(await opens("/account")).toBe(true);
  });

  it.each(["/help/care", "/broken", "/no-such-page", "/nowhere"])(
    "is false for %s, which does not open",
    async (path) => {
      expect(await opens(path)).toBe(false);
    },
  );

  it("gives up on a page that sends the visitor round and round", async () => {
    expect(await opens("/round")).toBe(false);
    expect(asked.length).toBeLessThan(6);
  });

  it("gives up on a page that takes too long, and on a site that is down", async () => {
    expect(await opens("/slow", 200)).toBe(false);
    expect(await opensOnSite("/sale", "http://127.0.0.1:1")).toBe(false);
  });

  it("never follows a redirect to another site", async () => {
    expect(await opens("/away")).toBe(false);
    expect(visitsElsewhere).toEqual([]);
  });

  it("asks only the shop's site, whatever is typed", async () => {
    const other = addressOf(elsewhere).replace("http:", "");
    for (const path of [
      other,
      `/${other}`,
      `/\\${other.slice(2)}`,
      `/..${other}`,
      `/@${other.slice(2)}`,
      `/../../${other}/x`,
      `/\t${other}`,
    ]) {
      expect(await opens(path)).toBe(false);
    }
    expect(visitsElsewhere).toEqual([]);
    expect(asked.every((path) => path.startsWith("/"))).toBe(true);
  });
});

describe("textsNamed", () => {
  it("finds every link of a part, and every photo, with where it is", () => {
    const label = { en: "A", ar: "أ" };
    expect(textsNamed("href", [{ label, href: "/sale" }])).toEqual([
      { path: [0, "href"], text: "/sale" },
    ]);
    const sale = {
      title: label,
      href: "https://x.example",
      photos: [{ src: "/a" }, { src: "/b" }],
    };
    expect(textsNamed("href", sale)).toEqual([{ path: ["href"], text: "https://x.example" }]);
    expect(textsNamed("src", sale)).toEqual([
      { path: ["photos", 0, "src"], text: "/a" },
      { path: ["photos", 1, "src"], text: "/b" },
    ]);
    expect(textsNamed("href", null)).toEqual([]);
    expect(textsNamed("href", ["visa"])).toEqual([]);
  });
});

describe("sitePath", () => {
  const shop = "https://shop.example";

  it.each([
    ["https://shop.example/en/sale", "/sale"],
    ["https://shop.example/ar/collections/winter?sort=new#top", "/collections/winter?sort=new#top"],
    ["https://shop.example/en", "/"],
    ["https://shop.example", "/"],
    ["https://shop.example/ar/", "/"],
    ["https://shop.example/entrance", "/entrance"],
    [" /sale ", "/sale"],
    ["/sale/", "/sale"],
    ["/collections/winter//?sort=new", "/collections/winter?sort=new"],
    ["/en/sale", "/sale"],
    ["/ar", "/"],
    ["/#rooms", "/#rooms"],
    ["/rooms/../sale", "/sale"],
  ])(
    "turns %s, typed or copied from the browser, into its page %s in either language",
    (typed, path) => {
      expect(sitePath(typed, shop)).toBe(path);
    },
  );

  it.each([
    "https://elsewhere.example/en/sale",
    "//elsewhere.example/sale",
    "/\\elsewhere.example/sale",
    "sale",
    "/sale",
    "/en-suite",
    "",
    "not a link",
    "https://",
  ])("leaves %j as it is", (typed) => {
    expect(sitePath(typed, shop)).toBe(typed);
  });
});
