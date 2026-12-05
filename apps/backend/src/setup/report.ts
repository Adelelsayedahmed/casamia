import type { Logger } from "@medusajs/framework/types";

/** Logs, per record, whether the Egypt setup created it or found it already there. */
export class Report {
  readonly created: string[] = [];
  readonly existed: string[] = [];

  constructor(private readonly logger: Logger) {}

  made(what: string) {
    this.created.push(what);
    this.logger.info(`[setup-egypt] created: ${what}`);
  }

  found(what: string) {
    this.existed.push(what);
    this.logger.info(`[setup-egypt] exists:  ${what}`);
  }
}
