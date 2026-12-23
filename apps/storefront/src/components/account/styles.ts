// The account pages' shared looks (docs/homepage-design.md "Accounts and the wishlist").

/** A page's title. */
export const TITLE = "font-serif text-[40px] leading-none font-light desktop:text-[56px]";
/** A part's title inside the account. */
export const PART_TITLE = "font-serif text-[27px] leading-[1.15] font-normal";
/** The dark button, the width of its column. */
export const BUTTON =
  "mt-5 block w-full bg-ink py-[17px] text-center text-[13px] tracking-[.12em] text-paper uppercase disabled:opacity-70 rtl:text-[15px] rtl:tracking-normal";
/** The dark button beside another. */
export const BUTTON_INLINE =
  "inline-block bg-ink px-[26px] py-3.5 text-[13px] tracking-[.12em] text-paper uppercase disabled:opacity-70 rtl:text-[15px] rtl:tracking-normal";
/** The outlined button. */
export const GHOST =
  "inline-block border border-ink px-[22px] py-3.5 text-[13px] tracking-[.12em] uppercase rtl:text-[15px] rtl:tracking-normal";
/** A word that is a link or a button, underlined. */
export const TEXT_LINK = "border-b border-current pb-px";
/** A quiet note at the top (a piece to save, signed out). */
export const NOTE = "mb-[26px] bg-paper2 px-4 py-3 text-[14px]";
/** What went wrong, under what it is about. */
export const PROBLEM = "mt-3 text-[13.5px] empty:hidden";

/** An email or number reads left to right inside an Arabic line too (Unicode isolates). */
export const ltr = (text: string) => `\u2066${text}\u2069`;
