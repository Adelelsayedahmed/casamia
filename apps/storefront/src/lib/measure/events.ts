// What is counted, with a yes (feature 006, contracts/measuring.md "What is sent", FR-018), before
// it is put in Google's or Meta's words.

/** A piece as it is counted: the handle of its page, its name, its price in whole pounds. */
export interface Piece {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

/** A line of the bag or of an order, as a piece that is counted. */
export const countedPiece = (line: {
  handle: string | null;
  title: string;
  unitPrice: number;
  quantity: number;
}): Piece => ({
  // A piece deleted since has no page: its name stands for it.
  id: line.handle ?? line.title,
  name: line.title,
  price: line.unitPrice,
  quantity: line.quantity,
});

/** An order as it is counted: nothing of who placed it. */
export interface CountedOrder {
  number: string;
  pieces: Piece[];
  total: number;
}

export type Happening =
  | { kind: "page" }
  | { kind: "piece"; piece: Piece }
  | { kind: "bag"; piece: Piece }
  | { kind: "checkout"; pieces: Piece[]; total: number }
  | ({ kind: "order" } & CountedOrder)
  | { kind: "consultation" }
  | { kind: "newsletter" }
  | { kind: "search"; words: string };

/** The page it happened on and the one before, as lib/measure/address.ts writes them. */
export interface Where {
  address: string;
  from: string;
}

/** What the pieces cost together, in whole pounds. */
export const worth = (pieces: Piece[]): number =>
  pieces.reduce((sum, { price, quantity }) => sum + price * quantity, 0);

/** Google Analytics or Meta. */
export interface Service {
  /** A yes: it may speak from now on. */
  on: () => void;
  /** No yes, or one taken back: silent at once, and its cookies go. */
  off: () => void;
  /** Settles when the service has it, or could not have it within a moment. */
  send: (happening: Happening, where: Where) => Promise<void>;
}

/** Long past: a browser drops a cookie that ended then. */
const GONE = "Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT";

/** Removes the cookies with these names, for this host and every domain above it. */
export function forget(names: RegExp): void {
  const parts = location.hostname.split(".");
  const domains = parts.map((_, at) => parts.slice(at).join("."));
  for (const cookie of document.cookie.split("; ")) {
    const [name = ""] = cookie.split("=");
    if (!names.test(name)) continue;
    for (const domain of ["", ...domains.map((one) => `; Domain=${one}`)]) {
      document.cookie = `${name}=; ${GONE}${domain}`;
    }
  }
}
