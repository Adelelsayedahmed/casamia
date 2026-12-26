// A small server standing for the shop's site (feature 005, research R8): the backend opens a new
// link of the homepage's content there. It answers 200 for the pages it is given and 404 for any
// other, and keeps what it was asked. A test file that saves links calls `useShopSite()`.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach } from "@jest/globals";

export function useShopSite(pages: string[]) {
  const asked: string[] = [];
  const before = process.env.STOREFRONT_URL;
  let site: Server;
  beforeAll(async () => {
    site = createServer((req, res) => {
      asked.push(req.url as string);
      res.writeHead(pages.includes(req.url as string) ? 200 : 404).end();
    });
    await new Promise<void>((resolve) => site.listen(0, "127.0.0.1", resolve));
    process.env.STOREFRONT_URL = `http://127.0.0.1:${String((site.address() as AddressInfo).port)}/`;
  });
  beforeEach(() => {
    asked.length = 0;
  });
  afterAll(() => {
    process.env.STOREFRONT_URL = before ?? "";
    site.closeAllConnections();
    site.close();
  });
  /** The pages the backend asked for, in order. */
  return asked;
}
