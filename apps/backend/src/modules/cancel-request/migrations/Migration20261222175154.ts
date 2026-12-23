import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222175154 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "cancel_request" ("id" text not null, "reason" text null, "status" text check ("status" in ('waiting', 'accepted', 'declined')) not null default 'waiting', "answered_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cancel_request_pkey" primary key ("id"), constraint cancel_request_reason_length check (reason IS NULL OR char_length(reason) <= 1000));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_cancel_request_deleted_at" ON "cancel_request" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "cancel_request" cascade;`);
  }
}
