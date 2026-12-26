import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226055442 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "order_progress" ("id" text not null, "stage" text check ("stage" in ('placed', 'in_production', 'quality_check', 'ready')) not null default 'placed', "production_started" boolean not null default false, "has_made_to_order" boolean not null, "due_day" text null, "open" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_progress_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_order_progress_deleted_at" ON "order_progress" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_order_progress_open_due_day" ON "order_progress" ("open", "due_day") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "order_progress" cascade;`);
  }
}
