// Saving a photo of the category photo module (data-model.md D2): a category's photo, a
// collection's (feature 002 D12), a look's (D14) or a fabric's (D9), with its English and Arabic alt text.
import { call, send } from "./request";

export interface Photo {
  id: string;
  url: string;
  file_id: string;
  alt_en: string;
  alt_ar: string;
}

/** Whose photo it is, as POST /admin/category-images names it. */
export type PhotoOwner =
  | { category_id: string }
  | { collection_id: string }
  | { look_id: string }
  | { option_value_id: string };

export interface PhotoChange {
  file: File | null;
  removed: boolean;
  altEn: string;
  altAr: string;
}

/**
 * A new file replaces the photo (the route deletes the old file); Remove deletes it. A new file
 * whose photo cannot be saved is deleted again, so no file stays in storage without its photo.
 */
export async function savePhoto(owner: PhotoOwner, current: Photo | null, change: PhotoChange) {
  const alt = { alt_en: change.altEn, alt_ar: change.altAr };
  if (change.file) {
    const form = new FormData();
    form.append("files", change.file);
    const { files } = await call<{ files: { id: string; url: string }[] }>("/admin/uploads", {
      method: "POST",
      body: form,
    });
    const [file] = files as [{ id: string; url: string }];
    try {
      await call(
        "/admin/category-images",
        send({ ...owner, url: file.url, file_id: file.id, ...alt }),
      );
    } catch (error) {
      // Settled, not awaited as is: a failed clean-up must not hide why the save failed.
      await Promise.allSettled([call(`/admin/uploads/${file.id}`, { method: "DELETE" })]);
      throw error;
    }
    return;
  }
  if (current === null) return;
  if (change.removed) {
    await call(`/admin/category-images/${current.id}`, { method: "DELETE" });
    return;
  }
  if (change.altEn !== current.alt_en || change.altAr !== current.alt_ar) {
    await call(
      "/admin/category-images",
      send({ ...owner, url: current.url, file_id: current.file_id, ...alt }),
    );
  }
}
