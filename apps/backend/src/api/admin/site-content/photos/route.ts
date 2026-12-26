import { photoSizes } from "@casamia/site-content";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows";
import { refuse } from "../../../../lib/bag-answers";
import { readPhoto } from "../../../../lib/photo-file";
import { PhotoPlace } from "../validators";

const MOST_BYTES = 10 * 1024 * 1024;

/** The file sent as the request's body, or null when it is too heavy. */
async function fileOf(req: AuthenticatedMedusaRequest): Promise<Buffer | null> {
  const parts: Buffer[] = [];
  let weight = 0;
  // Read to its end even when too heavy, so the browser hears the answer; only what counts is kept.
  for await (const part of req as AsyncIterable<Buffer>) {
    weight += part.length;
    if (weight <= MOST_BYTES) parts.push(part);
  }
  return weight > MOST_BYTES ? null : Buffer.concat(parts);
}

/**
 * Keeps one photo for a place of the homepage (feature 005, contracts/admin-api.md "Homepage
 * content"): the file itself is the body. It shows on the site once its part is saved with it.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const place = PhotoPlace.safeParse(req.query);
  if (!place.success) {
    refuse(res, "invalid");
    return;
  }
  const file = await fileOf(req);
  if (file === null) {
    refuse(res, "too_heavy");
    return;
  }
  const photo = readPhoto(file);
  if (photo === null) {
    refuse(res, "not_a_photo");
    return;
  }
  const { type, extension, width, height } = photo;
  const least = photoSizes[place.data.part];
  if (width < least.width || height < least.height) {
    const size = (one: { width: number; height: number }) =>
      `${String(one.width)} × ${String(one.height)}`;
    refuse(res, "too_small", {
      message: `This photo is ${size(photo)}. This place needs at least ${size(least)}`,
    });
    return;
  }
  const { result } = await uploadFilesWorkflow(req.scope).run({
    input: {
      files: [
        {
          filename: `homepage-${place.data.part}.${extension}`,
          mimeType: type,
          content: file.toString("base64"),
          access: "public",
        },
      ],
    },
  });
  res.json({ url: result[0]?.url, width, height });
}
