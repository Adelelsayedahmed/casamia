import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270101054719 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "site_content_version" ("id" text not null, "part" text not null, "version" integer not null, "day" text not null, "value" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "site_content_version_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_site_content_version_deleted_at" ON "site_content_version" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_site_content_version_part_version" ON "site_content_version" ("part", "version") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "site_content_version" cascade;`);
  }
}
