// The name a review shows to start with (feature 003, FR-041; Adel's pick A, 24 Dec 2026): the
// first name and the last name's initial ("Mona H."), at most 60 characters. A plain module, as
// the order page works it out on the server and the review form shows it in the browser.

export function shownName(name: string): string {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  // The last name's first letter as a reader sees one (Arabic marks stay with it).
  const initial = Array.from(new Intl.Segmenter().segment(last ?? ""), (part) => part.segment)[0];
  const shown = initial === undefined ? first : `${first} ${initial}.`;
  return shown.slice(0, 60);
}
