// Test stand-in for next/root-params. In Next, the compiler replaces the module with the page's
// root segment values; outside Next it only throws. Tests set the [locale] segment here.
let segment = "en";

export function setLocaleSegment(value: string) {
  segment = value;
}

export function locale(): Promise<string> {
  return Promise.resolve(segment);
}
