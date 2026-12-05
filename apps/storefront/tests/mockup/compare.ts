/**
 * Side-by-side report of the approved mockup and the storefront homepage, for Adel's first
 * approval (research.md R18). Run with `pnpm --filter storefront compare:mockup` after a build.
 * Writes apps/storefront/test-results/mockup/index.html.
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { settlePage } from "../e2e/helpers.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const designDir = join(here, "../../../../design");
const outDir = join(here, "../../test-results/mockup");
const storeUrl = process.env.STORE_URL ?? "http://127.0.0.1:3000";
const locale = process.env.LOCALE ?? "en";
const widths = [390, 1440, 2560];
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

async function storeIsUp(): Promise<boolean> {
  try {
    return (await fetch(`${storeUrl}/healthz`)).ok;
  } catch {
    return false;
  }
}

async function main() {
  await mkdir(outDir, { recursive: true });

  const mockup = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/"));
    const file = join(designDir, path === "/" ? "homepage-mockup.html" : path);
    if (!file.startsWith(designDir)) return void res.writeHead(403).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => mockup.listen(4321, "127.0.0.1", r));

  let server: ReturnType<typeof spawn> | undefined;
  if (!(await storeIsUp())) {
    server = spawn(process.execPath, [join(here, "../../scripts/start-standalone.mjs")], {
      stdio: "ignore",
      env: { ...process.env, PORT: "3000", HOSTNAME: "127.0.0.1" },
    });
    for (let i = 0; i < 60 && !(await storeIsUp()); i++)
      await new Promise((r) => setTimeout(r, 500));
  }

  // In the pinned container (scripts/playwright-docker.sh) or a local Chromium.
  const endpoint = process.env.PW_TEST_CONNECT_WS_ENDPOINT;
  const browser = endpoint ? await chromium.connect(endpoint) : await chromium.launch();
  const rows: string[] = [];
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    for (const [name, url] of [
      ["mockup", "http://127.0.0.1:4321/"],
      ["store", `${storeUrl}/${locale}`],
    ] as const) {
      await page.goto(url, { waitUntil: "load" });
      await settlePage(page);
      await page.screenshot({
        path: join(outDir, `${name}-${locale}-${width}.png`),
        fullPage: true,
      });
    }
    await context.close();
    rows.push(
      `<h2>${width} px</h2><div class="row"><figure><figcaption>Mockup</figcaption><img src="mockup-${locale}-${width}.png"></figure><figure><figcaption>Storefront /${locale}</figcaption><img src="store-${locale}-${width}.png"></figure></div>`,
    );
  }
  await browser.close();
  mockup.close();
  server?.kill();

  await writeFile(
    join(outDir, "index.html"),
    `<!doctype html><meta charset="utf-8"><title>Mockup vs storefront</title><style>body{font:14px sans-serif;margin:20px;background:#eee}.row{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}figure{margin:0}img{width:100%;border:1px solid #ccc;background:#fff}figcaption{font-weight:600;margin:6px 0}</style><h1>Mockup vs storefront (reduced motion, first photos)</h1>${rows.join("")}`,
  );
  console.log(`Report: ${join(outDir, "index.html")}`);
}

await main();
