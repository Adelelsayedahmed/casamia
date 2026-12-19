import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261219152315 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "review" ("id" text not null, "display_name" text not null, "body" text not null, "locale" text check ("locale" in ('en', 'ar')) not null, "status" text check ("status" in ('waiting', 'approved', 'rejected')) not null default 'waiting', "on_homepage" boolean not null default false, "approved_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "review_pkey" primary key ("id"), constraint review_homepage_approved check (NOT on_homepage OR status = 'approved'));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_review_deleted_at" ON "review" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "review" cascade;`);
  }
}
