// Where next/image may load the owner's photos from (contracts/environment.md, PHOTO_URL): the
// backend's photo storage, an R2 bucket in deploy or the backend's own local storage in
// development. Read by next.config.ts when the site is built.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface PhotoImages {
  remotePatterns: URL[];
  dangerouslyAllowLocalIP: boolean;
}

export function photoImages(photoUrl: string | undefined): PhotoImages {
  const base = (photoUrl ?? "").trim().replace(/\/+$/, "");
  if (base === "") return { remotePatterns: [], dangerouslyAllowLocalIP: false };
  const pattern = new URL(`${base}/**`);
  // A name without a dot (a Docker service such as medusa-server) works only inside the server's
  // network, but the photos' saved addresses are sent to visitors (T209). An IPv6 address, in
  // brackets, has no dot either.
  const host = pattern.hostname;
  if (!host.includes(".") && !host.startsWith("[") && !LOCAL_HOSTS.has(host)) {
    throw new Error(
      `PHOTO_URL must be the photos' public address, not one inside the server (got "${base}")`,
    );
  }
  // Next refuses photos on this computer's own addresses unless told to; only local storage needs it.
  return {
    remotePatterns: [pattern],
    dangerouslyAllowLocalIP: LOCAL_HOSTS.has(host),
  };
}

/**
 * How well the large photo that opens the homepage or a shop page is saved, of 100: a sixth lighter
 * than next/image's own 75, which can't be seen. Its weight decides how soon a slow phone shows the page
 * (feature 006 T064: the sale page took 2.5 s, its limit).
 */
export const OPENING_QUALITY = 65;
/** Every quality asked for; next/image refuses others. */
export const QUALITIES = [OPENING_QUALITY, 75];
