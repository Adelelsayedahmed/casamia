// D2, T147: a photo uploaded in the admin is saved in the photo bucket (Cloudflare R2 in deploy;
// the test stack's S3 server here), under the photo address S3_FILE_URL.
import { expect, it } from "vitest";
import { composeOk, OWNER, stackEnv } from "./stack.ts";

// Run by Node inside the server's container: the owner signs in and uploads one small file
// through the Admin API, as the admin's photo panel does.
const UPLOAD = `
const base = "http://127.0.0.1:9000";
const signIn = await fetch(base + "/auth/user/emailpass", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: process.env.OWNER_EMAIL, password: process.env.OWNER_PASSWORD }),
});
const { token } = await signIn.json();
const form = new FormData();
form.append("files", new Blob(["not really a photo"], { type: "image/png" }), "deploy-test.png");
const upload = await fetch(base + "/admin/uploads", {
  method: "POST",
  headers: { authorization: "Bearer " + token },
  body: form,
});
console.log(JSON.stringify({ status: upload.status, body: await upload.text() }));
`;

it("saves a photo uploaded in the admin in the photo bucket", async () => {
  const out = await composeOk([
    "exec",
    "-T",
    "-e",
    `OWNER_EMAIL=${OWNER.email}`,
    "-e",
    `OWNER_PASSWORD=${OWNER.password}`,
    "medusa-server",
    "node",
    "--input-type=module",
    "-e",
    UPLOAD,
  ]);
  const { status, body } = JSON.parse(out) as { status: number; body: string };
  expect({ status, body }).toMatchObject({ status: 200 });
  const [file] = (JSON.parse(body) as { files: { id: string; url: string }[] }).files;

  const env = stackEnv();
  expect(file?.url).toBe(`${String(env.S3_FILE_URL)}/${String(file?.id)}`);
  // The backup container's rclone reaches the same S3 server with the same keys.
  const bucket = await composeOk([
    "run",
    "--rm",
    "backup",
    "rclone",
    "lsf",
    `backup:${String(env.S3_BUCKET)}`,
  ]);
  expect(bucket.split("\n")).toContain(file?.id);
});
