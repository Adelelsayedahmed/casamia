import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226055810 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "site_content" ("id" text not null, "part" text not null, "value" jsonb null, "version" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "site_content_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_site_content_part_unique" ON "site_content" ("part") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_site_content_deleted_at" ON "site_content" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "site_content" cascade;`);
  }
}
