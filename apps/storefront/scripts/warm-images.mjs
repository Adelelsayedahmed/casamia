#!/usr/bin/env node
// Requests every optimised photo on the homepages once, so the image cache is warm (the server
// encodes each AVIF on its first request). CI runs this before Lighthouse; production caches the
// same way after the first visitor.
const base = process.env.STORE_URL ?? "http://127.0.0.1:3000";
const pages = ["/en", "/ar"];
const urls = new Set();
for (const page of pages) {
  const html = await (await fetch(base + page)).text();
  for (const m of html.matchAll(/(\/_next\/image\?[^"\s,]+)/g))
    urls.add(m[1].replaceAll("&amp;", "&"));
}
await Promise.all(
  [...urls].map((u) => fetch(base + u, { headers: { accept: "image/avif,image/webp,*/*" } })),
);
console.log(`Warmed ${urls.size} images.`);
