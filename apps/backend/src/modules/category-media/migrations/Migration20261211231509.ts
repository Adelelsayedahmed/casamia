import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261211231509 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "category_image" ("id" text not null, "url" text not null, "file_id" text not null, "alt_en" text not null default '', "alt_ar" text not null default '', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "category_image_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_category_image_deleted_at" ON "category_image" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "category_image" cascade;`);
  }
}
