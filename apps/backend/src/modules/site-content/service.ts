import { MedusaService } from "@medusajs/framework/utils";
import { SiteContent } from "./models/site-content";
import { SiteContentVersion } from "./models/site-content-version";

/** A part's value as its JSON column takes it: a list is one too. */
export type Json = Record<string, unknown> | null;

class SiteContentModuleService extends MedusaService({ SiteContent, SiteContentVersion }) {
  /**
   * Puts a part's value in place of the one before. Medusa merges an update into the JSON that is
   * there, which would keep what the new value leaves out, such as a replaced photo's point of
   * focus: the old value is emptied first, in the same write.
   */
  async replaceValue({ id, ...data }: { id: string; value: Json; version: number }): Promise<void> {
    await this.updateSiteContents([
      { selector: { id }, data: { value: null } },
      { selector: { id }, data },
    ]);
  }
}

export default SiteContentModuleService;
